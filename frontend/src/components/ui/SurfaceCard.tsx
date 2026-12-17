import type { ReactNode } from 'react'

export function SurfaceCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <article className={`surface-card relative isolate overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-line-strong ${className}`}>
      {children}
    </article>
  )
}
