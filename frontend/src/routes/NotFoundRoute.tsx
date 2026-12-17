import { Link } from 'react-router-dom'
import { Icon } from '../components/ui/Icon'

export function NotFoundRoute() {
  return (
    <main className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-5 text-center text-text">
      <div className="dot-matrix pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,black,transparent_85%)]" />
      <section className="relative w-full max-w-md overflow-hidden rounded-3xl border border-line-strong bg-surface-1 p-8 shadow-2xl shadow-shadow">
        <p className="font-mono text-xs tracking-widest text-accent">404 · ROUTE NOT FOUND</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight">Page not found</h1>
        <p className="mt-2 text-sm leading-6 text-text-soft">
          The page you looked for is not here. Head back to the landing page or jump straight into Analytics.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface-2 px-4 text-xs font-bold text-text transition hover:border-accent/60 hover:text-accent"
            to="/"
          >
            Return home
          </Link>
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 text-xs font-bold text-white shadow-lg shadow-accent/20 transition hover:bg-accent-strong"
            to="/analytics"
          >
            Open Analytics <Icon name="arrow" size={14} />
          </Link>
        </div>
      </section>
    </main>
  )
}
