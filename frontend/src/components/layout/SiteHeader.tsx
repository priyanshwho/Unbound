import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { BrandMark } from '../ui/BrandMark'
import { Icon } from '../ui/Icon'
import { ThemeToggle } from '../ui/ThemeToggle'

const links = [
  ['Demo', '#demo'],
  ['Features', '#features'],
  ['Workflow', '#how-it-works'],
  ['Privacy', '#about'],
  ['FAQ', '#faq'],
]

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const navigation = useRef<HTMLElement>(null)

  useEffect(() => {
    if (menuOpen) navigation.current?.querySelector('a')?.focus()
  }, [menuOpen])

  return (
    <header
      className="glass-bar sticky top-0 z-50 border-b border-line"
      onKeyDown={event => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false)
          menuButton.current?.focus()
        }
      }}
    >
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 md:h-[76px] md:px-10 xl:px-[5.4vw]">
        <a
          className="inline-flex shrink-0 items-center gap-2.5 font-display text-xl font-extrabold tracking-[-.06em]"
          href="#home"
          aria-label="Unbound home"
        >
          <BrandMark />
          <span>
            unbound<span className="text-accent">.</span>
          </span>
        </a>

        <nav
          ref={navigation}
          className={`${menuOpen ? 'landing-mobile-menu flex' : 'hidden'} absolute left-3 right-3 top-[67px] flex-col rounded-2xl border border-line-strong bg-surface-1/95 p-2 shadow-2xl shadow-shadow backdrop-blur-xl md:static md:flex md:flex-row md:items-center md:gap-0.5 md:rounded-full md:border md:border-line md:bg-surface-1/80 md:p-1 md:shadow-none md:backdrop-blur-none`}
          aria-label="Main navigation"
          id="landing-navigation"
        >
          {links.map(([label, href]) => (
            <a
              key={href}
              href={href}
              onClick={() => setMenuOpen(false)}
              className="flex min-h-11 items-center rounded-xl px-3.5 text-sm font-semibold text-text-soft transition hover:bg-accent-soft hover:text-accent md:min-h-8 md:rounded-full md:px-3.5 md:text-xs"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <Link
            aria-label="Open Analytics workspace"
            to="/analytics"
            className="landing-action landing-press inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-3.5 text-[11px] font-bold text-white shadow-sm ring-1 ring-inset ring-white/20 transition sm:px-4 sm:text-xs"
          >
            <span><span className="hidden sm:inline">Open </span>Analytics</span>
            <Icon name="arrow" size={14} />
          </Link>
          <button
            ref={menuButton}
            type="button"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="landing-navigation"
            onClick={() => setMenuOpen(value => !value)}
            className="landing-press grid size-10 shrink-0 place-items-center rounded-xl border border-line-strong bg-surface-1 text-text-soft transition hover:border-accent/50 hover:text-accent md:hidden"
          >
            <span className="landing-menu-icons grid place-items-center" aria-hidden="true">
              <Icon name="menu" size={18} />
              <Icon name="chevron" size={18} />
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}
