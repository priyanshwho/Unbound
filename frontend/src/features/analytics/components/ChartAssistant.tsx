import { useEffect, useId, useState, type FormEvent } from 'react'
import { Columns3, Sparkles } from 'lucide-react'
import { AnimatedTabs } from '../../../components/ui/AnimatedTabs'
import { askDataset, previewDatasetChart } from '../../analysis-chat/api'
import { chartTypeLabel, displayAnalysisTitle, type DashboardChartDraft, type DashboardChartType } from '../dashboard-types'
import { DashboardChart } from './DashboardChart'

type Proposal =
  | { action: 'remove'; chart: DashboardChartDraft }
  | { action: 'add' | 'replace'; chart: DashboardChartDraft }

const styles: Array<[DashboardChartType, string]> = [
  ['pie', '(?:pie|donut|doughnut)'],
  ['line', 'line'],
  ['horizontal_bar', 'horizontal bars?'],
  ['bar', '(?:vertical bars?|bars?|columns?)'],
  ['table', '(?:data )?table'],
]
const styleOnly = new RegExp(`^(?:(?:please|show|display|change|switch|use|convert|turn|make|it|this|the|chart|to|in|as|into|a|an)\\s+)*(?:${styles.map(([, pattern]) => pattern).join('|')})(?:\\s+chart)?[.!?]?$`, 'i')
const copyStyle = new RegExp(`^(?:please\\s+)?(?:add|create|insert)\\s+(?:a\\s+|an\\s+)?(?:new\\s+)?(?:${styles.map(([, pattern]) => pattern).join('|')})(?:\\s+chart)?(?:\\s+(?:for|from|of|using)\\s+(?:it|this|the same data|this chart|the selected chart))?[.!?]?$`, 'i')
const aggregations = { sum: 'Total', average: 'Average', count: 'Count', min: 'Minimum', max: 'Maximum' }
type ChartAggregation = keyof typeof aggregations
type Column = { name: string; type: string }

function matchChart(charts: DashboardChartDraft[], text: string) {
  const normalize = (value: string) => value.toLowerCase().replace(/_/g, ' ').replace(/\binr\b/g, '').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
  const name = normalize(text.replace(/^(?:the|a)\s+/i, '').replace(/\s+chart[.!?]?$/i, ''))
  if (!name) return undefined
  const exact = charts.filter(chart => normalize(chart.title) === name)
  if (exact.length) return exact.length === 1 ? exact[0] : undefined
  const matches = charts.filter(chart => normalize(chart.title).includes(name))
  return matches.length === 1 ? matches[0] : undefined
}

const quickPrompts = [
  'Show in donut chart',
  'Switch to horizontal bars',
  'Add a data table for it',
]

