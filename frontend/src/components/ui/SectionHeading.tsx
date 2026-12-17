import type { ReactNode } from 'react'
import { Badge } from './Badge'

export function SectionHeading({
  eyebrow,
  title,
  supportingText,
  className = '',
}: {
  eyebrow: string
  title: ReactNode
  supportingText?: string
  className?: string
}) {
  return (
    <div className={className}>
      <Badge tone="accent">{eyebrow}</Badge>
      <div className="mt-5 flex flex-col justify-between gap-4 md:flex-row md:items-end md:gap-12">
        <h2 className="font-display text-[clamp(36px,4.8vw,64px)] font-extrabold leading-[1.05] tracking-[-.05em] text-text">
          {title}
        </h2>
        {supportingText && (
          <p className="mb-1 max-w-sm text-sm leading-7 text-text-soft">
            {supportingText}
          </p>
        )}
      </div>
    </div>
  )
}
