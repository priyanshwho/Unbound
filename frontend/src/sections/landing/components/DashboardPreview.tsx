import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from '../../../components/ui/Icon'

const tabs = ['Dashboard', 'CSV rows', 'Example answer'] as const
const chartViews = ['Trend', 'Split'] as const

const sampleRows = [
  { month: 'Oct', category: 'Electronics', revenue: 8400 },
  { month: 'Oct', category: 'Home Office', revenue: 6000 },
  { month: 'Nov', category: 'Electronics', revenue: 9700 },
  { month: 'Nov', category: 'Home Office', revenue: 6900 },
  { month: 'Dec', category: 'Electronics', revenue: 12900 },
  { month: 'Dec', category: 'Home Office', revenue: 7800 },
]

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const months = ['Oct', 'Nov', 'Dec'] as const
const categories = ['Electronics', 'Home Office'] as const
const total = sampleRows.reduce((sum, row) => sum + row.revenue, 0)
const categoryTotals = categories
  .map(category => ({
    category,
    revenue: sampleRows.filter(row => row.category === category).reduce((sum, row) => sum + row.revenue, 0),
  }))
  .sort((left, right) => right.revenue - left.revenue)
const [leader, runnerUp] = categoryTotals

const CHART_W = 420
const CHART_H = 148
const PAD_X = 34
const PAD_TOP = 16
const PAD_BOTTOM = 16
const MAX_VALUE = 22000

function pointCoords(values: number[]) {
  const usableW = CHART_W - PAD_X * 2
  const usableH = CHART_H - PAD_TOP - PAD_BOTTOM
  return values.map((val, idx) => {
    const x = PAD_X + (idx / Math.max(1, values.length - 1)) * usableW
    const y = PAD_TOP + (1 - val / MAX_VALUE) * usableH
    return { x, y, val }
  })
}

function smoothLine(points: Array<{ x: number; y: number }>) {
  if (points.length < 2) return ''
  return points.reduce((acc, point, idx) => {
    if (idx === 0) return `M ${point.x} ${point.y}`
    const prev = points[idx - 1]
    const cx = (prev.x + point.x) / 2
    return `${acc} C ${cx} ${prev.y}, ${cx} ${point.y}, ${point.x} ${point.y}`
  }, '')
}

function smoothArea(points: Array<{ x: number; y: number }>) {
  if (points.length < 2) return ''
  const line = smoothLine(points)
  const baseline = CHART_H - PAD_BOTTOM
  const last = points[points.length - 1]
  const first = points[0]
  return `${line} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`
}

