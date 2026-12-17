import { displayAnalysisTitle, type DashboardChartDraft } from '../dashboard-types'

export function AnalysisBreakdown({ charts }: { charts: DashboardChartDraft[] }) {
  const findings = charts.flatMap(chart => {
    const numeric = chart.source.rows.flatMap(row => {
      const value = row.value
      return (typeof value === 'number' || (typeof value === 'string' && value.trim())) && Number.isFinite(Number(value))
        ? [{ label: String(row.category ?? 'Total'), value: Number(value) }]
        : []
    })
    if (!numeric.length) return []
    const ranked = [...numeric].sort((a, b) => b.value - a.value)
    const chronological = chart.source.plan.group_by !== null && chart.source.plan.group_by === chart.source.plan.date_column
    return [{ chart, ranked, chronological, numeric }]
  })

  if (!findings.length) return null

  return (
    <section className="surface-card mt-8 p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] tracking-widest text-accent">EXTREMES & BREAKDOWN</p>
          <h3 className="mt-1.5 font-display text-xl font-bold tracking-tight">Results at a glance</h3>
          <p className="mt-1 text-sm leading-6 text-muted">Highest and lowest values in each chart’s result.</p>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-xl border border-line">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-xs sm:text-sm">
            <thead className="border-b border-line bg-surface-2/70 font-mono text-[10px] uppercase tracking-wider text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Chart</th>
                <th scope="col" className="px-4 py-3 font-medium">Highest</th>
                <th scope="col" className="px-4 py-3 font-medium">Lowest</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Values</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {findings.map(({ chart, ranked, numeric }) => (
                <tr key={chart.id} className="transition-colors hover:bg-surface-2/40">
                  <th scope="row" className="px-4 py-3.5 font-semibold text-text">
                    {displayAnalysisTitle(chart.title)}
                  </th>
                  <td className="px-4 py-3.5 tabular-nums text-text-soft">
                    <span className="font-medium text-text">{ranked[0].label}</span> ·{' '}
                    <span className="font-mono text-lime">{ranked[0].value.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums text-text-soft">
                    {ranked.length > 1
                      ? `${ranked.at(-1)!.label} · ${ranked.at(-1)!.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                      : '—'}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono tabular-nums text-muted">
                    {numeric.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <details className="mt-5 rounded-xl border border-line bg-surface-2/40 px-4 py-3">
        <summary className="cursor-pointer select-none text-xs font-semibold text-text-soft transition hover:text-accent sm:text-sm">
          View chart data and calculations
        </summary>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {findings.map(({ chart, ranked, chronological, numeric }) => {
            const values = chronological ? numeric : ranked
            return (
              <section key={chart.id} className="min-w-0 rounded-xl border border-line bg-surface-1 p-4">
                <h4 className="font-display text-sm font-bold">{displayAnalysisTitle(chart.title)}</h4>
                <p className="mt-1 font-mono text-[10px] leading-5 text-muted">
                  {chart.source.plan.aggregation} of {chart.source.plan.measure ?? 'rows'}
                  {chart.source.plan.group_by && ` by ${chart.source.plan.group_by}`} · {chart.source.plan.period.replaceAll('_', ' ')}
                </p>
                <dl className="mt-3 max-h-64 divide-y divide-line overflow-y-auto pr-1">
                  {values.map((row, index) => (
                    <div key={index} className="flex justify-between gap-3 py-2 text-xs sm:text-sm">
                      <dt className="min-w-0 break-words text-text-soft">{row.label}</dt>
                      <dd className="shrink-0 font-mono tabular-nums text-text">
                        {row.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )
          })}
        </div>
      </details>
    </section>
  )
}
