import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Icon, type IconName } from '../../components/ui/Icon'
import { MotionReveal } from '../../components/ui/MotionReveal'

const steps: {
  number: string
  tag: string
  icon: IconName
  title: string
  detail: string
  summary: string
}[] = [
  {
    number: '01',
    tag: 'INGESTION & SCHEMA',
    icon: 'upload',
    title: 'Upload a CSV',
    detail: 'Open Analytics, drop a CSV up to 50 MB, and inspect inferred column types, missing values, and quality alerts before querying.',
    summary: 'DuckDB profiles rows, distinct counts, and date formats locally.',
  },
  {
    number: '02',
    tag: 'NATURAL LANGUAGE SQL',
    icon: 'chat',
    title: 'Ask a question',
    detail: 'Try “Which product sold the most?” Then open the answer’s calculation details to inspect the generated SQL and returned rows.',
    summary: 'Ollama translates intent into read-only SQL with full follow-up context.',
  },
  {
    number: '03',
    tag: 'DASHBOARDS & REPORTS',
    icon: 'chart',
    title: 'Build a dashboard',
    detail: 'Generate KPI cards and charts from your CSV, refine visuals in the editor or Chart Assistant, and print to PDF or share snapshots.',
    summary: 'Switch between bars, lines, donuts, and tables with one click.',
  },
]

export function HowItWorksSection() {
  const [activeIndex, setActiveIndex] = useState(0)
  const activeStep = steps[activeIndex]

  return (
    <section id="how-it-works" aria-labelledby="workflow-title" className="px-5 py-16 md:px-10 md:py-24 xl:px-[8vw]">
      <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_.95fr] lg:gap-14">
        <MotionReveal>
          <div>
            <Badge tone="accent">02 / HOW IT WORKS</Badge>
            <h2 id="workflow-title" className="landing-heading mt-4 text-text">
              Three calm steps from file to report.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-text-soft">
              Every question stays tied to verified rows in your CSV—no black-box guesses or messy spreadsheets.
            </p>

            <ol className="mt-7 space-y-3">
              {steps.map((step, index) => {
                const active = activeIndex === index
                return (
                  <li key={step.title}>
                    <button
                      type="button"
                      onClick={() => setActiveIndex(index)}
                      onMouseEnter={() => setActiveIndex(index)}
                      aria-pressed={active}
                      className={`grid w-full grid-cols-[36px_minmax(0,1fr)_24px] items-start gap-3.5 rounded-2xl border p-4 text-left transition duration-200 md:p-5 ${
                        active
                          ? 'border-accent/50 bg-surface-1 shadow-[0_14px_34px_-20px_var(--shadow)]'
                          : 'border-line bg-surface-1/50 hover:border-line-strong hover:bg-surface-1'
                      }`}
                    >
                      <span
                        className={`grid size-9 place-items-center rounded-xl border transition ${
                          active
                            ? 'border-accent/40 bg-accent-soft text-accent'
                            : 'border-line-strong bg-surface-2 text-text-soft'
                        }`}
                      >
                        <Icon name={step.icon} size={17} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`font-mono text-[10px] ${active ? 'text-accent' : 'text-muted'}`}>
                            {step.number}
                          </span>
                          <h3 className="font-display text-sm font-bold text-text md:text-base">{step.title}</h3>
                        </div>
                        <p className="mt-1.5 text-xs leading-6 text-text-soft sm:text-[13px]">{step.detail}</p>
                      </div>
                      <span
                        className={`mt-1 grid size-6 place-items-center rounded-full transition ${
                          active ? 'bg-lime-soft text-lime' : 'bg-surface-2 text-muted'
                        }`}
                      >
                        <Icon name="check" size={13} />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>

            <div className="mt-6">
              <Link
                to="/analytics"
                className="landing-press inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface-1 px-4 text-xs font-bold text-text transition hover:border-accent/60 hover:text-accent"
              >
                Try it with a CSV <Icon name="arrow" size={14} />
              </Link>
            </div>
          </div>
        </MotionReveal>

        <MotionReveal delay={90}>
          <figure className="group relative min-h-[380px] overflow-hidden rounded-3xl border border-line-strong bg-surface-2 shadow-[0_24px_70px_-24px_var(--shadow)] md:min-h-[510px]">
            <img
              src="/images/editorial-workspace.jpg"
              alt="Minimalist sunlit architectural studio desk with a dark laptop and cobalt window light"
              width="1280"
              height="960"
              loading="lazy"
              className="landing-editorial-img absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/80" />
            <figcaption className="absolute inset-x-4 top-4 flex justify-between gap-2 font-mono text-[9px] tracking-[.12em] text-white/90">
              <span className="rounded-full border border-white/20 bg-black/45 px-3 py-1 backdrop-blur-md">
                {activeStep.tag}
              </span>
              <span className="rounded-full border border-white/20 bg-black/45 px-3 py-1 text-lime backdrop-blur-md">
                STEP {activeStep.number}
              </span>
            </figcaption>
            <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/15 bg-black/60 p-4 text-white backdrop-blur-xl">
              <div className="flex items-center gap-2 font-mono text-[10px] text-lime">
                <Icon name={activeStep.icon} size={13} />
                <span>{activeStep.title.toUpperCase()}</span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-white/90 sm:text-sm">{activeStep.summary}</p>
            </div>
          </figure>
        </MotionReveal>
      </div>
    </section>
  )
}
