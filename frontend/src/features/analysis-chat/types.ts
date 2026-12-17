export type AnalysisPlan = {
  measure: string | null
  group_by: string | null
  aggregation: 'sum' | 'average' | 'count' | 'count_distinct' | 'min' | 'max' | 'sql'
  date_column: string | null
  period: 'all_time' | 'last_month' | 'last_30_days' | 'this_month' | 'this_year'
  date_grain: 'day' | 'month' | 'year' | null
  chart_type: 'line' | 'bar' | 'horizontal_bar' | 'pie' | 'table'
  title: string
  filters?: Array<{ column: string; value: string }>
}

export type AnalysisContextTurn = {
  question: string
  plan: AnalysisPlan
  sql?: string | null
  answer?: string
  focus_column?: string | null
  rows?: AnalysisResponse['rows']
}

export type AnalysisResponse = {
  dataset_id: string
  answer: string
  kind?: 'result' | 'overview' | 'table'
  focus_column?: string | null
  plan: AnalysisPlan
  rows: Array<Record<string, string | number | boolean | null>>
  sql?: string | null
  parameters?: string[]
  quality_issues: Array<{ kind: string; severity: 'high' | 'medium' | 'low'; column: string | null; count: number; message: string }>
}

export type GeneratedDashboard = { dataset_id: string; title: string; kpis: AnalysisResponse[]; charts: AnalysisResponse[] }