export function ChartAssistant({
  charts,
  datasetId,
  onApply,
}: {
  charts: DashboardChartDraft[]
  datasetId: string
  onApply: (charts: DashboardChartDraft[]) => void
}) {
  const id = useId()
  const [targetId, setTargetId] = useState('')
  const [prompt, setPrompt] = useState('')
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [chooseColumns, setChooseColumns] = useState(false)
  const [schema, setSchema] = useState<{ datasetId: string; columns: Column[] } | null>(null)
  const [schemaError, setSchemaError] = useState('')
  const [aggregation, setAggregation] = useState<ChartAggregation>('sum')
  const [measure, setMeasure] = useState('')
  const [group, setGroup] = useState('')
  const [style, setStyle] = useState<DashboardChartType>('bar')
  const columns = schema?.datasetId === datasetId ? schema.columns : null
  const numericColumns = columns?.filter(column => /^(?:U?(?:TINY|SMALL|BIG|HUGE)?INT|FLOAT|DOUBLE|DECIMAL|REAL)/i.test(column.type)) ?? []

  useEffect(() => {
    if (!chooseColumns || columns) return
    const controller = new AbortController()
    void fetch('/api/v1/datasets', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Could not load the CSV columns.')
        const datasets: { id: string; columns: Column[] }[] = await response.json()
        const dataset = datasets.find(item => item.id === datasetId)
        if (!dataset) throw new Error('The source CSV is no longer loaded. Upload it to build new charts.')
        if (!controller.signal.aborted) setSchema({ datasetId, columns: dataset.columns })
      })
      .catch(reason => {
        if (!controller.signal.aborted) setSchemaError(reason instanceof Error ? reason.message : 'Could not load the CSV columns.')
      })
    return () => controller.abort()
  }, [chooseColumns, columns, datasetId])

  function switchMode(useColumns: boolean) {
    setChooseColumns(useColumns)
    setSchemaError('')
    setError('')
    setProposal(null)
    setStatus('')
  }

  async function previewColumns(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!columns || busy) return
    const selected = charts.find(chart => chart.id === targetId)
    const measureColumn = aggregation === 'count' ? null : numericColumns.find(column => column.name === measure)
    const groupColumn = columns.find(column => column.name === group)
    const isDate = !!groupColumn && /^(?:DATE|TIMESTAMP)/i.test(groupColumn.type)
    if ((aggregation !== 'count' && !measureColumn) || (style !== 'table' && !groupColumn)) return
    setError('')
    setStatus('')
    setProposal(null)
    if (!selected && charts.length >= 12) {
      setError('This view already has 12 charts. Remove one or select a chart to replace.')
      return
    }
    const metricLabel = measureColumn ? `${aggregations[aggregation]} ${displayAnalysisTitle(measureColumn.name)}` : 'Row count'
    const title = (groupColumn ? `${metricLabel} by ${displayAnalysisTitle(groupColumn.name)}` : metricLabel).slice(0, 120)
    setBusy(true)
    try {
      const source = await previewDatasetChart(datasetId, {
        measure: measureColumn?.name ?? null,
        group_by: groupColumn?.name ?? null,
        aggregation,
        date_column: isDate ? groupColumn?.name ?? null : null,
        date_grain: isDate ? 'month' : null,
        period: 'all_time',
        chart_type: style,
        title,
      })
      setProposal({ action: selected ? 'replace' : 'add', chart: { id: selected?.id ?? crypto.randomUUID(), title, source, chartType: style } })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not prepare the chart. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const command = prompt.trim()
    if (!command || busy) return
    setProposal(null)
    setError('')
    setStatus('')
    const selected = charts.find(chart => chart.id === targetId)
    const removal = command.match(/^(?:please\s+)?(?:remove|delete|drop)\s+(.+)$/i)
    if (removal) {
      const requested = removal[1].replace(/[.!?]+$/, '').trim()
      const chart = /^(?:(?:this|selected|the)\s+)?chart$|^(?:it|this)$/i.test(requested)
        ? selected
        : matchChart(charts, requested)
      if (!chart) setError('Name one chart to remove, or select it and say “Remove this chart.”')
      else setProposal({ action: 'remove', chart })
      return
    }

    const requestedType = styles.find(([, pattern]) => new RegExp(`\\b${pattern}\\b`, 'i').test(command))?.[0]
    if (requestedType && copyStyle.test(command)) {
      const chart = selected ?? (charts.length === 1 ? charts[0] : undefined)
      if (charts.length >= 12) setError('This view already has 12 charts. Remove one before adding another.')
      else if (!chart) setError('Select a chart to reuse its data, or choose columns for a new calculation.')
      else setProposal({ action: 'add', chart: { ...chart, id: crypto.randomUUID(), title: `${chart.title} · ${chartTypeLabel(requestedType)}`, chartType: requestedType } })
      return
    }
    if (requestedType && styleOnly.test(command)) {
      const chart = selected ?? (charts.length === 1 ? charts[0] : undefined)
      if (!chart) setError('Choose the chart whose style you want to change.')
      else setProposal({ action: 'replace', chart: { ...chart, chartType: requestedType } })
      return
    }

    const target = /^(?:please\s+)?(?:add|create|insert)\b/i.test(command) ? undefined : selected
    if (!target && charts.length >= 12) {
      setError('This view already has 12 charts. Remove one or select a chart to replace.')
      return
    }
    setBusy(true)
    try {
      const chartContext = target ?? (/\b(?:same|that|it|this chart|selected chart)\b/i.test(command) ? selected : undefined)
      const context = chartContext ? [{ question: chartContext.title, plan: chartContext.source.plan, sql: chartContext.source.sql }] : []
      const source = await askDataset(datasetId, command, context)
      if (source.kind === 'overview') throw new Error('Ask for a metric or grouping to create a chart.')
      const chart = { id: target?.id ?? crypto.randomUUID(), title: source.plan.title, source, chartType: requestedType ?? source.plan.chart_type }
      setProposal({ action: target ? 'replace' : 'add', chart })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not prepare the chart. Try again.')
    } finally {
      setBusy(false)
    }
  }

  function apply() {
    if (!proposal) return
    const { action, chart } = proposal
    if ((action === 'add' && charts.length >= 12) || (action !== 'add' && !charts.some(item => item.id === chart.id))) {
      setError('The chart list changed. Preview the request again.')
      setProposal(null)
      return
    }
    const next = action === 'remove'
      ? charts.filter(item => item.id !== chart.id)
      : action === 'replace'
        ? charts.map(item => item.id === chart.id ? chart : item)
        : [...charts, chart]
    try {
      onApply(next)
      setStatus(action === 'remove' ? 'Chart removed.' : action === 'add' ? 'Chart added.' : 'Chart updated.')
      if (action === 'remove') setTargetId('')
      setProposal(null)
      setPrompt('')
    } catch {
      setError('Could not save this chart change. Try again.')
    }
  }

  return (
    <section
      className="report-toolbar surface-card mt-8 p-5 sm:p-7"
      aria-labelledby={`${id}-heading`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 id={`${id}-heading`} className="flex items-center gap-2 font-display text-xl font-bold tracking-tight">
            <span className="grid size-9 place-items-center rounded-xl border border-accent/30 bg-accent-soft text-accent">
              <Sparkles size={17} aria-hidden="true" />
            </span>
            Edit charts with AI
          </h3>
          <p className="mt-2 text-sm leading-6 text-text-soft">
            Try “Add profit by city,” “Show in donut chart,” or “Remove the monthly revenue chart.”
          </p>
        </div>

        <AnimatedTabs
          ariaLabel="Chart edit mode"
          disabled={busy}
          value={chooseColumns ? 'columns' : 'ai'}
          onChange={mode => switchMode(mode === 'columns')}
          options={[
            { value: 'ai', label: 'Ask AI', icon: <Sparkles size={13} /> },
            { value: 'columns', label: 'Choose columns', icon: <Columns3 size={13} /> },
          ]}
        />
      </div>

      <form onSubmit={event => void (chooseColumns ? previewColumns(event) : preview(event))} className="mt-5 space-y-4">
        <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-text-soft">
          Target chart
          <select
            className="form-field"
            disabled={busy}
            value={targetId}
            onChange={event => {
              setTargetId(event.target.value)
              setProposal(null)
            }}
          >
            <option value="">{chooseColumns ? 'Add a new chart' : 'New chart or name a chart in your request'}</option>
            {charts.map(chart => (
              <option key={chart.id} value={chart.id}>
                {displayAnalysisTitle(chart.title)}
              </option>
            ))}
          </select>
        </label>

        {chooseColumns ? (
          <>
            {!columns && (
              <p role={schemaError ? 'alert' : 'status'} className="text-sm text-text-soft">
                {schemaError || 'Loading CSV columns…'}
              </p>
            )}
            {columns && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-text-soft">
                  Calculation
                  <select
                    className="form-field"
                    disabled={busy}
                    value={aggregation}
                    onChange={event => {
                      setAggregation(event.target.value as ChartAggregation)
                      setProposal(null)
                    }}
                  >
                    {Object.entries(aggregations).map(([value, label]) => (
                      <option key={value} value={value} disabled={value !== 'count' && !numericColumns.length}>
                        {value === 'count' ? 'Count rows' : label}
                      </option>
                    ))}
                  </select>
                </label>

                {aggregation !== 'count' && (
                  <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-text-soft">
                    Calculate from
                    <select
                      className="form-field"
                      disabled={busy}
                      value={measure}
                      onChange={event => {
                        setMeasure(event.target.value)
                        setProposal(null)
                      }}
                    >
                      <option value="">Choose a numeric column</option>
                      {numericColumns.map(column => (
                        <option key={column.name} value={column.name}>
                          {displayAnalysisTitle(column.name)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-text-soft">
                  Group by
                  <select
                    className="form-field"
                    disabled={busy}
                    value={group}
                    onChange={event => {
                      setGroup(event.target.value)
                      setProposal(null)
                    }}
                  >
                    <option value="">{style === 'table' ? 'No grouping' : 'Choose a column'}</option>
                    {columns.map(column => (
                      <option key={column.name} value={column.name}>
                        {displayAnalysisTitle(column.name)}
                        {/^(?:DATE|TIMESTAMP)/i.test(column.type) ? ' (by month)' : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-text-soft">
                  Chart type
                  <select
                    className="form-field"
                    disabled={busy}
                    value={style}
                    onChange={event => {
                      setStyle(event.target.value as DashboardChartType)
                      setProposal(null)
                    }}
                  >
                    {styles.map(([type]) => (
                      <option key={type} value={type}>
                        {chartTypeLabel(type)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-2.5">
            <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-text-soft">
              What should change?
              <textarea
                value={prompt}
                disabled={busy}
                rows={3}
                maxLength={1000}
                onChange={event => {
                  setPrompt(event.target.value)
                  setProposal(null)
                }}
                className="form-field resize-y py-3 text-sm"
                placeholder="Add a bar chart of total profit by city…"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map(item => (
                <button
                  key={item}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setPrompt(item)
                    setProposal(null)
                  }}
                  className="rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-medium text-text-soft transition hover:border-accent/50 hover:text-accent"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={busy || (chooseColumns ? !columns || (aggregation !== 'count' && !measure) || (style !== 'table' && !group) : !prompt.trim())}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 text-xs font-bold text-white shadow-sm ring-1 ring-inset ring-white/20 transition hover:bg-accent-strong disabled:opacity-50"
        >
          {busy ? 'Preparing preview…' : 'Preview change'}
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded-xl border border-warning/40 bg-warning-soft p-3.5 text-sm text-text">
          <p role="alert">{error}</p>
          {!chooseColumns && (
            <button type="button" onClick={() => switchMode(true)} className="mt-2 text-xs font-semibold text-accent underline">
              Choose columns instead
            </button>
          )}
        </div>
      )}

      {status && (
        <p role="status" className="mt-4 inline-flex items-center gap-2 rounded-lg border border-lime/30 bg-lime-soft px-3 py-1.5 text-xs font-semibold text-lime">
          {status}
        </p>
      )}

      {proposal && (
        <div className="relative mt-5 overflow-hidden rounded-2xl border border-line-strong bg-surface-2/80 p-4 sm:p-5">
          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-sm font-bold text-text">
                {proposal.action === 'remove' ? 'Remove' : proposal.action === 'add' ? 'Add' : 'Update'}{' '}
                {displayAnalysisTitle(proposal.chart.title)}
                {proposal.action !== 'remove' && ` · ${chartTypeLabel(proposal.chart.chartType)}`}
              </p>
              <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 font-mono text-[10px] text-accent">
                PREVIEW
              </span>
            </div>

            {proposal.action !== 'remove' && (
              <div className="mt-4 rounded-xl border border-line bg-surface-1 p-3">
                <DashboardChart result={proposal.chart.source} type={proposal.chart.chartType} />
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={apply}
                className="min-h-10 rounded-xl bg-accent px-4 text-xs font-bold text-white shadow-sm transition hover:bg-accent-strong"
              >
                {proposal.action === 'remove' ? 'Remove chart' : 'Apply change'}
              </button>
              <button
                type="button"
                onClick={() => setProposal(null)}
                className="min-h-10 rounded-xl border border-line-strong bg-surface-1 px-4 text-xs font-semibold text-text-soft transition hover:text-text"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
