import { Link } from 'react-router-dom'
import { BrandMark } from '../../components/ui/BrandMark'
import { Icon } from '../../components/ui/Icon'

const footerColumns = [
  {
    title: 'Explore',
    links: [
      ['Interactive demo', '#demo'],
      ['Capabilities', '#features'],
      ['How it works', '#how-it-works'],
    ],
  },
  {
    title: 'Workspace',
    links: [
      ['Privacy & local mode', '#about'],
      ['FAQ', '#faq'],
      ['Feedback', '#contact'],
    ],
  },
]

export function FooterSection() {
  return (
    <footer id="footer" className="border-t border-line bg-background-deep px-5 pb-8 pt-14 md:px-10 md:pt-20 xl:px-[8vw]">
      <div className="mx-auto max-w-6xl">
        <div className="group relative overflow-hidden rounded-3xl border border-line-strong bg-surface-1 shadow-[0_24px_80px_-28px_var(--shadow)]">
          <img
            src="/images/editorial-blueprint.jpg"
            alt="Calm brutalist concrete and cobalt-blue glass atrium"
            width="1280"
            height="720"
            loading="lazy"
            className="landing-editorial-img absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/70 to-black/45" />

          <div className="relative z-10 flex flex-col items-start justify-between gap-6 p-8 text-white sm:p-10 md:flex-row md:items-end md:p-14">
            <div className="max-w-xl">
              <p className="font-mono text-[10px] tracking-[.14em] text-lime">LOCAL DATA · CLEAR ANSWERS</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold leading-[1.06] tracking-[-.04em] sm:text-4xl md:text-5xl">
                Ready to meet your data clearly?
              </h2>
              <p className="mt-3 max-w-md text-xs leading-6 text-white/80 sm:text-sm">
                Upload a CSV, ask a question in plain language, and verify every calculation before you share.
              </p>
            </div>
            <Link
              to="/analytics"
              className="landing-action landing-press inline-flex min-h-12 shrink-0 items-center gap-2.5 rounded-xl px-6 text-sm font-bold text-white shadow-lg ring-1 ring-inset ring-white/25 transition"
            >
              Open Analytics
              <Icon name="arrow" size={16} />
            </Link>
          </div>
        </div>

        <div className="mt-12 grid gap-8 border-t border-line pt-10 md:grid-cols-[1.6fr_.7fr_.7fr]">
          <div>
            <a className="inline-flex items-center gap-2 font-display text-lg font-extrabold tracking-[-.05em] text-text" href="#home">
              <BrandMark /> unbound<span className="text-accent">.</span>
            </a>
            <p className="mt-3 max-w-xs text-xs leading-6 text-text-soft">
              A local-first CSV analytics workspace powered by DuckDB and Ollama.
            </p>
          </div>

          {footerColumns.map(column => (
            <div key={column.title} className="flex flex-col items-start gap-2.5">
              <b className="font-display text-xs text-text">{column.title}</b>
              {column.links.map(([label, href]) => (
                <a key={label} href={href} className="text-xs text-text-soft transition hover:text-accent">
                  {label}
                </a>
              ))}
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-[11px] text-muted">
          <span>© 2026 Unbound. Built for calm, verifiable analysis.</span>
          <a className="inline-flex min-h-10 items-center font-medium text-text-soft transition hover:text-accent" href="#home">
            Back to top ↑
          </a>
        </div>
      </div>
    </footer>
  )
}
