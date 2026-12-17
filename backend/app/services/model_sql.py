from __future__ import annotations

import json
import math
from datetime import date, datetime, time
from decimal import Decimal
from threading import Timer
from typing import Any, Iterator

import duckdb
from fastapi import HTTPException

from ..db import duckdb as storage
from ..db.duckdb import _database_lock, dataset_table

MAX_RESULTS = 100
FUNCTIONS = set("""
    count count_star count_if sum avg min max median mode quantile quantile_cont
    stddev stddev_pop stddev_samp variance var_pop var_samp first last any_value
    arg_min arg_max approx_count_distinct corr covar_pop covar_samp
    abs round round_even floor ceil ceiling trunc sqrt power pow ln log exp sign
    lower upper length char_length trim ltrim rtrim substring substr replace
    concat concat_ws left right split_part starts_with ends_with contains
    date_trunc date_part date_diff datediff date_add extract strftime strptime
    try_strptime year month day week quarter current_date current_timestamp now
    make_date greatest least row_number rank dense_rank lag lead ntile
    first_value last_value percent_rank cumulative_dist cume_dist
    + - * / // % ** ^ ~~ !~~ ~~* !~~* ||
""".split())


class QueryRejected(ValueError):
    pass


class QueryFailed(ValueError):
    pass


def _nodes(value: Any) -> Iterator[dict[str, Any]]:
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from _nodes(child)
    elif isinstance(value, list):
        for child in value:
            yield from _nodes(child)


def _validate(connection: duckdb.DuckDBPyConnection, sql: str) -> str:
    parsed = connection.execute("SELECT json_serialize_sql(?)", [sql]).fetchone()
    tree = json.loads(parsed[0])
    if tree.get("error"):
        if tree.get("error_type") == "parser":
            raise QueryFailed("DuckDB could not parse this SQL as a SELECT.")
        raise QueryRejected("The query must be a single SELECT.")
    if len(tree.get("statements", [])) != 1:
        raise QueryRejected("The query must be a single SELECT.")

    nodes = list(_nodes(tree))
    ctes = {
        str(entry["key"]).lower()
        for node in nodes
        for entry in node.get("cte_map", {}).get("map", [])
    }
    if "data" in ctes:
        raise QueryRejected("A CTE cannot replace the uploaded table.")
    reads_data = False
    for node in nodes:
        kind = node.get("type")
        if kind in ("TABLE_FUNCTION", "RECURSIVE_CTE_NODE", "PIVOT", "SHOW_REF"):
            raise QueryRejected("Use the uploaded table and ordinary SELECT expressions only.")
        if kind == "BASE_TABLE":
            name = node["table_name"].lower()
            if node.get("catalog_name") or node.get("schema_name") or (name != "data" and name not in ctes):
                raise QueryRejected("The query can only read the uploaded table.")
            reads_data = reads_data or name == "data"
        function = node.get("function_name")
        if function and (function.lower() not in FUNCTIONS or node.get("catalog") or node.get("schema")):
            raise QueryRejected(f"The SQL function {function} is not available for CSV queries.")
    if not reads_data:
        raise QueryRejected("The query must read the uploaded table named data.")
    return connection.execute("SELECT json_deserialize_sql(?)", [json.dumps(tree)]).fetchone()[0]


def _cell(value: Any) -> str | int | float | bool | None:
    if isinstance(value, (float, Decimal)):
        number = float(value)
        return number if math.isfinite(number) else None
    if value is None or isinstance(value, (int, bool)):
        return value
    if isinstance(value, (date, datetime, time)):
        return value.isoformat()
    return str(value)[:1000]


def query_csv(dataset_id: str, sql: str) -> tuple[list[dict[str, Any]], list[str], str, bool]:
    connection = duckdb.connect(config={
        "threads": 2, "memory_limit": "384MB", "temp_directory": "",
        "autoinstall_known_extensions": False,
    })
    try:
        # Stage the typed table, then disconnect the workspace before running model SQL.
        safe_path = str(storage.DUCKDB_PATH).replace("'", "''")
        with _database_lock:
            if not storage.DUCKDB_PATH.is_file():
                raise HTTPException(status_code=404, detail="Dataset not found")
            connection.execute(f"ATTACH '{safe_path}' AS workspace (READ_ONLY)")
            connection.execute(f"CREATE TABLE data AS SELECT * FROM workspace.main.{dataset_table(dataset_id)}")
            connection.execute("DETACH workspace")
        # Load DuckDB's SQL parser before shutting off extension autoload.
        connection.execute("SELECT json_serialize_sql('SELECT 1')")
        connection.execute("SET enable_external_access = false")
        connection.execute("SET autoload_known_extensions = false")
        connection.execute("SET lock_configuration = true")
        normalized = _validate(connection, sql)
        bounded = f"SELECT * FROM ({normalized}) AS unbound_result LIMIT {MAX_RESULTS + 1}"
        timer = Timer(8, connection.interrupt)
        timer.daemon = True
        timer.start()
        try:
            result = connection.execute(bounded)
            columns = [item[0] for item in result.description]
            if len(columns) > 30:
                raise QueryFailed("Return at most 30 named result columns.")
            values = result.fetchall()
        finally:
            timer.cancel()
            timer.join()
        rows = [dict(zip(columns, (_cell(value) for value in row))) for row in values[:MAX_RESULTS]]
        return rows, columns, bounded, len(values) > MAX_RESULTS
    except duckdb.InterruptException as exc:
        raise QueryFailed("The query took too long. Use fewer joins or simplify the calculation.") from exc
    except (duckdb.ParserException, duckdb.BinderException, duckdb.ConversionException, duckdb.OutOfRangeException) as exc:
        raise QueryFailed(str(exc).splitlines()[0][:240]) from exc
    except duckdb.Error as exc:
        raise HTTPException(status_code=422, detail="DuckDB could not run this query on the selected CSV.") from exc
    finally:
        connection.close()
