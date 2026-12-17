import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Copy, Database, FileText, LayoutDashboard, Menu, MessageSquareText, PanelLeft, PanelRight, Plus, Send, Sparkles, Trash2, X } from 'lucide-react'
import { QueryResultTable } from './QueryResultTable'
import { Badge } from '../../../components/ui/Badge'
import { BrandMark } from '../../../components/ui/BrandMark'
import { ThemeToggle } from '../../../components/ui/ThemeToggle'
import type { AnalysisContextTurn, AnalysisResponse, GeneratedDashboard } from '../../analysis-chat/types'
import { getSavedChats, rememberChats, rememberLastChat, type ChatSummary, type ChatTurn } from '../chat-storage'
import { listDashboards, removeDashboard, saveDashboard } from '../dashboard-types'

const DashboardChart = lazy(() => import('./DashboardChart').then(module => ({ default: module.DashboardChart })))

type UnansweredQuestion = { prompt: string; datasetId: string; status: 'pending' } |
  { prompt: string; datasetId: string; status: 'failed'; error: string }

const questionBubble = 'ml-auto max-w-[92%] whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl rounded-br-sm border border-accent/25 bg-accent-soft px-4 py-2.5 text-xs leading-relaxed text-text sm:text-sm'

type DatasetLink = { id: string; name: string; rows: number; columns: { name: string; type?: string }[] }

function datasetTitle(filename: string) {
  const name = filename.replace(/\.csv$/i, '').replace(/[_-]+/g, ' ').trim()
  return name.replace(/\b[a-z]/g, letter => letter.toUpperCase()) || filename
}

type WorkspaceLayoutProps = {
  chatId: string
  apiOnline: boolean
  ollamaOnline: boolean
  persistenceAvailable: boolean
  datasets: DatasetLink[]
  selectedDatasetId: string
  onRemoveDataset: (datasetId: string) => Promise<void>
  onAskQuestion: (question: string, datasetId: string, context: AnalysisContextTurn[]) => Promise<AnalysisResponse>
  onGenerateDashboard: (datasetId: string) => Promise<GeneratedDashboard>
  children: ReactNode
}

type DashboardLink = { id: string; title: string }
type DeleteTarget = { kind: 'chat' | 'dataset' | 'dashboard'; id: string; title: string } | null

