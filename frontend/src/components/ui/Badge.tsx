import type { ReactNode } from 'react'

type BadgeTone = 'neutral' | 'accent' | 'lime' | 'warning'

const tones: Record<BadgeTone, string> = {
  neutral: 'border-line-strong bg-surface-1/90 text-text-soft',
  accent: 'border-accent/30 bg-accent-soft text-accent',
  lime: 'border-lime/35 bg-lime-soft text-lime',
  warning: 'border-amber-400/35 bg-warning-soft text-warning',
}

export function Badge({
  tone = 'neutral',
  dotTone,
  className = '',
  children,
}: {
  tone?: BadgeTone
  dotTone?: 'lime' | 'accent' | 'warning'
  className?: string
  children: ReactNode
}) {
  const dotClass = dotTone === 'accent' ? 'bg-accent' : dotTone === 'warning' ? 'bg-warning' : 'bg-lime'
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px] tracking-[.08em] ${tones[tone]} ${className}`}>
      {dotTone && <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${dotClass}`} />}
      {children}
    </span>
  )
}
