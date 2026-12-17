from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.db import duckdb as duckdb_adapter
from app.contracts import AnalysisPlan, QuestionIntent
from app.services.analysis_service import complete_plan, execute_analysis, format_answer, run_analysis
from app.services import dataset_service
from app.services.model_sql import QueryRejected, query_csv
from app.services.sql_chat import SQLNarration, SQLProposal
from app.main import app


class DatasetPersistenceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.csv_dir = self.root / "datasets"
        self.csv_dir.mkdir()
        self.database = self.root / "unbound.duckdb"
        self.patches = [
            patch.object(duckdb_adapter, "DUCKDB_PATH", self.database),
            patch.object(duckdb_adapter, "DATA_DIR", self.root),
            patch.object(dataset_service, "UPLOAD_DIR", self.csv_dir),
        ]
        for item in self.patches:
            item.start()

    def tearDown(self) -> None:
        for item in reversed(self.patches):
            item.stop()
        self.temp.cleanup()

    def write_csv(self, dataset_id: str, content: str) -> Path:
        path = self.csv_dir / f"{dataset_id}.csv"
        path.write_text(content, encoding="utf-8")
        return path

    def test_csv_is_saved_as_duckdb_table_and_profile_survives_reopen(self) -> None:
        dataset_id = "a" * 32
        path = self.write_csv(dataset_id, "product,sales\nMug,12\nBook,25\n")
        profile = dataset_service.profile_csv(path, dataset_id, "sales.csv")

        self.assertEqual(profile["rows"], 2)
        self.assertEqual([column["name"] for column in profile["columns"]], ["product", "sales"])
        self.assertTrue(self.database.is_file())
        self.assertEqual(dataset_service.list_datasets()[0]["name"], "sales.csv")

    def test_join_preview_reports_duplicate_multiplication(self) -> None:
        left_id, right_id = "b" * 32, "c" * 32
        with patch.object(dataset_service, "MAX_DATASETS", 2):
            dataset_service.profile_csv(self.write_csv(left_id, "sku\na\na\nb\n"), left_id, "orders.csv")
            dataset_service.profile_csv(self.write_csv(right_id, "sku,name\na,Mug\nb,Book\n"), right_id, "products.csv")

        result = dataset_service.preview_join(left_id, "sku", right_id, "sku")

        self.assertEqual(result["matched_left_rows"], 3)
        self.assertEqual(result["joined_rows"], 3)
        self.assertEqual(result["duplicate_left_keys"], 1)

    def test_delete_removes_file_table_and_metadata(self) -> None:
        dataset_id = "d" * 32
        path = self.write_csv(dataset_id, "value\n1\n")
        dataset_service.profile_csv(path, dataset_id, "values.csv")

        dataset_service.delete_dataset(dataset_id)

        self.assertFalse(path.exists())
        self.assertEqual(dataset_service.list_datasets(), [])

    def test_validated_plan_calculates_values_in_duckdb(self) -> None:
        dataset_id = "e" * 32
        dataset_service.profile_csv(
            self.write_csv(dataset_id, "product,sales\nMug,12\nBook,25\nMug,8\n"),
            dataset_id,
            "sales.csv",
        )
        plan = AnalysisPlan(aggregation="sum", measure="sales", group_by="product", title="Sales by product")

        result = run_analysis(dataset_id, plan)

        self.assertEqual(result, [{"category": "Book", "value": 25}, {"category": "Mug", "value": 20}])

    def test_filtered_timeline_uses_bound_values_and_reports_highest_month(self) -> None:
        dataset_id = "4" * 32
        dataset_service.profile_csv(
            self.write_csv(dataset_id, "date,region,sales\n2026-01-01,O'Fallon,10\n2026-02-01,O'Fallon,35\n2026-02-01,East,100\n"),
            dataset_id,
            "sales.csv",
        )
        plan = AnalysisPlan(
            aggregation="sum", measure="sales", group_by="date", date_column="date",
            date_grain="month", chart_type="line", title="Monthly Sales",
            filters=[{"column": "region", "value": "O'Fallon"}],
        )
        rows, sql, parameters = execute_analysis(dataset_id, plan)
        self.assertEqual([row["value"] for row in rows], [10, 35])
        self.assertIn('CAST("region" AS VARCHAR) = ?', sql)
        self.assertNotIn("O'Fallon", sql)
        self.assertEqual(parameters, ["O'Fallon"])
        self.assertIn("35 for 2026-02", format_answer(plan, rows))

    def test_ask_route_passes_context_and_returns_follow_up_calculation(self) -> None:
        with TestClient(app, base_url="http://127.0.0.1:8000") as client:
            upload = client.post(
                "/api/v1/datasets/upload",
                files={"file": ("sales.csv", b"region,sales\nWest,12\nWest,8\nEast,25\n", "text/csv")},
            )
            self.assertEqual(upload.status_code, 200, upload.text)
            dataset_id = upload.json()["id"]
            initial = SQLProposal(
                title="Sales by region", chart_type="bar",
                sql="SELECT region AS category, SUM(sales) AS value FROM data GROUP BY 1 ORDER BY 2 DESC",
            )
            follow_up = SQLProposal(
                title="West sales", chart_type="table",
                sql="SELECT SUM(sales) AS value FROM data WHERE region = 'West'",
            )
            with (
                patch("app.api.v1.endpoints.analysis.route_question", return_value=QuestionIntent(action="analyze")),
                patch("app.services.sql_chat.structured_output", side_effect=[
                    initial, SQLNarration(answer="East 25, West 20."), follow_up, SQLNarration(answer="West sales were 20."),
                ]) as planner,
            ):
                first = client.post("/api/v1/analysis/ask", json={"dataset_id": dataset_id, "question": "Show sales by region"})
                self.assertEqual(first.status_code, 200, first.text)
                self.assertEqual(first.json()["rows"], [{"category": "East", "value": 25}, {"category": "West", "value": 20}])
                second = client.post("/api/v1/analysis/ask", json={
                    "dataset_id": dataset_id,
                    "question": "What about only West?",
                    "context": [{"question": "Show sales by region", "plan": first.json()["plan"], "sql": first.json()["sql"]}],
                })
                self.assertEqual(second.status_code, 200, second.text)
                self.assertEqual(second.json()["rows"], [{"value": 20}])
                self.assertIn("West", second.json()["sql"])
                self.assertIn("Show sales by region", planner.call_args_list[2].args[0])
                self.assertIn("20", planner.call_args_list[3].args[0])

    def test_explicit_column_and_row_counts_use_the_csv_profile(self) -> None:
        dataset_id = "a" * 32
        dataset_service.profile_csv(
            self.write_csv(dataset_id, "ticket_id,channel\n1,Email\n2,Chat\n3,Email\n"),
            dataset_id,
            "support.csv",
        )
        with (
            TestClient(app, base_url="http://127.0.0.1:8000") as client,
            patch("app.services.ollama_client.structured_output") as model,
        ):
            for question, count, label in [
                ("how many columns present here?", 2, "columns"),
                ("and how many rows are there?", 3, "rows"),
            ]:
                with self.subTest(question=question):
                    response = client.post("/api/v1/analysis/ask", json={"dataset_id": dataset_id, "question": question})
                    self.assertEqual(response.status_code, 200, response.text)
                    self.assertEqual(response.json()["answer"], f"This CSV has {count} {label}.")
                    self.assertEqual(response.json()["rows"], [{"value": count}])
            model.assert_not_called()
            model.return_value = QuestionIntent(action="analyze")
            with patch("app.api.v1.endpoints.analysis.answer_with_sql", side_effect=AssertionError("SQL route reached")):
                with self.assertRaisesRegex(AssertionError, "SQL route reached"):
                    client.post("/api/v1/analysis/ask", json={
                        "dataset_id": dataset_id, "question": "How many rows are from Email?",
                    })
            model.assert_awaited_once()

    def test_dataset_intents_use_metadata_and_query_the_requested_field(self) -> None:
        dataset_id = "a" * 32
        dataset_service.profile_csv(
            self.write_csv(dataset_id, "ticket_id,channel\n1,Email\n2,Chat\n3,Email\n"),
            dataset_id,
            "support.csv",
        )
        cases = [
            ("how many columnsss", QuestionIntent(action="columns"), [{"value": 2}]),
            ("and rows?", QuestionIntent(action="rows"), [{"value": 3}]),
            ("how many channels?", QuestionIntent(action="distinct_values", column="channel"), [{"value": 2}]),
            ("put channels in pie chart", QuestionIntent(action="distribution", column="channel", chart_type="pie"),
             [{"category": "Email", "value": 2}, {"category": "Chat", "value": 1}]),
        ]
        plans = [
            SQLProposal(title="Distinct channels", chart_type="table", sql="SELECT COUNT(DISTINCT channel) AS value FROM data"),
            SQLProposal(title="Rows by channel", chart_type="pie", sql="SELECT channel AS category, COUNT(*) AS value FROM data GROUP BY 1 ORDER BY 2 DESC"),
        ]
        with (
            TestClient(app, base_url="http://127.0.0.1:8000") as client,
            patch("app.services.sql_chat.structured_output", side_effect=[
                plans[0], SQLNarration(answer="Two channels."), plans[1], SQLNarration(answer="Two channels."),
            ]),
        ):
            for question, intent, expected in cases:
                with self.subTest(question=question), patch("app.api.v1.endpoints.analysis.route_question", return_value=intent):
                    response = client.post("/api/v1/analysis/ask", json={"dataset_id": dataset_id, "question": question})
                    self.assertEqual(response.status_code, 200, response.text)
                    self.assertEqual(response.json()["rows"], expected)

    def test_generated_sql_can_use_ctes_but_cannot_read_workspace_tables(self) -> None:
        dataset_id = "a" * 32
        dataset_service.profile_csv(self.write_csv(dataset_id, "sales\n5\n3\n"), dataset_id, "sales.csv")
        rows, _, _, _ = query_csv(dataset_id, "WITH totals AS (SELECT sum(sales) AS value FROM data) SELECT value FROM totals")
        self.assertEqual(rows, [{"value": 8}])
        with self.assertRaises(QueryRejected):
            query_csv(dataset_id, "SELECT * FROM unbound_datasets")

    def test_follow_up_can_list_the_values_from_an_earlier_count(self) -> None:
        dataset_id = "a" * 32
        dataset_service.profile_csv(self.write_csv(dataset_id, "channel\nEmail\nChat\nEmail\n"), dataset_id, "support.csv")
        context = [{
            "question": "How many channels are there?",
            "answer": "There are two distinct channels.",
            "plan": {"title": "Distinct channels", "aggregation": "sql", "chart_type": "table"},
            "focus_column": "channel",
            "rows": [{"value": 2}],
            "sql": 'SELECT COUNT(DISTINCT channel) AS value FROM data',
        }]
        with (
            TestClient(app, base_url="http://127.0.0.1:8000") as client,
            patch("app.api.v1.endpoints.analysis.route_question", return_value=QuestionIntent(action="list_values", column="channel")),
            patch("app.services.sql_chat.structured_output", return_value=SQLNarration(answer="The channels are Chat and Email.")) as model,
        ):
            response = client.post("/api/v1/analysis/ask", json={"dataset_id": dataset_id, "question": "Name them", "context": context})
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual(result["kind"], "table")
        self.assertEqual(result["rows"], [{"channel": "Chat"}, {"channel": "Email"}])
        self.assertEqual(result["focus_column"], "channel")
        narrator_prompt = model.call_args.args[0]
        self.assertIn("There are two distinct channels.", narrator_prompt)
        self.assertIn('"result_preview": [{"value": 2}]', narrator_prompt)

    def test_invalid_column_is_rejected_before_query(self) -> None:
        dataset_id = "f" * 32
        dataset_service.profile_csv(self.write_csv(dataset_id, "sales\n10\n"), dataset_id, "sales.csv")
        plan = AnalysisPlan(aggregation="sum", measure="sales; DROP TABLE unbound_datasets", title="Unsafe")

        with self.assertRaises(Exception) as raised:
            run_analysis(dataset_id, plan)

        self.assertIn("not in this dataset", str(raised.exception))

    def test_plan_completion_uses_a_question_named_numeric_measure(self) -> None:
        plan = AnalysisPlan(aggregation="sum", title="Sales by product")
        columns = [{"name": "product", "type": "VARCHAR"}, {"name": "sales", "type": "DOUBLE"}]

        completed = complete_plan(plan, "Which product had highest sales?", columns)

        self.assertEqual(completed.measure, "sales")

    def test_plan_completion_rejects_ambiguous_measure(self) -> None:
        plan = AnalysisPlan(aggregation="sum", title="Highest value")
        columns = [{"name": "sales", "type": "DOUBLE"}, {"name": "profit", "type": "DOUBLE"}]

        with self.assertRaises(Exception):
            complete_plan(plan, "Which is highest?", columns)


if __name__ == "__main__":
    unittest.main()
