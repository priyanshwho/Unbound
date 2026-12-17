import { useEffect, useState } from 'react'
import { ArrowLeft, Ban, BarChart3, Check, Copy, FileText, LoaderCircle, Plus, Save, Share2, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { SurfaceCard } from '../../components/ui/SurfaceCard'
import { ThemeToggle } from '../../components/ui/ThemeToggle'
import { DashboardChart } from '../../features/analytics/components/DashboardChart'
import { buildDashboardSnapshot, chartTypeLabel, dashboardCharts, displayAnalysisTitle, readDashboard, saveDashboard, type DashboardChartDraft, type DashboardChartType, type DashboardDraft } from '../../features/analytics/dashboard-types'
import { ChartAssistant } from '../../features/analytics/components/ChartAssistant'
import { AnalysisBreakdown } from '../../features/analytics/components/AnalysisBreakdown'

export function DashboardRoute() {
  const { dashboardId = '' } = useParams()
  return <DashboardEditor key={dashboardId} dashboardId={dashboardId} />
}

function DashboardEditor({ dashboardId }: { dashboardId: string }) {
  const [dashboard, setDashboard] = useState<DashboardDraft | null>(() => readDashboard(dashboardId))
  const [saved, setSaved] = useState(false)
  const [publishOpen, setPublishOpen] = useState(false)
  const [visibility, setVisibility] = useState<'unlisted' | 'public'>('unlisted')
  const [expiry, setExpiry] = useState<'never' | '7d' | '30d'>('never')
  const [publishBusy, setPublishBusy] = useState(false)
  const [publishError, setPublishError] = useState('')
  const [shareUrl, setShareUrl] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)

  useEffect(() => {
    if (dashboard || !dashboardId) return
    let active = true
    void fetch(`/api/v1/dashboards/${dashboardId}`).then(response => response.ok ? response.json() : null).then((remote: unknown) => {
      if (!active || typeof remote !== 'object' || remote === null || !('spec' in remote)) return
      const remoteRecord = remote as Record<string, unknown>
      const spec = remoteRecord.spec as DashboardDraft
      if (spec?.version !== 1 || spec.id !== dashboardId || !spec.source || !Array.isArray(spec.source.rows)) return
      const restored = { ...spec, revision: typeof remoteRecord.revision === 'number' ? remoteRecord.revision : spec.revision ?? 0 }
      setDashboard(restored)
      saveDashboard(restored)
    }).catch(() => { /* Local-only drafts remain available without Neon. */ })
    return () => { active = false }
  }, [dashboard, dashboardId])

  function getCharts(draft = dashboard): DashboardChartDraft[] {
    if (!draft) return []
    return dashboardCharts(draft)
  }

  function applyCharts(charts: DashboardChartDraft[]) {
    if (!dashboard) return
    const updated = { ...dashboard, charts, chartType: charts[0]?.chartType ?? dashboard.chartType }
    saveDashboard(updated)
    setDashboard(updated)
    setSaved(false)
  }

  function updateChart(chartId: string, type: DashboardChartType) {
    applyCharts(getCharts().map(chart => chart.id === chartId ? { ...chart, chartType: type } : chart))
  }

  function addChart() {
    if (!dashboard) return
    const charts = getCharts()
    if (charts.length >= 12) return
    const available: DashboardChartType[] = ['bar', 'horizontal_bar', 'line', 'pie', 'table']
    const chartType = available.find(type => !charts.some(chart => chart.chartType === type)) ?? available[0]
    applyCharts([...charts, { id: crypto.randomUUID(), title: `${dashboard.source.plan.title} · View ${charts.length + 1}`, source: dashboard.source, chartType }])
  }

  async function persist() {
    if (!dashboard) return
    const next = { ...dashboard, revision: dashboard.revision + 1 }
    saveDashboard(next)
    setDashboard(next)
    setSaved(true)
    try {
      const response = await fetch(`/api/v1/dashboards/${next.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: next.id, title: next.title, spec: next }),
      })
      if (response.ok) {
        const savedRevision: unknown = await response.json()
        if (typeof savedRevision === 'object' && savedRevision !== null && 'revision' in savedRevision && typeof savedRevision.revision === 'number') {
          const synced = { ...next, revision: savedRevision.revision }
          saveDashboard(synced)
          setDashboard(synced)
        }
      }
    } catch { /* The local draft is already saved. */ }
  }

  async function publishDashboard() {
    if (!dashboard || publishBusy) return
    setPublishBusy(true)
    setPublishError('')
    const shareId = crypto.randomUUID()
    const expiresAt = expiry === 'never' ? null : new Date(Date.now() + (expiry === '7d' ? 7 : 30) * 24 * 60 * 60 * 1000).toISOString()
    try {
      const response = await fetch('/api/v1/publications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ share_id: shareId, dashboard_id: dashboard.id, revision: dashboard.revision, visibility, expires_at: expiresAt, snapshot: buildDashboardSnapshot(dashboard) }),
      })
      const body: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        const detail = typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string' ? body.detail : 'The share could not be published. Configure the Neon persistence API, then retry.'
        throw new Error(detail)
      }
      const next = { ...dashboard, publication: { shareId, visibility } }
      setDashboard(next)
      saveDashboard(next)
      setShareUrl(`${window.location.origin}/share/${shareId}`)
      setPublishOpen(false)
    } catch (reason) {
      setPublishError(reason instanceof Error ? reason.message : 'The dashboard could not be published.')
    } finally {
      setPublishBusy(false)
    }
  }

  async function revokeShare() {
    if (!dashboard?.publication) return
    try {
      const response = await fetch(`/api/v1/publications/${dashboard.publication.shareId}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('The share could not be revoked. Check the Neon API connection.')
      const next = { ...dashboard, publication: undefined }
      setDashboard(next)
      saveDashboard(next)
      setShareUrl('')
    } catch (reason) {
      setPublishError(reason instanceof Error ? reason.message : 'The share could not be revoked.')
    }
  }

  if (!dashboard) {
    return (
      <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-6 text-text">
        <div className="dot-matrix pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,black,transparent_85%)]" />
        <section className="relative w-full max-w-md overflow-hidden rounded-3xl border border-line-strong bg-surface-1 p-8 text-center shadow-2xl">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-accent/30 bg-accent-soft text-accent">
            <BarChart3 size={21} />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold">Dashboard not found</h1>
          <p className="mt-2 text-sm leading-6 text-text-soft">
            This dashboard may have been removed from this browser. Create one from an answer in Analytics.
          </p>
          <Link
            to="/analytics"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 text-xs font-bold text-white shadow-lg shadow-accent/20 transition hover:bg-accent-strong"
          >
            <ArrowLeft size={15} /> Return to Analytics
          </Link>
        </section>
      </main>
    )
  }

  const activePublication = dashboard.publication
  const qualityIssues = [...new Map(getCharts().flatMap(chart => chart.source.quality_issues ?? []).map(issue => [`${issue.kind}:${issue.column ?? ''}`, issue])).values()]
  const dashboardKpis = dashboard.kpis ?? []
  const resolvedShareUrl = shareUrl || (activePublication ? `${window.location.origin}/share/${activePublication.shareId}` : '')

  return (
    <main className="min-h-screen bg-background text-text">
      <header className="glass-bar sticky top-0 z-20 flex min-h-16 items-center gap-2.5 border-b border-line px-4 md:gap-3.5 md:px-8">
        <Link
          to="/analytics"
          className="grid size-10 place-items-center rounded-xl border border-line-strong bg-surface-1 text-text-soft transition hover:border-accent/60 hover:text-accent"
          aria-label="Back to Analytics"
        >
          <ArrowLeft size={16} />
        </Link>

        <div className="min-w-0 flex-1">
          <p className="font-mono text-[9px] tracking-wider text-muted">
            UNBOUND / DASHBOARD · REVISION {dashboard.revision}
          </p>
          <h1 className="truncate font-display text-sm font-bold md:text-base">
            {displayAnalysisTitle(dashboard.title)}
          </h1>
        </div>

        <ThemeToggle />

        <Link
          to={`/analytics/reports/${dashboard.id}`}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface-1 px-3 text-xs font-bold text-text-soft transition hover:border-accent/60 hover:text-accent"
        >
          <FileText size={14} />
          <span className="hidden sm:inline">Generate report</span>
          <span className="sm:hidden">Report</span>
        </Link>

        <button
          type="button"
          onClick={() => setPublishOpen(open => !open)}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface-1 px-3 text-xs font-bold text-text-soft transition hover:border-accent/60 hover:text-accent"
        >
          <Share2 size={14} />
          <span className="hidden sm:inline">Share</span>
        </button>

        <button
          type="button"
          onClick={() => void persist()}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent px-3.5 text-xs font-bold text-white shadow-sm ring-1 ring-inset ring-white/20 transition hover:bg-accent-strong"
        >
          {saved ? <Check size={14} /> : <Save size={14} />}
          <span>{saved ? 'Saved' : 'Save changes'}</span>
        </button>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-7 md:px-8 md:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="accent">LOCAL DASHBOARD · REVISION {dashboard.revision}</Badge>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight md:text-4xl">
              {displayAnalysisTitle(dashboard.title)}
            </h2>
            <p className="mt-2 text-xs text-text-soft sm:text-sm">
              Based on {dashboard.source.plan.aggregation} of {dashboard.source.plan.measure ?? 'rows'} from local CSV data.
            </p>
            {qualityIssues.length > 0 && (
              <ul className="mt-3 max-w-3xl space-y-1.5">
                {qualityIssues.map((issue, index) => (
                  <li
                    key={`${issue.kind}-${issue.column}-${index}`}
                    className="flex gap-2 rounded-xl border border-warning/30 bg-warning-soft px-3.5 py-2 text-xs leading-5 text-text"
                  >
                    <span aria-hidden="true" className="text-warning">⚠</span>
                    <span>{issue.message} Affected charts may be inaccurate.</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            onClick={addChart}
            disabled={getCharts().length >= 12}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface-1 px-4 text-xs font-bold text-text-soft transition hover:border-accent/60 hover:text-accent disabled:opacity-50"
          >
            <Plus size={14} /> Add chart view
          </button>
        </div>

        {dashboardKpis.length > 0 && (
          <section aria-label="Dashboard key metrics" className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {dashboardKpis.map((metric, index) => {
              const value = metric.rows[0]?.value
              return (
                <SurfaceCard key={`${metric.plan.title}-${index}`} className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] tracking-wider text-accent">
                      {(metric.plan.measure ?? 'ROWS ANALYZED').toUpperCase()}
                    </p>
                    <span className="size-1.5 rounded-full bg-lime" />
                  </div>
                  <p className="mt-3 font-display text-3xl font-extrabold tabular-nums tracking-tight text-text">
                    {typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(value ?? '—')}
                  </p>
                  <p className="mt-1.5 text-xs text-text-soft">{metric.plan.title}</p>
                </SurfaceCard>
              )
            })}
          </section>
        )}

        <section className="mt-7 grid gap-5 xl:grid-cols-2">
          {getCharts().map(chart => (
            <article key={chart.id} className="surface-card min-w-0 p-5 md:p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <Badge tone="accent">{chartTypeLabel(chart.chartType)}</Badge>
                  <h3 className="mt-2.5 truncate font-display text-lg font-bold tracking-tight">
                    {displayAnalysisTitle(chart.title)}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <label className="sr-only" htmlFor={`chart-type-${chart.id}`}>
                    Chart style for {chart.title}
                  </label>
                  <select
                    id={`chart-type-${chart.id}`}
                    value={chart.chartType}
                    onChange={event => updateChart(chart.id, event.target.value as DashboardChartType)}
                    className="form-field min-h-9 min-w-36"
                  >
                    <option value="line">Line chart</option>
                    <option value="bar">Vertical bars</option>
                    <option value="horizontal_bar">Horizontal bars</option>
                    <option value="pie">Pie chart</option>
                    <option value="table">Data table</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => applyCharts(getCharts().filter(item => item.id !== chart.id))}
                    aria-label={`Remove ${chart.title}`}
                    className="grid size-9 place-items-center rounded-xl border border-line bg-surface-2 text-muted transition hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>
              <p className="mb-3 font-mono text-[10px] text-muted">
                {chart.source.rows.length} groups · {chart.source.plan.aggregation} of {chart.source.plan.measure ?? 'rows'}
              </p>
              <div className="rounded-xl border border-line bg-background-deep/55 p-3">
                <DashboardChart result={chart.source} type={chart.chartType} />
              </div>
            </article>
          ))}
        </section>

        <AnalysisBreakdown charts={getCharts()} />

        {publishOpen && (
          <section className="relative mt-6 overflow-hidden rounded-2xl border border-line-strong bg-surface-1 p-5 shadow-xl md:p-6">
            <div className="relative z-10">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge tone="accent">PUBLICATION PREVIEW</Badge>
                  <h3 className="mt-2.5 font-display text-lg font-bold">Review what gets shared</h3>
                  <p className="mt-1 text-xs leading-5 text-text-soft">
                    Only this aggregate result is published. Raw CSV rows and local file paths are excluded.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close publication preview"
                  onClick={() => setPublishOpen(false)}
                  className="grid size-9 place-items-center rounded-xl border border-line bg-surface-2 text-muted transition hover:text-text"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="mt-4 rounded-xl border border-line bg-surface-2/80 p-4">
                <p className="font-display text-sm font-bold">{displayAnalysisTitle(dashboard.title)}</p>
                <p className="mt-1 font-mono text-[11px] text-text-soft">
                  {dashboard.source.plan.title} · {dashboard.source.rows.length} aggregate groups · {chartTypeLabel(dashboard.chartType)}
                </p>
                <p className="mt-2 text-xs leading-5 text-text-soft">{dashboard.source.answer}</p>
                {dashboard.source.rows.length > 0 && dashboard.source.rows.length < 5 && (
                  <p role="status" className="mt-3 rounded-xl border border-warning/35 bg-warning-soft p-3 text-xs leading-5 text-text">
                    This snapshot has fewer than five groups. Small groups can reveal sensitive information, so review the result before sharing.
                  </p>
                )}
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-text-soft">
                  Link access
                  <select className="form-field" value={visibility} onChange={event => setVisibility(event.target.value as 'unlisted' | 'public')}>
                    <option value="unlisted">Unlisted · anyone with link</option>
                    <option value="public">Public snapshot</option>
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-text-soft">
                  Link expires
                  <select className="form-field" value={expiry} onChange={event => setExpiry(event.target.value as 'never' | '7d' | '30d')}>
                    <option value="never">Never</option>
                    <option value="7d">In 7 days</option>
                    <option value="30d">In 30 days</option>
                  </select>
                </label>
              </div>

              {publishError && (
                <p role="alert" className="mt-3 rounded-xl border border-warning/35 bg-warning-soft p-3 text-xs text-text">
                  {publishError}
                </p>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <p className="mb-0 max-w-lg text-[11px] leading-5 text-muted">
                  The viewer is read-only. Anyone holding an unlisted link can open the snapshot until it expires or you revoke it.
                </p>
                <button
                  type="button"
                  onClick={() => void publishDashboard()}
                  disabled={publishBusy || dashboard.revision < 1 || !saved}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent px-4 text-xs font-bold text-white shadow-sm transition hover:bg-accent-strong disabled:opacity-50"
                >
                  {publishBusy ? <LoaderCircle size={14} className="animate-spin" /> : <Share2 size={14} />}
                  {publishBusy ? 'Publishing…' : dashboard.revision < 1 || !saved ? 'Save dashboard first' : 'Publish snapshot'}
                </button>
              </div>
            </div>
          </section>
        )}

        {activePublication && (
          <section className="surface-card mt-5 flex flex-wrap items-center gap-3 p-4">
            <span className="grid size-10 place-items-center rounded-xl border border-lime/30 bg-lime-soft text-lime">
              <Check size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold">Snapshot published · {activePublication.visibility}</p>
              <Link to={`/share/${activePublication.shareId}`} className="mt-0.5 block truncate font-mono text-[11px] text-accent hover:underline">
                {resolvedShareUrl}
              </Link>
            </div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(resolvedShareUrl)
                setCopiedLink(true)
                window.setTimeout(() => setCopiedLink(false), 1800)
              }}
              aria-label="Copy share link"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3 text-xs font-semibold text-text-soft transition hover:border-accent/50 hover:text-accent"
            >
              {copiedLink ? <Check size={13} className="text-lime" /> : <Copy size={13} />}
              <span>{copiedLink ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={() => void revokeShare()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line-strong px-3 text-xs font-semibold text-text-soft transition hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
            >
              <Ban size={13} /> Revoke
            </button>
          </section>
        )}

        <ChartAssistant charts={getCharts()} datasetId={dashboard.source.dataset_id} onApply={applyCharts} />

        <p className="mt-6 text-xs leading-5 text-muted">
          This draft is stored in this browser. When Neon persistence is configured, Save changes also syncs the validated dashboard spec.
        </p>
      </div>
    </main>
  )
}