export function DashboardPreview() {
  const demoId = useId()
  const tabButtons = useRef<Array<HTMLButtonElement | null>>([])
  const [tab, setTab] = useState<(typeof tabs)[number]>('Dashboard')
  const [chartView, setChartView] = useState<(typeof chartViews)[number]>('Trend')
  const [category, setCategory] = useState<string | null>(null)
  const [activeMonthIdx, setActiveMonthIdx] = useState<number>(2)

  const periodTotal = categoryTotals.find(item => item.category === category)?.revenue ?? total
  const monthlyTotals = months.map(month => ({
    month,
    revenue: sampleRows
      .filter(row => row.month === month && (!category || row.category === category))
      .reduce((sum, row) => sum + row.revenue, 0),
    electronics: sampleRows.find(row => row.month === month && row.category === 'Electronics')?.revenue ?? 0,
    homeOffice: sampleRows.find(row => row.month === month && row.category === 'Home Office')?.revenue ?? 0,
  }))

  const activePoint = monthlyTotals[activeMonthIdx] ?? monthlyTotals[2]
  const firstRev = monthlyTotals[0].revenue
  const lastRev = monthlyTotals[monthlyTotals.length - 1].revenue
  const growthPct = firstRev > 0 ? Math.round(((lastRev - firstRev) / firstRev) * 100) : 0

  const mainPoints = pointCoords(monthlyTotals.map(m => m.revenue))
  const electronicsPoints = pointCoords(monthlyTotals.map(m => m.electronics))
  const homeOfficePoints = pointCoords(monthlyTotals.map(m => m.homeOffice))

  const donutRadius = 46
  const donutCircumference = 2 * Math.PI * donutRadius
  const leaderShare = leader.revenue / total
  const leaderDash = leaderShare * donutCircumference

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index
    switch (event.key) {
      case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break
      case 'ArrowRight': next = (index + 1) % tabs.length; break
      case 'Home': next = 0; break
      case 'End': next = tabs.length - 1; break
      default: return
    }
    event.preventDefault()
    setTab(tabs[next])
    tabButtons.current[next]?.focus()
  }

  return (
    <section
      aria-labelledby="demo-title"
      className="overflow-hidden rounded-2xl border border-line-strong bg-surface-1/95 shadow-[0_24px_60px_-24px_var(--shadow)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-surface-2/70 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-line-strong" />
            <span className="size-2.5 rounded-full bg-line-strong" />
            <span className="size-2.5 rounded-full bg-line-strong" />
          </div>
          <h2 id="demo-title" className="font-display text-sm font-bold sm:text-base">
            Retail sales demo
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-1 px-2 py-0.5 font-mono text-[10px] text-muted">
            <Icon name="database" size={11} className="text-accent" /> retail_sales.csv
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/30 bg-lime-soft px-2 py-0.5 font-mono text-[10px] font-medium text-lime">
            <span className="size-1.5 rounded-full bg-lime" /> Q4
          </span>
        </div>
      </div>

      <div role="tablist" aria-label="Demo views" className="grid grid-cols-3 gap-1 border-b border-line bg-surface-2/35 px-3 py-2 sm:px-4">
        {tabs.map((item, index) => (
          <button
            key={item}
            ref={node => { tabButtons.current[index] = node }}
            id={`${demoId}-tab-${index}`}
            type="button"
            role="tab"
            aria-selected={tab === item}
            aria-controls={`${demoId}-panel-${index}`}
            tabIndex={tab === item ? 0 : -1}
            onClick={() => setTab(item)}
            onKeyDown={event => handleTabKey(event, index)}
            className={`landing-press min-h-10 rounded-lg px-1.5 text-xs font-semibold transition sm:px-3 ${
              tab === item
                ? 'bg-surface-1 text-accent shadow-xs ring-1 ring-inset ring-line-strong'
                : 'text-text-soft hover:bg-surface-2 hover:text-text'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="min-h-[348px] p-4 sm:p-5">
        <div id={`${demoId}-panel-0`} role="tabpanel" aria-labelledby={`${demoId}-tab-0`} tabIndex={0} hidden={tab !== 'Dashboard'} className="landing-demo-panel space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <p className="font-mono text-[10px] tracking-wider text-muted">Q4 PERFORMANCE</p>
              <p className="mt-0.5 text-sm text-text-soft" role="status">
                Total ·{' '}
                <span
                  key={category}
                  className={category === null ? 'font-display text-lg font-extrabold tabular-nums text-text' : 'landing-confirm font-display text-lg font-extrabold tabular-nums text-text'}
                >
                  {currency.format(periodTotal)}
                </span>
                <span className="ml-2 rounded-full bg-lime-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-lime">
                  +{growthPct}% Oct→Dec
                </span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div role="group" aria-label="Visualization type" className="inline-flex rounded-xl border border-line bg-surface-2 p-0.5">
                {chartViews.map(view => (
                  <button
                    key={view}
                    type="button"
                    aria-pressed={chartView === view}
                    onClick={() => setChartView(view)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      chartView === view
                        ? 'bg-surface-1 text-text shadow-xs ring-1 ring-line-strong'
                        : 'text-muted hover:text-text'
                    }`}
                  >
                    {view}
                  </button>
                ))}
              </div>

              <label className="text-xs text-text-soft">
                <span className="sr-only">Filter by category</span>
                <select
                  value={category ?? ''}
                  onChange={event => setCategory(event.target.value)}
                  className="min-h-9 rounded-xl border border-line-strong bg-surface-2 px-2.5 text-xs font-medium text-text outline-none transition focus:border-accent"
                >
                  <option value="">All categories</option>
                  {categories.map(item => <option key={item}>{item}</option>)}
                </select>
              </label>
            </div>
          </div>

          {chartView === 'Trend' ? (
            <div className="rounded-xl border border-line bg-surface-2/60 p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 font-mono text-[10px]">
                  <span className="inline-flex items-center gap-1.5 text-text">
                    <i className="size-2 rounded-full bg-accent" />
                    {category || 'Combined revenue'}
                  </span>
                  {!category && (
                    <>
                      <span className="hidden items-center gap-1.5 text-muted sm:inline-flex">
                        <i className="size-2 rounded-full bg-accent/60" /> Electronics
                      </span>
                      <span className="hidden items-center gap-1.5 text-muted sm:inline-flex">
                        <i className="size-2 rounded-full bg-lime" /> Home Office
                      </span>
                    </>
                  )}
                </div>
                <span className="rounded-md border border-line bg-surface-1 px-2 py-0.5 font-mono text-[10px] text-text">
                  {activePoint.month}: <strong className="text-accent">{currency.format(activePoint.revenue)}</strong>
                </span>
              </div>

              <div className="grid grid-cols-[36px_1fr] items-stretch gap-1">
                <div className="flex flex-col justify-between py-2 font-mono text-[9px] text-muted">
                  <span>$22k</span>
                  <span>$11k</span>
                  <span>$0</span>
                </div>
                <div>
                  <svg
                    viewBox={`0 0 ${CHART_W} ${CHART_H}`}
                    className="h-36 w-full overflow-visible"
                    role="img"
                    aria-label="Smooth area and line trend chart of Q4 monthly revenue"
                  >
                    <defs>
                      <linearGradient id={`${demoId}-area`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    {[0.25, 0.5, 0.75, 1].map(ratio => {
                      const y = PAD_TOP + (CHART_H - PAD_TOP - PAD_BOTTOM) * ratio
                      return (
                        <line
                          key={ratio}
                          x1={PAD_X}
                          y1={y}
                          x2={CHART_W - PAD_X}
                          y2={y}
                          stroke="var(--line)"
                          strokeDasharray={ratio === 1 ? undefined : '3 4'}
                        />
                      )
                    })}

                    <path d={smoothArea(mainPoints)} fill={`url(#${demoId}-area)`} />

                    {!category && (
                      <>
                        <path
                          d={smoothLine(electronicsPoints)}
                          fill="none"
                          stroke="var(--accent)"
                          strokeOpacity="0.45"
                          strokeWidth="1.75"
                          strokeDasharray="4 4"
                        />
                        <path
                          d={smoothLine(homeOfficePoints)}
                          fill="none"
                          stroke="var(--lime)"
                          strokeOpacity="0.7"
                          strokeWidth="1.75"
                          strokeDasharray="4 4"
                        />
                      </>
                    )}

                    <path
                      d={smoothLine(mainPoints)}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />

                    <line
                      x1={mainPoints[activeMonthIdx].x}
                      y1={PAD_TOP}
                      x2={mainPoints[activeMonthIdx].x}
                      y2={CHART_H - PAD_BOTTOM}
                      stroke="var(--accent)"
                      strokeOpacity="0.35"
                      strokeDasharray="2 3"
                    />

                    {mainPoints.map((pt, idx) => {
                      const active = idx === activeMonthIdx
                      return (
                        <g key={months[idx]}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={active ? 6 : 4}
                            fill={active ? 'var(--lime)' : 'var(--surface-1)'}
                            stroke="var(--accent)"
                            strokeWidth={active ? 2.5 : 2}
                          />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={18}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setActiveMonthIdx(idx)}
                            onClick={() => setActiveMonthIdx(idx)}
                          />
                        </g>
                      )
                    })}
                  </svg>

                  <div className="mt-1 grid grid-cols-3 px-2">
                    {monthlyTotals.map((item, idx) => (
                      <button
                        key={item.month}
                        type="button"
                        onClick={() => setActiveMonthIdx(idx)}
                        className={`rounded-md py-1 text-center font-mono text-[10px] transition ${
                          idx === activeMonthIdx ? 'font-bold text-accent' : 'text-muted hover:text-text'
                        }`}
                      >
                        {item.month} · {currency.format(item.revenue)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid items-center gap-5 rounded-xl border border-line bg-surface-2/60 p-4 sm:grid-cols-[140px_1fr]">
              <div className="relative mx-auto grid size-32 place-items-center">
                <svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label="Revenue share donut chart">
                  <circle
                    cx="60"
                    cy="60"
                    r={donutRadius}
                    fill="none"
                    stroke="var(--lime)"
                    strokeWidth="14"
                    strokeOpacity="0.85"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={donutRadius}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="14"
                    strokeDasharray={`${leaderDash} ${donutCircumference}`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="block font-mono text-[9px] text-muted">LEADER</span>
                  <span className="font-display text-base font-extrabold text-text">{Math.round(leaderShare * 100)}%</span>
                </div>
              </div>

              <div className="space-y-3">
                {categoryTotals.map((item, idx) => {
                  const pct = Math.round((item.revenue / total) * 100)
                  const dimmed = Boolean(category && category !== item.category)
                  return (
                    <div key={item.category} className={`transition ${dimmed ? 'opacity-40' : 'opacity-100'}`}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 font-semibold text-text">
                          <i className={`size-2 rounded-full ${idx === 0 ? 'bg-accent' : 'bg-lime'}`} />
                          {item.category}
                        </span>
                        <span className="font-mono tabular-nums text-text-soft">
                          {currency.format(item.revenue)} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-1">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${idx === 0 ? 'bg-accent' : 'bg-lime'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <div id={`${demoId}-panel-1`} role="tabpanel" aria-labelledby={`${demoId}-tab-1`} tabIndex={0} hidden={tab !== 'CSV rows'} className="landing-demo-panel">
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-surface-2/80 font-mono text-[10px] uppercase tracking-wider text-text-soft">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5">Month</th>
                  <th scope="col" className="px-3.5 py-2.5">Category</th>
                  <th scope="col" className="px-3.5 py-2.5 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sampleRows.map(row => (
                  <tr key={`${row.month}-${row.category}`} className="transition-colors hover:bg-surface-2/50">
                    <td className="px-3.5 py-2.5 font-mono text-text-soft">{row.month}</td>
                    <td className="px-3.5 py-2.5 font-medium text-text">{row.category}</td>
                    <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-text">{currency.format(row.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div id={`${demoId}-panel-2`} role="tabpanel" aria-labelledby={`${demoId}-tab-2`} tabIndex={0} hidden={tab !== 'Example answer'} className="landing-demo-panel space-y-4 text-sm leading-6">
          <div className="rounded-xl border border-line bg-surface-2/60 p-4">
            <p className="font-mono text-[10px] tracking-wider text-accent">QUESTION</p>
            <h3 className="mt-1 font-display font-bold text-text">Which category earned the most in Q4?</h3>
            <p className="mt-2 text-sm text-text-soft">
              <strong className="text-text">{leader.category}</strong> led with{' '}
              <span className="font-mono font-semibold text-text">{currency.format(leader.revenue)}</span> in revenue,{' '}
              {currency.format(leader.revenue - runnerUp.revenue)} ahead of {runnerUp.category}.
            </p>
          </div>
          <details className="landing-disclosure rounded-xl border border-line bg-surface-2/40 px-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-semibold text-accent">
              Example SQL
              <span className="landing-disclosure-icon ml-auto" aria-hidden="true" />
            </summary>
            <pre className="mb-3 overflow-x-auto rounded-lg border border-line bg-background-deep p-3 font-mono text-xs text-text-soft">
              <code>{`SELECT category, SUM(revenue) AS total_revenue
FROM retail_sales
WHERE month IN ('Oct', 'Nov', 'Dec')
GROUP BY category
ORDER BY total_revenue DESC;`}</code>
            </pre>
          </details>
        </div>
      </div>
    </section>
  )
}
