import { useTheme } from '../../app/providers/useTheme'
import { Icon } from './Icon'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  const nextLabel = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      type="button"
      aria-label={`Switch to ${nextLabel} theme`}
      title={`Switch to ${nextLabel} theme`}
      onClick={toggleTheme}
      className={`grid size-10 place-items-center rounded-xl border border-line-strong bg-surface-1 text-text-soft transition hover:border-accent/60 hover:bg-accent-soft hover:text-accent ${className}`}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
      <span className="sr-only">{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
    </button>
  )
}
