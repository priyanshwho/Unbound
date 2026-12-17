import { useEffect, useState } from 'react'
import { ArrowLeft, BarChart3, ExternalLink, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { BrandMark } from '../../components/ui/BrandMark'
import { SurfaceCard } from '../../components/ui/SurfaceCard'
import { ThemeToggle } from '../../components/ui/ThemeToggle'
import { DashboardChart } from '../../features/analytics/components/DashboardChart'
import type { AnalysisResponse } from '../../features/analysis-chat/types'
import type { DashboardSnapshot } from '../../features/analytics/dashboard-types'

type SharedPublication = { visibility: 'public' | 'unlisted'; snapshot: DashboardSnapshot }
type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; publication: SharedPublication }

const publicApiUrl = import.meta.env.VITE_PUBLIC_PERSISTENCE_API_URL?.replace(/\/$/, '')

export function SharedDashboardRoute() {
  const { shareId = '' } = useParams()
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    const endpoint = publicApiUrl ? `${publicApiUrl}/v1/share/${shareId}` : `/api/v1/share/${shareId}`
    void fetch(endpoint).then(async response => {
      const body: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const detail = typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string'
          ? body.detail
          : 'This dashboard is unavailable, expired, or has been revoked.'
        throw new Error(detail)
      }
      return body as SharedPublication
    }).then(publication => {
      if (active) setState({ status: 'ready', publication })
    }).catch(reason => {
      if (active) setState({ status: 'error', message: reason instanceof Error ? reason.message : 'The shared dashboard could not be loaded.' })
    })
    return () => { active = false }
  }, [shareId])

  if (state.status !== 'ready') {
    return (
      <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-5 text-text">
        <div className="dot-matrix pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,black,transparent_85%)]" />
        <section className="relative w-full max-w-md overflow-hidden rounded-3xl border border-line-strong bg-surface-1 p-8 text-center shadow-2xl">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-accent/30 bg-accent-soft text-accent">
            <BarChart3 size={21} />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold">
            {state.status === 'loading' ? 'Opening snapshot…' : 'Snapshot unavailable'}
          </h1>
          <p role={state.status === 'error' ? 'alert' : undefined} className="mt-2 text-sm leading-6 text-text-soft">
            {state.status === 'loading' ? 'Loading the read-only dashboard.' : state.message}
          </p>
          {state.status === 'error' && (
            <Link
              to="/"
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 text-xs font-bold text-white"
            >
              <ArrowLeft size={14} /> Back to Unbound
            </Link>
          )}
        </section>
      </main>
    )
  }

  const { snapshot } = state.publication
  const charts = snapshot.charts.map(chart => {
    const chartType = chart.type === 'donut' ? 'pie' : chart.type
    const result: AnalysisResponse = {
      dataset_id: '',
      answer: 'Published aggregate snapshot. Source CSV rows and local paths are not included.',
      plan: {
        measure: chart.data[0]?.series ?? 'Value',
        group_by: 'Group',
        aggregation: 'sum',
        date_column: null,
        period: 'all_time',
        date_grain: null,
        chart_type: chartType,
        title: chart.title,
      },
      rows: chart.data.map(row => ({ category: row.label, value: row.value })),
      quality_issues: [],
    }
    return { ...chart, chartType, result }
  })

  return (
    <main className="min-h-screen bg-background text-text">
      <header className="glass-bar sticky top-0 z-20 flex min-h-16 items-center gap-3 border-b border-line px-4 md:px-8">
        <Link to="/" className="inline-flex items-center gap-2 font-display text-base font-extrabold tracking-tight">
          <BrandMark /> unbound<span className="text-accent">.</span>
        </Link>
        <div className="ml-auto flex items-center gap-2.5">
          <Badge tone="lime" dotTone="lime">
            <ShieldCheck size={12} /> READ-ONLY · {state.publication.visibility.toUpperCase()}
          </Badge>
          <ThemeToggle />
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="accent">SHARED SNAPSHOT · GENERATED REPORT</Badge>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight md:text-4xl">
              {snapshot.title}
            </h1>
            <p className="mt-2 text-xs text-text-soft sm:text-sm">
              Aggregate values prepared by the dashboard owner.
            </p>
          </div>
          <Link
            to="/analytics"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface-1 px-4 text-xs font-bold text-text-soft transition hover:border-accent/60 hover:text-accent"
          >
            Explore Unbound <ExternalLink size={13} />
          </Link>
        </div>

        {snapshot.summary && (
          <section className="surface-card mt-7 p-5 md:p-7">
            <p className="font-mono text-[10px] tracking-widest text-accent">SUMMARY</p>
            <p className="mb-0 mt-3 text-sm leading-7 text-text md:text-base">{snapshot.summary}</p>
          </section>
        )}

        {snapshot.kpis.length > 0 && (
          <section className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {snapshot.kpis.map(kpi => (
              <SurfaceCard key={kpi.id} className="p-5">
                <p className="font-mono text-[10px] tracking-wider text-accent">{kpi.label.toUpperCase()}</p>
                <p className="mt-2.5 font-display text-2xl font-extrabold tabular-nums tracking-tight">
                  {typeof kpi.value === 'number' ? kpi.value.toLocaleString() : kpi.value}
                </p>
              </SurfaceCard>
            ))}
          </section>
        )}

        <section className="mt-6 grid gap-5 xl:grid-cols-2">
          {charts.map(chart => (
            <article key={chart.id} className="surface-card min-w-0 p-5 md:p-6">
              <div className="mb-4">
                <Badge tone="accent">{chart.type.replace('_', ' ').toUpperCase()}</Badge>
                <h2 className="mt-2.5 font-display text-lg font-bold tracking-tight">{chart.title}</h2>
              </div>
              <div className="rounded-xl border border-line bg-background-deep/55 p-3">
                <DashboardChart result={chart.result} type={chart.chartType} />
              </div>
            </article>
          ))}
        </section>

        {snapshot.warnings?.length > 0 && (
          <section className="mt-6 rounded-2xl border border-warning/35 bg-warning-soft p-5">
            <h2 className="font-display text-base font-bold">Data quality notes</h2>
            <ul className="mb-0 mt-3 space-y-2">
              {snapshot.warnings.map((warning, index) => (
                <li className="flex gap-2 text-xs leading-5 text-text-soft" key={`${warning}-${index}`}>
                  <span className="text-warning">⚠</span>
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-6 text-xs leading-5 text-muted">
          Read-only snapshot. It contains aggregate chart data only; no source files or row-level records are available on this page.
        </p>
      </div>
    </main>
  )
}