export function WorkspaceLayout({
  chatId,
  apiOnline,
  ollamaOnline,
  persistenceAvailable,
  datasets,
  selectedDatasetId,
  onRemoveDataset,
  onAskQuestion,
  onGenerateDashboard,
  children,
}: WorkspaceLayoutProps) {
  const navigate = useNavigate()
  const [leftOpen, setLeftOpen] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [navigationCollapsed, setNavigationCollapsed] = useState(false)
  const [chatCollapsed, setChatCollapsed] = useState(false)
  const [resultsCollapsed, setResultsCollapsed] = useState(false)
  const [dataManagerOpen, setDataManagerOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null)
  const [deleting, setDeleting] = useState(false)
  const [chats, setChats] = useState<ChatSummary[]>(getSavedChats)
  const [dashboards, setDashboards] = useState<DashboardLink[]>(() => listDashboards().map(({ id, title }) => ({ id, title })))
  const activeChatId = chatId
  const activeChat = chats.find(chat => chat.id === chatId)
  const turns = activeChat?.turns ?? (activeChat?.lastQuestion && activeChat.lastResult ? [{ question: activeChat.lastQuestion, result: activeChat.lastResult }] : [])
  const hasSavedTurns = turns.length > 0
  const [question, setQuestion] = useState('')
  const [askError, setAskError] = useState('')
  const [unansweredQuestions, setUnansweredQuestions] = useState<Partial<Record<string, UnansweredQuestion>>>({})
  const unansweredQuestion = unansweredQuestions[chatId]
  const asking = unansweredQuestion?.status === 'pending'
  const desktopChatScroll = useRef<HTMLDivElement>(null)
  const mobileChatScroll = useRef<HTMLDivElement>(null)
  const [buildingDashboard, setBuildingDashboard] = useState(false)
  const [feedScrollNode, setFeedScrollNode] = useState<HTMLDivElement | null>(null)
  const [copiedSqlIndex, setCopiedSqlIndex] = useState<number | null>(null)

  useEffect(() => {
    if (!persistenceAvailable) return
    let active = true
    void fetch('/api/v1/conversations').then(response => response.ok ? response.json() : []).then((remote: unknown) => {
      if (!active) return
      if (!Array.isArray(remote)) return
      setChats(current => {
        const known = new Set(current.map(chat => chat.id))
        const restored = remote.filter((item): item is { id: string; title: string } => typeof item?.id === 'string' && typeof item?.title === 'string' && !known.has(item.id)).map(item => ({ id: item.id, title: item.title }))
        const next = [...restored, ...current]
        return rememberChats(next)
      })
    }).catch(() => { /* Keep local chat history available when Neon is offline. */ })
    return () => { active = false }
  }, [persistenceAvailable])

  useEffect(() => {
    if (!persistenceAvailable) return
    let active = true
    void fetch('/api/v1/dashboards').then(response => response.ok ? response.json() : []).then((remote: unknown) => {
      if (!active || !Array.isArray(remote)) return
      setDashboards(current => {
        const merged = new Map(current.map(dashboard => [dashboard.id, dashboard]))
        for (const item of remote) {
          if (typeof item?.id === 'string' && typeof item?.title === 'string') merged.set(item.id, { id: item.id, title: item.title })
        }
        return [...merged.values()]
      })
    }).catch(() => { /* Keep browser-saved dashboards available. */ })
    return () => { active = false }
  }, [persistenceAvailable])

  useEffect(() => {
    if (turns.length) feedScrollNode?.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [turns.length, feedScrollNode])

  useEffect(() => {
    for (const node of [desktopChatScroll.current, mobileChatScroll.current]) {
      if (node) node.scrollTop = node.scrollHeight
    }
  }, [chatId, turns.length, unansweredQuestion, assistantOpen, chatCollapsed])

  async function createDashboard(openReport = false) {
    if (!selectedDatasetId || buildingDashboard) return
    setBuildingDashboard(true)
    setAskError('')
    try {
      const generated = await onGenerateDashboard(selectedDatasetId)
      const source = generated.charts[0] ?? generated.kpis[0]
      if (!source) throw new Error('This file does not have enough usable data to build a dashboard yet.')
      const dashboardId = crypto.randomUUID()
      const charts = generated.charts.map(result => ({ id: crypto.randomUUID(), title: result.plan.title, source: result, chartType: result.plan.chart_type }))
      saveDashboard({ version: 1, id: dashboardId, revision: 0, title: generated.title, createdAt: new Date().toISOString(), source, chartType: charts[0]?.chartType ?? source.plan.chart_type, charts, kpis: generated.kpis })
      navigate(openReport ? `/analytics/reports/${dashboardId}` : `/analytics/dashboards/${dashboardId}`)
    } catch (reason) {
      setAskError(reason instanceof Error ? reason.message : 'Could not build a dashboard from this file.')
    } finally {
      setBuildingDashboard(false)
    }
  }

  function openDataManager() {
    setLeftOpen(false)
    if (datasets.length === 0 && !turns.length) {
      setResultsCollapsed(false)
      document.getElementById('datasets')?.scrollIntoView({ block: 'start' })
      return
    }
    setDataManagerOpen(true)
  }

  function openChat(id: string) {
    setLeftOpen(false)
    navigate(`/analytics/chats/${id}`)
  }

  function createChat() {
    const chat = { id: crypto.randomUUID(), title: 'New chat' }
    setChats(current => rememberChats([chat, ...current]))
    openChat(chat.id)
  }

  useEffect(() => {
    rememberLastChat(chatId)
    // oxlint-disable-next-line react/set-state-in-effect
    setQuestion('')
    setAskError('')
    setDataManagerOpen(false)
  }, [chatId])

  useEffect(() => {
    if (!selectedDatasetId) return
    // oxlint-disable-next-line react/set-state-in-effect
    setChats(current => current.some(chat => chat.id === chatId)
      ? current
      : rememberChats([{ id: chatId, title: 'New chat' }, ...current]))
  }, [chatId, selectedDatasetId])

  async function confirmDelete() {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      if (deleteTarget.kind === 'chat') {
        const id = deleteTarget.id
        if (unansweredQuestions[id]?.status === 'pending') return
        setUnansweredQuestions(({ [id]: _removed, ...remaining }) => remaining)
        if (activeChatId === id) navigate(`/analytics/chats/${crypto.randomUUID()}`)
        setChats(current => rememberChats(current.filter(item => item.id !== id)))
        if (persistenceAvailable) {
          const response = await fetch(`/api/v1/conversations/${deleteTarget.id}`, { method: 'DELETE' })
          if (!response.ok) throw new Error('Conversation deletion failed')
        }
      } else if (deleteTarget.kind === 'dataset') {
        await onRemoveDataset(deleteTarget.id)
      } else {
        removeDashboard(deleteTarget.id)
        setDashboards(current => current.filter(item => item.id !== deleteTarget.id))
        if (persistenceAvailable) {
          const response = await fetch(`/api/v1/dashboards/${deleteTarget.id}`, { method: 'DELETE' })
          if (!response.ok) throw new Error('Dashboard deletion failed')
        }
        if (window.location.pathname.includes(deleteTarget.id)) navigate('/analytics')
      }
      setDeleteTarget(null)
    } catch {
      setAskError(`Could not delete ${deleteTarget.kind}. Please try again.`)
    } finally {
      setDeleting(false)
    }
  }

  async function runPrompt(rawPrompt: string) {
    const prompt = rawPrompt.trim()
    if (!selectedDatasetId || !apiOnline || !ollamaOnline || asking) return
    if (prompt.length < 3) {
      setAskError('Please enter a question with at least 3 characters.')
      return
    }
    setAskError('')
    setUnansweredQuestions(current => ({
      ...current,
      [chatId]: { prompt, datasetId: selectedDatasetId, status: 'pending' },
    }))
    setQuestion(current => current.trim() === prompt ? '' : current)
    try {
      const context = turns
        .filter(turn => turn.result.dataset_id === selectedDatasetId)
        .slice(-6)
        .map(turn => ({
          question: turn.question,
          plan: turn.result.plan,
          sql: turn.result.sql?.slice(0, 16000),
          answer: turn.result.answer.slice(0, 1000),
          focus_column: turn.result.focus_column,
          rows: turn.result.rows.slice(0, 4).map(row => Object.fromEntries(
            Object.entries(row).slice(0, 3).map(([key, value]) => [key.slice(0, 60), typeof value === 'string' ? value.slice(0, 80) : value]),
          )),
        }))
      const result = await onAskQuestion(prompt, selectedDatasetId, context)
      const id = chatId
      const title = prompt.length > 46 ? `${prompt.slice(0, 43)}…` : prompt
      const previous = chats.find(chat => chat.id === id)
      const previousTurns = previous?.turns ?? (previous?.lastQuestion && previous.lastResult ? [{ question: previous.lastQuestion, result: previous.lastResult }] : [])
      const nextTurns = [...previousTurns, { question: prompt, result }]
      const nextChat: ChatSummary = { id, title: previous && previous.title !== 'New chat' ? previous.title : title, lastQuestion: prompt, lastResult: result, turns: nextTurns }
      setChats(current => rememberChats([nextChat, ...current.filter(chat => chat.id !== id)]))
      setUnansweredQuestions(({ [id]: _completed, ...remaining }) => remaining)
      if (persistenceAvailable) {
        void (async () => {
          try {
            if (!previous?.lastResult) {
              const created = await fetch('/api/v1/conversations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, title: nextChat.title }) })
              if (!created.ok) return
            }
            for (const message of [
              { id: crypto.randomUUID(), role: 'user', content: prompt },
              { id: crypto.randomUUID(), role: 'assistant', content: result.answer, result },
            ]) {
              await fetch(`/api/v1/conversations/${id}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message) })
            }
          } catch { /* Keep the local copy when private persistence is unavailable. */ }
        })()
      }
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'The question could not be answered.'
      setUnansweredQuestions(current => ({
        ...current,
        [chatId]: { prompt, datasetId: selectedDatasetId, status: 'failed', error: message },
      }))
    }
  }

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void runPrompt(question)
  }

  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (question.trim().length >= 3 && selectedDatasetId && apiOnline && ollamaOnline && !asking) {
        void runPrompt(question)
      }
    }
  }

  useEffect(() => {
    if (!persistenceAvailable || hasSavedTurns) return
    const controller = new AbortController()
    async function restoreConversation() {
      const response = await fetch(`/api/v1/conversations/${chatId}`, { signal: controller.signal })
      if (!response.ok) return
      const detail: unknown = await response.json()
      if (typeof detail !== 'object' || detail === null || !('messages' in detail) || !Array.isArray(detail.messages)) return
      const history = detail.messages as Array<{ role?: string; content?: string; result?: unknown }>
      const restoredTurns: ChatTurn[] = []
      let pendingQuestion = ''
      for (const message of history) {
        if (message.role === 'user' && typeof message.content === 'string') pendingQuestion = message.content
        if (message.role === 'assistant' && pendingQuestion && typeof message.result === 'object' && message.result !== null && 'answer' in message.result) {
          restoredTurns.push({ question: pendingQuestion, result: message.result as AnalysisResponse })
          pendingQuestion = ''
        }
      }
      const latest = restoredTurns.at(-1)
      if (latest && !controller.signal.aborted) {
        setChats(current => rememberChats(current.map(chat => chat.id === chatId && !chat.lastResult
          ? { ...chat, lastQuestion: latest.question, lastResult: latest.result, turns: restoredTurns }
          : chat)))
      }
    }
    void restoreConversation().catch(() => { /* Browser history remains available without Neon. */ })
    return () => controller.abort()
  }, [chatId, hasSavedTurns, persistenceAvailable, activeChat?.id])

  const selectedDataset = datasets.find(dataset => dataset.id === selectedDatasetId)
  const salesField = selectedDataset?.columns.find(column => /^(?:sales|revenue|amount|total|profit)(?:_inr|_usd)?$/i.test(column.name))
  const productField = selectedDataset?.columns.find(column => /^(?:product|category|region|store|city)(?:_name)?$/i.test(column.name))
  const dateField = selectedDataset?.columns.find(column => /date|time|month|year/i.test(column.name) || /date|time/i.test(column.type ?? ''))
  const questionPlaceholder = !selectedDataset
    ? 'Upload a CSV to ask a question'
    : salesField && productField
      ? `Try: Which ${productField.name.replace(/_/g, ' ')} had the highest total ${salesField.name.replace(/_/g, ' ')}?`
      : 'Try: How many rows are in this CSV?'

  const suggestedPrompts = selectedDataset
    ? [
        salesField && productField
          ? `Show total ${salesField.name.replace(/_/g, ' ')} by ${productField.name.replace(/_/g, ' ')}`
          : 'Summarize the top categories in this file',
        salesField && dateField
          ? `Show ${salesField.name.replace(/_/g, ' ')} over time by month`
          : 'How many rows and columns are in this dataset?',
        'What are the top 5 rows by value?',
      ]
    : []

  const sidebar = (
    <>
      <button
        type="button"
        onClick={createChat}
        className="group relative flex min-h-11 w-full items-center gap-2 overflow-hidden rounded-xl bg-accent px-3.5 text-left text-xs font-bold text-white shadow-sm ring-1 ring-inset ring-white/20 transition hover:bg-accent-strong"
      >
        <Plus size={16} />
        <span>New chat</span>
      </button>

      <div className="mt-6 flex items-center justify-between font-mono text-[10px] tracking-wider text-muted">
        <span>RECENT CHATS</span>
        <span className="rounded-full border border-line bg-surface-2 px-1.5 py-0.5 text-[9px] tabular-nums">{chats.length}</span>
      </div>
      <div className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-0.5">
        {chats.length ? chats.map(chat => {
          const active = chat.id === activeChatId
          return (
            <div
              key={chat.id}
              className={`group flex items-center gap-1 rounded-xl pr-1 transition ${
                active
                  ? 'border border-accent/25 bg-accent-soft'
                  : 'border border-transparent hover:bg-surface-2'
              }`}
            >
              <button
                type="button"
                onClick={() => openChat(chat.id)}
                className={`min-w-0 flex-1 truncate rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                  active ? 'font-semibold text-accent' : 'text-text-soft hover:text-text'
                }`}
              >
                {chat.title}
              </button>
              <button
                type="button"
                aria-label={`Delete chat ${chat.title}`}
                title="Delete chat"
                disabled={unansweredQuestions[chat.id]?.status === 'pending'}
                onClick={() => setDeleteTarget({ kind: 'chat', id: chat.id, title: chat.title })}
                className="grid size-7 shrink-0 place-items-center rounded-lg text-muted opacity-70 transition hover:bg-danger-soft hover:text-danger sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
              >
                <Trash2 size={13} />
              </button>
            </div>
          )
        }) : (
          <p className="px-1 py-2 text-xs leading-5 text-muted">Your conversations will appear here.</p>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between font-mono text-[10px] tracking-wider text-muted">
        <span>DATASET</span>
        <span className="rounded-full border border-line bg-surface-2 px-1.5 py-0.5 text-[9px] tabular-nums">{datasets.length}</span>
      </div>
      <div className="mt-2 space-y-1">
        {datasets.map(dataset => (
          <div
            key={dataset.id}
            className={`group flex items-center gap-1 rounded-xl pr-1 transition ${
              selectedDatasetId === dataset.id ? 'border border-accent/25 bg-accent-soft' : 'hover:bg-surface-2'
            }`}
          >
            <button
              type="button"
              onClick={openDataManager}
              aria-pressed={selectedDatasetId === dataset.id}
              className={`flex min-h-9 min-w-0 flex-1 items-center gap-2 truncate rounded-xl px-3 text-left text-xs font-medium ${
                selectedDatasetId === dataset.id ? 'text-accent' : 'text-text-soft'
              }`}
            >
              <Database size={13} className="shrink-0 text-accent" />
              <span className="truncate">{datasetTitle(dataset.name)}</span>
            </button>
            <button
              type="button"
              aria-label={`Delete CSV ${dataset.name}`}
              title="Delete CSV"
              onClick={() => setDeleteTarget({ kind: 'dataset', id: dataset.id, title: dataset.name })}
              className="grid size-7 shrink-0 place-items-center rounded-lg text-muted opacity-70 transition hover:bg-danger-soft hover:text-danger sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={openDataManager}
        className="mt-2 flex min-h-9 w-full items-center gap-2 rounded-xl border border-dashed border-line-strong px-3 text-left text-xs font-semibold text-accent transition hover:border-accent/60 hover:bg-accent-soft"
      >
        <Plus size={13} />
        <span>{datasets.length ? 'Manage chat CSV' : 'Add CSV to chat'}</span>
      </button>

      <div className="mt-6 flex items-center justify-between font-mono text-[10px] tracking-wider text-muted">
        <span>DASHBOARDS</span>
        <span className="rounded-full border border-line bg-surface-2 px-1.5 py-0.5 text-[9px] tabular-nums">{dashboards.length}</span>
      </div>
      <div className="mt-2 max-h-40 space-y-1 overflow-y-auto pr-0.5">
        {dashboards.length ? dashboards.map(dashboard => (
          <div key={dashboard.id} className="group flex items-center gap-1 rounded-xl pr-1 transition hover:bg-surface-2">
            <Link
              to={`/analytics/dashboards/${dashboard.id}`}
              onClick={() => setLeftOpen(false)}
              className="flex min-h-9 min-w-0 flex-1 items-center gap-2 truncate rounded-xl px-3 text-xs font-medium text-text-soft transition hover:text-text"
            >
              <LayoutDashboard size={13} className="shrink-0 text-accent" />
              <span className="truncate">{dashboard.title}</span>
            </Link>
            <button
              type="button"
              aria-label={`Delete dashboard ${dashboard.title}`}
              title="Delete dashboard"
              onClick={() => setDeleteTarget({ kind: 'dashboard', id: dashboard.id, title: dashboard.title })}
              className="grid size-7 shrink-0 place-items-center rounded-lg text-muted opacity-70 transition hover:bg-danger-soft hover:text-danger sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )) : (
          <p className="px-1 py-2 text-xs leading-5 text-muted">Create a dashboard from an analysis answer.</p>
        )}
      </div>

      <div className="mt-auto pt-4">
        <div className="rounded-xl border border-line bg-surface-2/70 p-3">
          <span className="inline-flex items-center gap-2 text-xs font-medium text-text">
            <i className={`size-2 rounded-full ${apiOnline ? 'bg-lime' : 'bg-warning'}`} />
            {apiOnline ? 'Local service connected' : 'Local service offline'}
          </span>
          <p className="mb-0 mt-1.5 text-[11px] leading-5 text-muted">
            CSV files stay on this device. Remove a dataset to delete its local copy.
          </p>
        </div>
      </div>
    </>
  )

  const renderAssistant = (scrollRef: Ref<HTMLDivElement>) => (
    <>
      <div ref={scrollRef} role="log" aria-label="Chat messages" className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1">
        {turns.length === 0 && !unansweredQuestion && (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface-2/50 p-4 text-xs leading-6 text-text-soft">
            <p className="font-mono text-[10px] tracking-wider text-accent">AI ANALYST READY</p>
            <p className="mt-1.5 text-text-soft">
              {selectedDataset
                ? 'Ask any question about your CSV in plain language. DuckDB runs the query locally and Ollama summarizes the result.'
                : 'Upload a CSV file on the left to begin asking questions.'}
            </p>
          </div>
        )}

        {turns.map((turn, index) => (
          <div key={`${turn.result.dataset_id}-${index}`} className="space-y-2.5">
            <p className={questionBubble}>
              {turn.question}
            </p>
            <article className="rounded-2xl rounded-tl-sm border border-line bg-surface-2/70 p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[9px] tracking-wider text-accent">
                <Sparkles size={11} />
                <span>VERIFIED ANSWER</span>
              </div>
              <p className="mb-0 whitespace-pre-wrap text-xs leading-relaxed text-text-soft sm:text-sm">
                {turn.result.answer}
              </p>
              {turn.result.quality_issues?.length > 0 && (
                <ul className="mb-0 mt-2.5 space-y-1 rounded-lg border border-warning/25 bg-warning-soft p-2.5">
                  {turn.result.quality_issues.slice(0, 3).map((issue, issueIndex) => (
                    <li key={`${issue.kind}-${issue.column}-${issueIndex}`} className="flex gap-1.5 text-[11px] leading-4 text-warning">
                      <span aria-hidden="true">⚠</span>
                      <span>{issue.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </div>
        ))}

        {unansweredQuestion && (
          <div className="space-y-2.5">
            <p className={questionBubble}>{unansweredQuestion.prompt}</p>
            {unansweredQuestion.status === 'pending' ? (
              <p className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface-2 px-3.5 py-2.5 text-xs text-text-soft" role="status">
                <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />
                Preparing your answer…
              </p>
            ) : (
              <div className="rounded-xl border border-warning/35 bg-warning-soft p-3 text-xs leading-relaxed text-text">
                <p role="alert">{unansweredQuestion.error}</p>
                {selectedDatasetId === unansweredQuestion.datasetId && (
                  <button
                    type="button"
                    disabled={!apiOnline || !ollamaOnline}
                    onClick={() => void runPrompt(unansweredQuestion.prompt)}
                    className="mt-2 rounded-md font-bold text-accent underline focus-visible:outline-2 disabled:opacity-50"
                  >
                    Retry question
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {askError && (
          <p className="rounded-xl border border-warning/35 bg-warning-soft p-3 text-xs leading-relaxed text-text" role="alert">
            {askError}
          </p>
        )}
      </div>

      <form
        onSubmit={submitQuestion}
        className="relative mt-4 flex shrink-0 flex-col gap-2 overflow-hidden rounded-2xl border border-line-strong bg-surface-2/80 p-2.5 shadow-sm transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20"
      >
        <div className="flex items-end gap-2">
          <textarea
            aria-label="Ask a question about this data"
            value={question}
            onChange={event => {
              setQuestion(event.target.value)
              setAskError('')
            }}
            onKeyDown={handleTextareaKeyDown}
            rows={2}
            maxLength={1000}
            minLength={3}
            placeholder={questionPlaceholder}
            disabled={!selectedDatasetId || !apiOnline || !ollamaOnline || asking}
            className="min-w-0 flex-1 resize-none bg-transparent px-1.5 py-1 text-sm leading-5 text-text outline-none placeholder:text-muted disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            aria-label="Send question"
            title="Send question"
            disabled={!selectedDatasetId || !apiOnline || !ollamaOnline || question.trim().length < 3 || asking}
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-white shadow-md shadow-accent/25 transition hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center justify-between px-1.5 font-mono text-[9px] text-muted">
          <span>Enter to send · Shift+Enter newline</span>
          <span>{ollamaOnline ? 'Ollama ready' : 'Ollama offline'}</span>
        </div>
      </form>
    </>
  )

  const analysisCanvas = datasets.length === 0 && !turns.length ? children : (
    <main className="min-w-0 px-4 py-7 sm:px-7 xl:px-9 2xl:px-12">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="neutral">ACTIVE DATASET</Badge>
            <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight md:text-3xl">
              {selectedDataset ? datasetTitle(selectedDataset.name) : 'Analysis'}
            </h1>
            {selectedDataset && (
              <p className="mt-1.5 font-mono text-xs tabular-nums text-muted">
                {selectedDataset.rows.toLocaleString()} rows · {selectedDataset.columns.length.toLocaleString()} columns
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={openDataManager}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface-1 px-3.5 text-xs font-semibold text-text-soft transition hover:border-accent/60 hover:text-accent"
          >
            <Database size={14} /> Manage files
          </button>
        </div>

        {!turns.length && !asking && (
          <section className="relative grid min-h-[44svh] place-items-center overflow-hidden rounded-2xl border border-dashed border-line-strong bg-surface-1/80 p-6 text-center md:p-10">
            <div className="dot-matrix pointer-events-none absolute inset-0 opacity-45 [mask-image:radial-gradient(ellipse_65%_65%_at_50%_50%,black,transparent_90%)]" />
            <div className="relative z-10 max-w-lg">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl border border-accent/30 bg-accent-soft text-accent">
                <Sparkles size={20} />
              </span>
              <h2 className="mt-4 font-display text-xl font-bold">Ask your first question</h2>
              <p className="mb-0 mt-2 text-xs leading-6 text-text-soft">
                Your answer will appear in the chat panel alongside interactive charts, verified SQL, and rows here.
              </p>
              {suggestedPrompts.length > 0 && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {suggestedPrompts.map(prompt => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={!selectedDatasetId || !apiOnline || !ollamaOnline || asking}
                      onClick={() => void runPrompt(prompt)}
                      className="rounded-full border border-line-strong bg-surface-2 px-3.5 py-1.5 text-xs font-medium text-text-soft transition hover:border-accent/60 hover:bg-accent-soft hover:text-accent disabled:pointer-events-none disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent px-4 text-xs font-bold text-white xl:hidden"
              >
                Open chat <MessageSquareText size={14} />
              </button>
            </div>
          </section>
        )}

        <div className="space-y-7 pb-8">
          {asking && (
            <article className="surface-card p-6">
              <div className="flex items-center gap-2 font-mono text-[10px] text-accent">
                <span className="size-2 animate-pulse rounded-full bg-accent" />
                CALCULATING FROM {selectedDataset?.name ?? 'CSV'}
              </div>
              <div className="mt-4 h-5 w-48 animate-pulse rounded-lg bg-surface-2" />
              <div className="mt-5 h-56 animate-pulse rounded-xl bg-surface-2" />
            </article>
          )}

          {turns.slice().reverse().map((turn, index) => {
            const result = turn.result
            const value = result.rows[0]?.value
            return (
              <article
                key={`${result.dataset_id}-${turn.question}-${index}`}
                className="surface-card overflow-hidden"
              >
                <header className="border-b border-line bg-surface-2/40 px-5 py-5 md:px-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="accent">
                      {selectedDataset?.id === result.dataset_id ? datasetTitle(selectedDataset.name) : 'Saved analysis'}
                    </Badge>
                    {result.plan.period && (
                      <span className="rounded-md border border-line bg-surface-1 px-2 py-0.5 font-mono text-[10px] text-muted">
                        {result.plan.aggregation.toUpperCase()} · {result.plan.period.replaceAll('_', ' ').toUpperCase()}
                      </span>
                    )}
                  </div>
                  <h2 className="mb-0 mt-3 font-display text-lg font-bold tracking-tight md:text-xl">
                    {result.plan.title}
                  </h2>
                  <p className="mb-0 mt-1.5 text-sm leading-relaxed text-text-soft">{turn.question}</p>
                </header>

                <div className="p-5 md:p-7">
                  {result.kind === 'overview' ? null : result.kind === 'table' ? (
                    <QueryResultTable rows={result.rows} />
                  ) : result.plan.group_by ? (
                    <div className="rounded-xl border border-line bg-background-deep/60 p-3 sm:p-4">
                      <Suspense fallback={<div className="grid h-72 place-items-center rounded-xl bg-background-deep text-xs text-muted">Drawing chart…</div>}>
                        <DashboardChart result={result} type={result.plan.chart_type} />
                      </Suspense>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-2xl border border-line-strong bg-background-deep px-6 py-7">
                      <p className="mb-1 font-mono text-[10px] tracking-widest text-accent">
                        {result.sql === null || ['count_distinct', 'sql'].includes(result.plan.aggregation)
                          ? result.plan.title
                          : result.plan.measure ?? 'Rows analyzed'}
                      </p>
                      <p className="mb-0 font-display text-4xl font-extrabold tabular-nums tracking-tight md:text-5xl">
                        {typeof value === 'number' ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(value ?? '—')}
                      </p>
                    </div>
                  )}

                  <p className="mb-0 mt-5 text-sm leading-7 text-text-soft">{result.answer}</p>

                  {result.quality_issues?.length > 0 && (
                    <ul className="mb-0 mt-4 space-y-1.5 rounded-xl border border-warning/30 bg-warning-soft p-3.5">
                      {result.quality_issues.map((issue, issueIndex) => (
                        <li key={`${issue.kind}-${issue.column}-${issueIndex}`} className="flex gap-2 text-xs leading-5 text-warning">
                          <span aria-hidden="true">⚠</span>
                          <span>{issue.message} This could affect the result.</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {result.sql !== null && (
                    <details className="mt-5 rounded-xl border border-line bg-surface-2/40 px-4 py-3">
                      <summary className="cursor-pointer select-none text-xs font-semibold text-text-soft transition hover:text-accent">
                        View calculation and data
                      </summary>
                      {result.plan.aggregation !== 'sql' && (
                        <p className="mb-2 mt-3 text-xs leading-5 text-muted">
                          {result.plan.aggregation} of {result.plan.measure ?? 'rows'}
                          {result.plan.group_by ? ` grouped by ${result.plan.group_by}` : ''}; period: {result.plan.period.replaceAll('_', ' ')}. DuckDB calculated these values from the selected CSV.
                        </p>
                      )}
                      {result.sql && (
                        <div className="mb-3 mt-2">
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard?.writeText(result.sql ?? '')
                                setCopiedSqlIndex(index)
                                window.setTimeout(() => setCopiedSqlIndex(cur => cur === index ? null : cur), 1800)
                              }}
                              className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface-1 px-2 py-1 font-mono text-[10px] text-text-soft transition hover:border-accent hover:text-accent"
                            >
                              {copiedSqlIndex === index ? <><Check size={11} className="text-lime" /> Copied</> : <><Copy size={11} /> Copy SQL</>}
                            </button>
                            <pre className="overflow-x-auto rounded-xl border border-line bg-background-deep p-4 pr-24 font-mono text-xs leading-relaxed text-text-soft">
                              <code>{result.sql}</code>
                            </pre>
                          </div>
                          {Boolean(result.parameters?.length) && (
                            <p className="mb-0 mt-1.5 break-words font-mono text-[11px] text-muted">
                              Parameters: {JSON.stringify(result.parameters)}
                            </p>
                          )}
                        </div>
                      )}
                      {result.kind !== 'table' && (
                        <div className="max-h-64 overflow-auto rounded-xl border border-line bg-surface-1">
                          {result.rows.slice(0, 25).map((row, rowIndex) => (
                            <div
                              key={`${String(row.category ?? 'total')}-${rowIndex}`}
                              className="flex justify-between gap-3 border-b border-line px-4 py-2.5 text-xs last:border-b-0 sm:text-sm"
                            >
                              <span className="truncate text-text-soft">{String(row.category ?? 'Total')}</span>
                              <b className="font-mono tabular-nums text-text">{String(row.value ?? '—')}</b>
                            </div>
                          ))}
                        </div>
                      )}
                    </details>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </main>
  )

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-text">
      <header className="glass-bar z-40 flex min-h-16 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-3 py-2 sm:px-5">
        <button
          type="button"
          aria-label="Open chat history"
          onClick={() => setLeftOpen(true)}
          className="grid size-10 place-items-center rounded-xl border border-line-strong bg-surface-1 text-text-soft hover:text-accent lg:hidden"
        >
          <Menu size={17} />
        </button>

        <Link to="/" aria-label="Unbound home" className="inline-flex items-center gap-2 font-display text-base font-extrabold tracking-tight">
          <BrandMark /> unbound<span className="text-accent">.</span>
        </Link>

        <span className="hidden h-5 w-px bg-line-strong sm:block" />
        <span className="hidden rounded-full border border-line bg-surface-2 px-2.5 py-0.5 font-mono text-[10px] font-medium text-text-soft sm:inline">
          Local analytics
        </span>

        <div className="ml-auto flex items-center gap-2">
          <span className="mr-1 hidden sm:inline-flex">
            <Badge
              tone={apiOnline && ollamaOnline ? 'lime' : 'warning'}
              dotTone={apiOnline && ollamaOnline ? 'lime' : 'warning'}
            >
              {!apiOnline ? 'API offline' : ollamaOnline ? 'Ollama ready' : 'Ollama offline'}
            </Badge>
          </span>

          <ThemeToggle />

          <button
            type="button"
            onClick={() => void createDashboard()}
            disabled={!selectedDatasetId || !apiOnline || buildingDashboard}
            aria-label="Build dashboard"
            title="Build a dashboard from the selected CSV"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface-1 px-3 text-xs font-bold text-text-soft transition hover:border-accent/60 hover:text-accent disabled:cursor-not-allowed disabled:opacity-45"
          >
            <LayoutDashboard size={15} />
            <span className="hidden sm:inline">{buildingDashboard ? 'Building…' : 'Build dashboard'}</span>
          </button>

          <button
            type="button"
            onClick={() => void createDashboard(true)}
            disabled={!selectedDatasetId || !apiOnline || buildingDashboard}
            aria-label="Generate report"
            title="Generate a report from the selected CSV"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-accent px-3.5 text-xs font-bold text-white shadow-sm ring-1 ring-inset ring-white/20 transition hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-45"
          >
            <FileText size={14} />
            <span className="hidden sm:inline">Generate report</span>
          </button>

          <button
            type="button"
            aria-label="Manage files"
            onClick={openDataManager}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface-1 px-3 text-xs font-bold text-text-soft transition hover:border-accent/60 hover:text-accent"
          >
            <Database size={14} />
            <span className="hidden md:inline">Manage files</span>
          </button>

          <button
            type="button"
            aria-label="Open assistant"
            onClick={() => setAssistantOpen(true)}
            className="grid size-10 place-items-center rounded-xl border border-line-strong bg-surface-1 text-accent hover:bg-accent-soft xl:hidden"
          >
            <MessageSquareText size={16} />
          </button>

          <Link
            to="/"
            className="hidden min-h-10 items-center rounded-xl px-3 text-xs font-semibold text-text-soft transition hover:bg-surface-2 hover:text-text sm:inline-flex"
          >
            Exit
          </Link>
        </div>
      </header>

      <div
        className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[var(--navigation-width)_minmax(0,1fr)] xl:grid-cols-[var(--navigation-width)_var(--results-width)_var(--chat-width)]"
        style={{
          '--navigation-width': navigationCollapsed ? '3.5rem' : '15.5rem',
          '--results-width': resultsCollapsed && !chatCollapsed ? '8rem' : 'minmax(0,1fr)',
          '--chat-width': chatCollapsed ? '3.5rem' : resultsCollapsed ? 'minmax(0,1fr)' : 'clamp(21rem,25vw,25rem)',
        } as CSSProperties}
      >
        <aside aria-label="Navigation" className="hidden min-h-0 min-w-0 flex-col border-r border-line bg-surface-1 lg:flex">
          <div className={`flex items-center p-2.5 ${navigationCollapsed ? 'justify-center' : 'justify-between pl-4'}`}>
            {!navigationCollapsed && <span className="font-mono text-[10px] tracking-wider text-muted">WORKSPACE</span>}
            <button
              type="button"
              aria-controls="workspace-navigation"
              aria-expanded={!navigationCollapsed}
              aria-label={navigationCollapsed ? 'Expand navigation' : 'Collapse navigation'}
              onClick={() => setNavigationCollapsed(value => !value)}
              className="grid size-9 place-items-center rounded-xl text-text-soft transition hover:bg-surface-2 hover:text-text"
            >
              <PanelLeft size={16} />
            </button>
          </div>
          <div
            id="workspace-navigation"
            hidden={navigationCollapsed}
            className={navigationCollapsed ? 'hidden' : 'flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pb-5 pt-1'}
          >
            {sidebar}
          </div>
        </aside>

        <section aria-label="Analysis results" className="flex min-h-0 min-w-0 flex-col bg-background">
          <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface-1/70 px-4 py-2">
            <span className="font-mono text-[10px] tracking-wider text-muted">
              {turns.length ? `${turns.length} ${turns.length === 1 ? 'RESULT' : 'RESULTS'}` : 'CANVAS'}
            </span>
            <button
              type="button"
              aria-controls="workspace-results"
              aria-expanded={!resultsCollapsed}
              onClick={() => setResultsCollapsed(value => !value)}
              className="min-h-8 rounded-lg px-2.5 text-xs font-semibold text-text-soft transition hover:bg-surface-2 hover:text-text"
            >
              {resultsCollapsed ? 'Show results' : 'Hide results'}
            </button>
          </div>
          <div
            id="workspace-results"
            ref={setFeedScrollNode}
            hidden={resultsCollapsed}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
          >
            {analysisCanvas}
          </div>
        </section>

        <aside aria-label="Chat assistant" className="hidden min-h-0 min-w-0 flex-col border-l border-line bg-surface-1 xl:flex">
          <div className={`flex items-center border-b border-line p-2.5 ${chatCollapsed ? 'justify-center' : 'justify-between pl-5'}`}>
            {!chatCollapsed && (
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="shrink-0 font-display text-sm font-bold">Chat</span>
                {selectedDataset && (
                  <span title={selectedDataset.name} className="truncate font-mono text-[10px] text-muted">
                    {datasetTitle(selectedDataset.name)}
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              aria-controls="workspace-chat"
              aria-expanded={!chatCollapsed}
              aria-label={chatCollapsed ? 'Expand chat' : 'Collapse chat'}
              onClick={() => setChatCollapsed(value => !value)}
              className="grid size-9 place-items-center rounded-xl text-text-soft transition hover:bg-surface-2 hover:text-text"
            >
              <PanelRight size={16} />
            </button>
          </div>
          <div
            id="workspace-chat"
            hidden={chatCollapsed}
            className={chatCollapsed ? 'hidden' : 'flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4 pt-3'}
          >
            {renderAssistant(desktopChatScroll)}
          </div>
        </aside>
      </div>

      {leftOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs lg:hidden" onClick={() => setLeftOpen(false)}>
          <aside
            className="flex h-full w-[min(86vw,320px)] flex-col border-r border-line bg-surface-1 p-4 shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <span className="font-display text-sm font-bold">Workspace</span>
              <button
                type="button"
                aria-label="Close chat history"
                onClick={() => setLeftOpen(false)}
                className="grid size-10 place-items-center rounded-xl hover:bg-surface-2"
              >
                <X size={17} />
              </button>
            </div>
            {sidebar}
          </aside>
        </div>
      )}

      {assistantOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs xl:hidden" onClick={() => setAssistantOpen(false)}>
          <aside
            className="ml-auto flex h-full w-[min(92vw,380px)] flex-col border-l border-line bg-surface-1 p-4 shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="shrink-0 font-display text-sm font-bold">Chat</span>
                {selectedDataset && (
                  <span title={selectedDataset.name} className="truncate font-mono text-[10px] text-muted">
                    {datasetTitle(selectedDataset.name)}
                  </span>
                )}
              </div>
              <button
                type="button"
                aria-label="Close assistant"
                onClick={() => setAssistantOpen(false)}
                className="grid size-10 shrink-0 place-items-center rounded-xl hover:bg-surface-2"
              >
                <X size={17} />
              </button>
            </div>
            {renderAssistant(mobileChatScroll)}
          </aside>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/65 p-4 backdrop-blur-sm" onClick={() => !deleting && setDeleteTarget(null)}>
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            aria-describedby="delete-description"
            className="w-full max-w-md rounded-2xl border border-line-strong bg-surface-1 p-6 shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <span className="grid size-11 place-items-center rounded-xl border border-warning/30 bg-warning-soft text-warning">
              <Trash2 size={18} />
            </span>
            <h2 id="delete-title" className="mt-4 font-display text-lg font-bold">
              Delete {deleteTarget.kind}?
            </h2>
            <p id="delete-description" className="mt-2 text-sm leading-6 text-text-soft">
              {deleteTarget.kind === 'dataset'
                ? `“${deleteTarget.title}” and its local data will be removed.`
                : deleteTarget.kind === 'chat'
                  ? `“${deleteTarget.title}” and its saved messages will be removed.`
                  : `“${deleteTarget.title}” and its saved dashboard will be removed.`}{' '}
              This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="min-h-10 rounded-xl border border-line-strong bg-surface-2 px-4 text-xs font-semibold text-text-soft transition hover:text-text disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="min-h-10 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </section>
        </div>
      )}

      {dataManagerOpen && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/65 p-3 backdrop-blur-sm sm:p-6" onClick={() => setDataManagerOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="dataset-manager-title"
            className="flex max-h-[94svh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-background shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <header className="flex shrink-0 items-center gap-3 border-b border-line bg-surface-1 px-4 py-3.5 md:px-6">
              <div className="min-w-0 flex-1">
                <h2 id="dataset-manager-title" className="mb-0 font-display text-sm font-bold">
                  Manage CSV file
                </h2>
                <p className="mb-0 mt-0.5 text-xs text-muted">
                  Each chat has its own CSV. Start a new chat to work with another file.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close file manager"
                onClick={() => setDataManagerOpen(false)}
                className="grid size-9 place-items-center rounded-xl border border-line bg-surface-2 text-text-soft transition hover:border-accent/50 hover:text-accent"
              >
                <X size={15} />
              </button>
            </header>
            <div className="min-h-0 overflow-y-auto">{children}</div>
          </section>
        </div>
      )}
    </div>
  )
}
