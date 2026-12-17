import { Badge } from '../../components/ui/Badge'
import { Icon } from '../../components/ui/Icon'
import { MotionReveal } from '../../components/ui/MotionReveal'

const schemaColumns = [
  { name: 'order_date', type: 'DATE', note: '0 nulls' },
  { name: 'category', type: 'VARCHAR', note: '6 unique' },
  { name: 'revenue', type: 'DOUBLE', note: 'Measure' },
]

const chartModes = ['Vertical bars', 'Line trend', 'Horizontal bars', 'Donut', 'PDF report']

export function FeaturesSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="landing-band border-y border-line px-5 py-16 md:px-10 md:py-24 xl:px-[8vw]"
    >
      <div className="mx-auto max-w-6xl">
        <MotionReveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <Badge tone="accent">01 / CAPABILITIES</Badge>
              <h2 id="features-title" className="landing-heading mt-4 text-text">
                From raw CSV to calm clarity.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-text-soft">
              Every stage stays anchored to your local DuckDB engine—from schema inspection to editable dashboards and PDF exports.
            </p>
          </div>
        </MotionReveal>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-12">
          <MotionReveal delay={40} className="md:col-span-7">
            <article className="landing-bento-card flex h-full flex-col justify-between p-6 md:p-7">
              <div className="flex items-start justify-between gap-4">
                <span className="grid size-11 place-items-center rounded-xl border border-accent/25 bg-accent-soft text-accent">
                  <Icon name="upload" size={20} />
                </span>
                <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 font-mono text-[10px] text-muted">
                  01 · CHECK YOUR CSV
                </span>
              </div>

              <div className="my-6 overflow-hidden rounded-xl border border-line bg-surface-2/75">
                <div className="grid grid-cols-[1.2fr_.9fr_.8fr] border-b border-line px-3.5 py-2 font-mono text-[10px] text-muted">
                  <span>COLUMN</span>
                  <span>DETECTED TYPE</span>
                  <span className="text-right">STATUS</span>
                </div>
                {schemaColumns.map(column => (
                  <div
                    key={column.name}
                    className="grid grid-cols-[1.2fr_.9fr_.8fr] items-center border-b border-line px-3.5 py-2.5 text-xs last:border-b-0"
                  >
                    <span className="font-semibold text-text">{column.name}</span>
                    <span className="font-mono text-[10px] text-accent">{column.type}</span>
                    <span className="text-right font-mono text-[10px] text-lime">{column.note}</span>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="font-display text-lg font-bold text-text md:text-xl">
                  Inspect schema &amp; data quality first
                </h3>
                <p className="mt-2 max-w-xl text-xs leading-6 text-text-soft sm:text-sm">
                  Review inferred dates, measures, missing values, and duplicate warnings before any calculation runs.
                </p>
              </div>
            </article>
          </MotionReveal>

          <MotionReveal delay={80} className="md:col-span-5">
            <figure className="group relative flex h-full min-h-[300px] flex-col justify-between overflow-hidden rounded-2xl border border-line-strong bg-surface-1 shadow-[0_18px_46px_-22px_var(--shadow)]">
              <img
                src="/images/editorial-sculpture.jpg"
                alt="Architectural brushed aluminum bars and cobalt frosted glass sheets representing structured data"
                width="1024"
                height="768"
                loading="lazy"
                className="landing-editorial-img absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/85" />
              <figcaption className="relative z-10 flex items-center justify-between p-5 font-mono text-[10px] tracking-[.12em] text-white/90">
                <span className="rounded-full border border-white/20 bg-black/40 px-2.5 py-1 backdrop-blur-md">
                  LOCAL DUCKDB
                </span>
                <span className="rounded-full border border-white/20 bg-black/40 px-2.5 py-1 text-lime backdrop-blur-md">
                  READ-ONLY
                </span>
              </figcaption>
              <div className="relative z-10 p-6 text-white">
                <p className="font-mono text-[10px] tracking-widest text-white/75">02 · VERIFIED MATH</p>
                <h3 className="mt-1.5 font-display text-lg font-bold leading-snug md:text-xl">
                  The model explains, it never invents numbers.
                </h3>
              </div>
            </figure>
          </MotionReveal>

          <MotionReveal delay={120} className="md:col-span-5">
            <article className="landing-bento-card flex h-full flex-col justify-between p-6 md:p-7">
              <div className="flex items-start justify-between gap-4">
                <span className="grid size-11 place-items-center rounded-xl border border-accent/25 bg-accent-soft text-accent">
                  <Icon name="chat" size={20} />
                </span>
                <span className="font-mono text-[10px] text-muted">03 · PLAIN LANGUAGE</span>
              </div>

              <div className="my-5 space-y-2.5 rounded-xl border border-line bg-surface-2/80 p-4">
                <p className="text-xs font-semibold text-text">“Which region grew fastest in Q4?”</p>
                <pre className="overflow-x-auto rounded-lg border border-line bg-background-deep px-3 py-2 font-mono text-[10px] text-accent">
                  SELECT region, SUM(revenue) FROM sales GROUP BY 1
                </pre>
              </div>

              <div>
                <h3 className="font-display text-lg font-bold text-text">
                  Check the calculation
                </h3>
                <p className="mt-2 text-xs leading-6 text-text-soft sm:text-sm">
                  Open the exact SQL query and returned rows behind every answer to verify how each number was computed.
                </p>
              </div>
            </article>
          </MotionReveal>

          <MotionReveal delay={160} className="md:col-span-7">
            <article className="landing-bento-card flex h-full flex-col justify-between p-6 md:p-7">
              <div className="flex items-start justify-between gap-4">
                <span className="grid size-11 place-items-center rounded-xl border border-lime/30 bg-lime-soft text-lime">
                  <Icon name="chart" size={20} />
                </span>
                <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 font-mono text-[10px] text-muted">
                  04 · PRESENT RESULTS
                </span>
              </div>

              <div className="my-6 flex flex-wrap gap-2">
                {chartModes.map((mode, idx) => (
                  <span
                    key={mode}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      idx === 0
                        ? 'border-accent/40 bg-accent-soft text-accent'
                        : 'border-line bg-surface-2 text-text-soft'
                    }`}
                  >
                    {mode}
                  </span>
                ))}
              </div>

              <div>
                <h3 className="font-display text-lg font-bold text-text md:text-xl">
                  Shape dashboards &amp; print-ready reports
                </h3>
                <p className="mt-2 max-w-xl text-xs leading-6 text-text-soft sm:text-sm">
                  Switch chart styles, edit views with the Chart Assistant, print clean PDF reports, or publish read-only aggregate snapshots.
                </p>
              </div>
            </article>
          </MotionReveal>
        </div>
      </div>
    </section>
  )
}
