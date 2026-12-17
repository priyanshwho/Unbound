import { Badge } from '../../components/ui/Badge'
import { Icon } from '../../components/ui/Icon'
import { MotionReveal } from '../../components/ui/MotionReveal'

export function ContactSection() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="landing-band border-t border-line px-5 py-14 md:px-10 md:py-20 xl:px-[8vw]">
      <MotionReveal>
        <div className="mx-auto grid max-w-6xl items-center gap-8 md:grid-cols-[.85fr_1.15fr] md:gap-14">
          <div>
            <Badge tone="accent">05 / OPEN SOURCE</Badge>
            <h2 id="contact-title" className="landing-heading mt-4 text-text">
              Feedback and bug reports
            </h2>
            <p className="mt-3 max-w-md text-sm leading-7 text-text-soft">
              Built in the open. Share feature ideas, report rough edges, or inspect the source repository on GitHub.
            </p>
          </div>

          <div className="landing-bento-card flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-7">
            <div className="flex items-start gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-accent/25 bg-accent-soft text-accent">
                <Icon name="chat" size={19} />
              </span>
              <div>
                <p className="font-mono text-[10px] tracking-wider text-muted">GITHUB REPOSITORY</p>
                <p className="mt-1 font-display text-base font-bold text-text">priyanshwho/Unbound</p>
                <p className="mt-1 text-xs text-text-soft">Issues, roadmap, and local setup docs.</p>
              </div>
            </div>
            <a
              href="https://github.com/priyanshwho/Unbound"
              target="_blank"
              rel="noreferrer"
              className="landing-press inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface-2 px-4 text-xs font-bold text-text transition hover:border-accent/60 hover:text-accent"
            >
              Visit GitHub <Icon name="arrow" size={14} />
            </a>
          </div>
        </div>
      </MotionReveal>
    </section>
  )
}
