import { useState } from 'react'
import { ArrowLeft, Check, Copy, FileText, LoaderCircle, Printer, Share2, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { SurfaceCard } from '../../components/ui/SurfaceCard'
import { ThemeToggle } from '../../components/ui/ThemeToggle'
import { DashboardChart } from '../../features/analytics/components/DashboardChart'
import { buildDashboardSnapshot, chartTypeLabel, dashboardCharts, dashboardSummarySource, displayAnalysisTitle, readDashboard, saveDashboard, type DashboardChartDraft } from '../../features/analytics/dashboard-types'
import { ChartAssistant } from '../../features/analytics/components/ChartAssistant'
import { AnalysisBreakdown } from '../../features/analytics/components/AnalysisBreakdown'

export function ReportRoute() {
  const { dashboardId = '' } = useParams()
  return <ReportEditor key={dashboardId} dashboardId={dashboardId} />
}

function ReportEditor({ dashboardId }: { dashboardId: string }) {
  const [dashboard, setDashboard] = useState(() => readDashboard(dashboardId))
  const [shareOpen, setShareOpen] = useState(false)
  const [shareBusy, setShareBusy] = useState(false)
  const [shareError, setShareError] = useState('')
  const [shareUrl, setShareUrl] = useState(dashboard?.publication ? `${window.location.origin}/share/${dashboard.publication.shareId}` : '')
  const [copied, setCopied] = useState(false)

  if (!dashboard) {
    return (
      <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-5 text-text">
        <div className="dot-matrix pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,black,transparent_85%)]" />
        <section className="relative w-full max-w-md overflow-hidden rounded-3xl border border-line-strong bg-surface-1 p-8 text-center shadow-2xl">
          <h1 className="font-display text-2xl font-bold">Report unavailable</h1>
          <p className="mt-2 text-sm leading-6 text-text-soft">
            This report needs the saved dashboard from the browser where it was created.
          </p>
          <Link to="/analytics" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 text-xs font-bold text-white">
            <ArrowLeft size={14} /> Back to Analytics
          </Link>
        </section>
      </main>
    )
  }

  const charts = dashboardCharts(dashboard)
  const summary = dashboardSummarySource(dashboard)
  const warnings = [...new Map(charts.flatMap(chart => chart.source.quality_issues ?? []).map(issue => [`${issue.kind}:${issue.column ?? ''}`, issue])).values()]

  async function publishReport() {
    if (!dashboard || shareBusy) return
    setShareBusy(true)
    setShareError('')
    try {
      const savedResponse = await fetch(`/api/v1/dashboards/${dashboard.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: dashboard.id, title: dashboard.title, spec: { ...dashboard, revision: dashboard.revision + 1 } }),
      })
      const savedBody: unknown = await savedResponse.json().catch(() => null)
      if (!savedResponse.ok) throw new Error('Sharing needs the Neon persistence API to be configured and running.')
      const revision = typeof savedBody === 'object' && savedBody !== null && 'revision' in savedBody && typeof savedBody.revision === 'number' ? savedBody.revision : dashboard.revision + 1
      const updated = { ...dashboard, revision }
      const shareId = crypto.randomUUID()
      const response = await fetch('/api/v1/publications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ share_id: shareId, dashboard_id: dashboard.id, revision, visibility: 'unlisted', expires_at: null, snapshot: buildDashboardSnapshot(updated) }),
      })
      const body: unknown = await response.json().catch(() => null)
      if (!response.ok) throw new Error(typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string' ? body.detail : 'The report could not be shared.')
      const published = { ...updated, publication: { shareId, visibility: 'unlisted' as const } }
      saveDashboard(published)
      setDashboard(published)
      setShareUrl(`${window.location.origin}/share/${shareId}`)
      setShareOpen(false)
    } catch (reason) {
      setShareError(reason instanceof Error ? reason.message : 'The report could not be shared.')
    } finally {
      setShareBusy(false)
    }
  }

  async function revokeReport() {
    if (!dashboard?.publication) return
    const response = await fetch(`/api/v1/publications/${dashboard.publication.shareId}`, { method: 'DELETE' })
    if (!response.ok) { setShareError('The share could not be revoked. Check the persistence API connection.'); return }
    const updated = { ...dashboard, publication: undefined }
    saveDashboard(updated)
    setDashboard(updated)
    setShareUrl('')
  }

  return (
    <main className="min-h-screen bg-background text-text">
      <header className="report-toolbar glass-bar sticky top-0 z-20 flex min-h-16 items-center gap-2 border-b border-line px-3 sm:gap-3 sm:px-4 md:px-8">
        <Link
          to={`/analytics/dashboards/${dashboardId}`}
          aria-label="Back to dashboard"
          className="grid size-10 place-items-center rounded-xl border border-line-strong bg-surface-1 text-text-soft transition hover:border-accent/60 hover:text-accent"
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[9px] tracking-wider text-muted">UNBOUND / GENERATED REPORT</p>
          <h1 className="truncate font-display text-sm font-bold md:text-base">{displayAnalysisTitle(dashboard.title)}</h1>
        </div>
        <ThemeToggle />
        <button
          type="button"
          onClick={() => setShareOpen(open => !open)}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface-1 px-3 text-xs font-bold text-text-soft transition hover:border-accent/60 hover:text-accent"
        >
          <Share2 size={14} />
          <span className="hidden sm:inline">Share report</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent px-3.5 text-xs font-bold text-white shadow-sm ring-1 ring-inset ring-white/20 transition hover:bg-accent-strong"
        >
          <Printer size={14} />
          <span className="hidden sm:inline">Save as PDF</span>
          <span className="sm:hidden">PDF</span>
        </button>
      </header>

      {shareOpen && (
        <section className="report-toolbar mx-auto mt-5 max-w-5xl px-4 md:px-8">
          <div className="relative overflow-hidden rounded-2xl border border-line-strong bg-surface-1 p-5 shadow-xl md:p-6">
            <div className="relative z-10">
              <h2 className="font-display text-base font-bold">Share this report</h2>
              <p className="mt-2 text-xs leading-6 text-text-soft">
                The public link contains the report’s aggregate metrics, charts, and data quality notes. It does not include CSV rows or local paths. Anyone with the unlisted link can read it.
              </p>
              {shareError && <p role="alert" className="mt-3 rounded-lg border border-warning/30 bg-warning-soft p-3 text-xs text-warning">{shareError}</p>}
              <button
                type="button"
                onClick={() => void publishReport()}
                disabled={shareBusy}
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent px-4 text-xs font-bold text-white transition hover:bg-accent-strong disabled:opacity-50"
              >
                {shareBusy ? <LoaderCircle size={14} className="animate-spin" /> : <Share2 size={14} />}
                {shareBusy ? 'Publishing…' : 'Create share link'}
              </button>
            </div>
          </div>
        </section>
      )}

      {shareUrl && (
        <section className="report-toolbar mx-auto mt-4 max-w-5xl px-4 md:px-8">
          <div className="surface-card flex flex-wrap items-center gap-3 p-4">
            <span className="grid size-9 place-items-center rounded-xl bg-lime-soft text-lime">
              <Check size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold">Unlisted report link</p>
              <a className="mt-0.5 block truncate font-mono text-[11px] text-accent hover:underline" href={shareUrl}>
                {shareUrl}
              </a>
            </div>
            <button
              type="button"
              aria-label="Copy report share link"
              onClick={() => {
                void navigator.clipboard?.writeText(shareUrl)
                setCopied(true)
                window.setTimeout(() => setCopied(false), 1800)
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3 text-xs font-semibold text-text-soft hover:text-accent"
            >
              {copied ? <Check size={13} className="text-lime" /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {dashboard.publication && (
              <button type="button" onClick={() => void revokeReport()} className="rounded-xl px-3 py-2 text-xs font-semibold text-text-soft hover:bg-danger-soft hover:text-danger">
                Revoke link
              </button>
            )}
          </div>
        </section>
      )}

      <article className="report-document mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-12">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-7">
          <div>
            <Badge tone="accent">
              <FileText size={12} /> ANALYSIS REPORT
            </Badge>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight md:text-5xl">
              {displayAnalysisTitle(dashboard.title)}
            </h2>
            <p className="mt-3 font-mono text-xs text-text-soft">
              Created {new Date(dashboard.createdAt).toLocaleString()} · {charts.length} chart views · Revision {dashboard.revision}
            </p>
          </div>
          <Badge tone="lime" dotTone="lime">
            <ShieldCheck size={12} /> AGGREGATE RESULTS
          </Badge>
        </div>

        <section className="surface-card mt-7 p-5 md:p-7">
          <p className="font-mono text-[10px] tracking-widest text-accent">EXECUTIVE SUMMARY</p>
          <p className="mb-0 mt-3 text-sm leading-7 text-text md:text-base">{summary?.answer ?? 'No charts or metrics in this report.'}</p>
          {summary && (
            <p className="mb-0 mt-3 font-mono text-xs leading-5 text-muted">
              Calculated with DuckDB · {summary.plan.aggregation} of {summary.plan.measure ?? 'rows'}
              {summary.plan.group_by ? ` grouped by ${summary.plan.group_by}` : ''} · {summary.plan.period.replaceAll('_', ' ')}.
            </p>
          )}
        </section>

        {dashboard.kpis?.length ? (
          <section className="mt-6 grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {dashboard.kpis.map((metric, index) => {
              const value = metric.rows[0]?.value
              return (
                <SurfaceCard key={`${metric.plan.title}-${index}`} className="break-inside-avoid p-5">
                  <p className="font-mono text-[10px] tracking-wider text-accent">
                    {(metric.plan.measure ?? 'ROWS ANALYZED').toUpperCase()}
                  </p>
                  <p className="mt-2.5 font-display text-2xl font-extrabold tabular-nums tracking-tight">
                    {typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(value ?? '—')}
                  </p>
                  <p className="mt-1.5 text-xs text-text-soft">{metric.plan.title}</p>
                </SurfaceCard>
              )
            })}
          </section>
        ) : null}

        {charts.some(chart => chart.source.plan.date_column) && (
          <section className="mt-9" id="sales-trends">
            <div className="mb-4">
              <p className="font-mono text-[10px] tracking-widest text-accent">TIME SERIES</p>
              <h3 className="mt-1 font-display text-xl font-bold md:text-2xl">Performance over time</h3>
            </div>
            <div className="space-y-5">
              {charts.filter(chart => chart.source.plan.date_column).map(chart => <ReportChart key={chart.id} chart={chart} />)}
            </div>
          </section>
        )}

        {charts.some(chart => !chart.source.plan.date_column) && (
          <section className="mt-9" id="product-store-analysis">
            <div className="mb-4">
              <p className="font-mono text-[10px] tracking-widest text-accent">GROUP COMPARISONS</p>
              <h3 className="mt-1 font-display text-xl font-bold md:text-2xl">How results vary across the file</h3>
            </div>
            <div className="space-y-5">
              {charts.filter(chart => !chart.source.plan.date_column).map(chart => <ReportChart key={chart.id} chart={chart} />)}
            </div>
          </section>
        )}

        <AnalysisBreakdown charts={charts} />

        {warnings.length > 0 && (
          <section className="mt-7 break-inside-avoid rounded-2xl border border-warning/35 bg-warning-soft p-5 md:p-7">
            <p className="font-mono text-[10px] tracking-widest text-warning">DATA QUALITY NOTES</p>
            <h3 className="mt-2 font-display text-lg font-bold">Review these caveats before relying on totals</h3>
            <ul className="mb-0 mt-3 space-y-2">
              {warnings.map((issue, index) => (
                <li key={`${issue.kind}-${issue.column}-${index}`} className="flex gap-2 text-xs leading-6 text-text-soft">
                  <span className="text-warning">•</span>
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="surface-card mt-8 p-5 md:p-7" id="methodology">
          <p className="font-mono text-[10px] tracking-widest text-accent">HOW THIS WAS WORKED OUT</p>
          <h3 className="mt-1.5 font-display text-xl font-bold">Source and method</h3>
          <p className="mb-0 mt-3 text-xs leading-6 text-text-soft sm:text-sm">
            The numbers in this report were queried from the selected CSV with DuckDB. Each chart caption shows the aggregation and grouping used. Review the data quality notes above before treating totals as exact. This report contains aggregate results only; it does not include source rows or local file paths.
          </p>
        </section>

        <ChartAssistant
          charts={charts}
          datasetId={dashboard.source.dataset_id}
          onApply={next => {
            const updated = { ...dashboard, charts: next, chartType: next[0]?.chartType ?? dashboard.chartType }
            saveDashboard(updated)
            setDashboard(updated)
          }}
        />

        <footer className="mt-8 border-t border-line pt-4 font-mono text-[11px] leading-5 text-muted">
          Use your browser’s print dialog and choose “Save as PDF” to export.
        </footer>
      </article>
    </main>
  )
}

function ReportChart({ chart }: { chart: DashboardChartDraft }) {
  return (
    <section className="surface-card break-inside-avoid p-5 md:p-6">
      <div className="mb-4">
        <Badge tone="accent">{chartTypeLabel(chart.chartType).toUpperCase()} · {chart.source.rows.length} RESULT ROWS</Badge>
        <h4 className="mt-2.5 font-display text-lg font-bold">{displayAnalysisTitle(chart.title)}</h4>
        <p className="mt-1 font-mono text-[11px] text-text-soft">
          {chart.source.plan.aggregation} of {chart.source.plan.measure ?? 'rows'}
          {chart.source.plan.group_by ? ` by ${chart.source.plan.group_by}` : ''}
        </p>
      </div>
      <div className="rounded-xl border border-line bg-background-deep/55 p-3">
        <DashboardChart result={chart.source} type={chart.chartType} />
      </div>
      <p className="mb-0 mt-4 text-xs leading-6 text-text-soft sm:text-sm">{chart.source.answer}</p>
    </section>
  )
}
