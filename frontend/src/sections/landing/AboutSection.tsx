import { Badge } from '../../components/ui/Badge'
import { Icon, type IconName } from '../../components/ui/Icon'
import { MotionReveal } from '../../components/ui/MotionReveal'

const principles: { letter: string; title: string; copy: string; icon: IconName }[] = [
  {
    letter: 'A',
    title: 'Local execution',
    copy: 'DuckDB runs all calculations locally while Ollama interprets questions on the same machine.',
    icon: 'lock',
  },
  {
    letter: 'B',
    title: 'Transparent SQL',
    copy: 'Every answer reveals the exact SQL query, aggregation, and sample rows behind the total.',
    icon: 'chart',
  },
  {
    letter: 'C',
    title: 'Reviewed snapshots',
    copy: 'With optional persistence configured, publish read-only aggregate views without uploading CSV rows.',
    icon: 'check',
  },
]

export function AboutSection() {
  return (
    <section
      id="about"
      aria-labelledby="privacy-title"
      className="landing-band border-y border-line px-5 py-16 md:px-10 md:py-24 xl:px-[8vw]"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[.95fr_1.05fr] md:gap-14 xl:gap-20">
        <MotionReveal>
          <figure className="group relative min-h-[360px] overflow-hidden rounded-3xl border border-line-strong bg-surface-2 shadow-[0_24px_70px_-24px_var(--shadow)] md:min-h-[480px]">
            <img
              className="landing-editorial-img absolute inset-0 h-full w-full object-cover object-[58%_center]"
              src="/images/blue-architecture.png"
              alt="Sunlight crossing a quiet blue glass and concrete architectural interior"
              width="1536"
              height="1024"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/80" />
            <figcaption className="absolute inset-x-4 top-4 flex justify-between gap-2 font-mono text-[9px] tracking-[.12em] text-white/90">
              <span className="rounded-full border border-white/20 bg-black/40 px-3 py-1 backdrop-blur-md">
                DESIGNED FOR FOCUS
              </span>
              <span className="rounded-full border border-white/20 bg-black/40 px-3 py-1 text-lime backdrop-blur-md">
                LOCAL BY DEFAULT
              </span>
            </figcaption>
            <div className="absolute inset-x-4 bottom-4 flex items-center justify-between rounded-2xl border border-white/15 bg-black/55 px-4 py-3 text-white backdrop-blur-xl">
              <div className="flex items-center gap-3 font-display text-sm font-bold">
                <span className="flex h-5 items-end gap-[3px]">
                  <i className="h-2.5 w-1 rounded-t-sm bg-accent/70" />
                  <i className="h-4 w-1 rounded-t-sm bg-accent/90" />
                  <i className="h-5 w-1 rounded-t-sm bg-accent" />
                </span>
                Clarity, without the noise.
              </div>
              <span className="hidden font-mono text-[9px] text-lime sm:inline">DUCKDB + OLLAMA</span>
            </div>
          </figure>
        </MotionReveal>

        <MotionReveal delay={80}>
          <div>
            <Badge tone="accent">03 / PRIVACY &amp; CONTROL</Badge>
            <h2 id="privacy-title" className="landing-heading mt-4 text-text">
              Your CSV stays on your device.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-text-soft">
              Unbound separates raw data storage from presentation. Files stay on your computer, and any shared dashboard publishes only reviewed aggregate results.
            </p>

            <div className="mt-7 space-y-3">
              {principles.map(item => (
                <div
                  key={item.letter}
                  className="grid grid-cols-[28px_1fr] items-start gap-3 rounded-2xl border border-line bg-surface-1/90 p-4 transition hover:border-line-strong hover:bg-surface-1"
                >
                  <span className="pt-0.5 font-mono text-[10px] font-semibold text-accent">{item.letter}</span>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-bold text-text">{item.title}</h3>
                      <p className="mt-1 text-xs leading-5 text-text-soft sm:text-[13px]">{item.copy}</p>
                    </div>
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                      <Icon name={item.icon} size={15} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </MotionReveal>
      </div>
    </section>
  )
}
