import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Icon } from '../../components/ui/Icon'
import { DashboardPreview } from './components/DashboardPreview'

const barHeights = [28, 43, 34, 51, 45, 64, 58, 76, 68, 86, 79, 96]

export function HeroSection() {
  return (
    <section id="home" className="landing-hero relative isolate overflow-hidden px-5 py-14 md:px-10 md:py-20 xl:px-[8vw]">
      <div className="landing-plot" aria-hidden="true">
        {barHeights.map(height => <span key={height} style={{ height: `${height}%` }} />)}
      </div>

      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[.9fr_1.1fr] lg:gap-14">
        <div className="max-w-xl">
          <Badge tone="accent" dotTone="lime">
            LOCAL-FIRST CSV ANALYTICS
          </Badge>

          <h1 className="mt-5 font-display text-[clamp(2.5rem,4.7vw,4.15rem)] font-extrabold leading-[1.03] tracking-[-.045em] text-text">
            Ask questions about your CSV.
          </h1>

          <p className="mb-7 mt-5 max-w-md text-base leading-7 text-text-soft">
            Unbound runs your analysis on your device. Ask in plain language, inspect the SQL behind every answer, then shape dashboards or PDF reports.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              className="landing-action landing-press inline-flex min-h-12 items-center gap-2 rounded-xl px-5 text-sm font-bold text-white shadow-sm ring-1 ring-inset ring-white/20 transition"
              to="/analytics"
            >
              Open Analytics
              <Icon name="arrow" size={16} />
            </Link>
            <a
              href="#how-it-works"
              className="landing-press inline-flex min-h-12 items-center gap-2 rounded-xl border border-line-strong bg-surface-1/85 px-5 text-sm font-semibold text-text transition hover:border-accent/50 hover:text-accent"
            >
              See how it works
            </a>
          </div>

          <div className="mt-8 flex flex-wrap gap-2 text-[11px] font-medium text-text-soft">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-1/85 px-3 py-1.5">
              <Icon name="database" size={13} className="text-accent" /> Local DuckDB engine
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-1/85 px-3 py-1.5">
              <Icon name="lock" size={13} className="text-accent" /> Files stay on device
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-1/85 px-3 py-1.5">
              <Icon name="spark" size={13} className="text-lime" /> Inspectable SQL
            </span>
          </div>
        </div>

        <div id="demo" className="min-w-0">
          <DashboardPreview />
        </div>
      </div>
    </section>
  )
}
