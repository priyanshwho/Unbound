import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

type ButtonStyle = 'primary' | 'secondary' | 'quiet' | 'danger'

const styles: Record<ButtonStyle, string> = {
  primary: 'bg-accent text-white shadow-sm ring-1 ring-inset ring-white/20 hover:bg-accent-strong',
  secondary: 'border border-line-strong bg-surface-1/90 text-text shadow-sm hover:border-accent/60 hover:bg-accent-soft',
  quiet: 'text-text-soft hover:bg-accent-soft hover:text-accent',
  danger: 'bg-amber-500 text-slate-950 shadow-sm hover:bg-amber-400',
}

const base = 'relative inline-flex min-h-11 items-center justify-center gap-2.5 overflow-hidden rounded-xl px-4 text-[13px] font-bold transition duration-200 hover:-translate-y-0.5 active:translate-y-0 disabled:pointer-events-none disabled:opacity-50'

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonStyle; className?: string; children: ReactNode }) {
  return (
    <button className={`${base} ${styles[variant]} ${className}`} {...props}>
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  )
}

export function ButtonLink({
  variant = 'primary',
  className = '',
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonStyle; className?: string; children: ReactNode }) {
  return (
    <a className={`${base} ${styles[variant]} ${className}`} {...props}>
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </a>
  )
}
