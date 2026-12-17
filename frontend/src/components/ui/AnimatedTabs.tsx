import type { ReactNode } from 'react'

export type TabOption<T extends string> = {
  value: T
  label: string
  icon?: ReactNode
}

export function AnimatedTabs<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  ariaLabel,
  className = '',
}: {
  options: TabOption<T>[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
  ariaLabel?: string
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex flex-wrap items-center gap-1 rounded-xl border border-line-strong bg-surface-2 p-1 ${className}`}
    >
      {options.map(option => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition duration-200 disabled:pointer-events-none disabled:opacity-50 ${
              active
                ? 'bg-surface-1 text-text shadow-sm ring-1 ring-line-strong'
                : 'text-text-soft hover:text-text'
            }`}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
