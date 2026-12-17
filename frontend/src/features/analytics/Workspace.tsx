import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Check, Database, FileSpreadsheet, LoaderCircle, Plus, ShieldAlert, Trash2, Upload, X } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { WorkspaceLayout } from './components/WorkspaceLayout'
import { getSavedChats, readLastChat } from './chat-storage'
import { askDataset, generateDashboard as generateDatasetDashboard } from '../analysis-chat/api'
import type { AnalysisContextTurn } from '../analysis-chat/types'

type ColumnProfile = { name: string; type: string; nulls: number; distinct: number; samples: string[] }
type QualityIssue = { kind: 'missing_values' | 'duplicate_ids' | 'duplicate_rows' | 'outliers'; severity: 'high' | 'medium' | 'low'; column: string | null; count: number; message: string }
type DatasetProfile = { id: string; chat_id?: string | null; name: string; rows: number; columns: ColumnProfile[]; size: number; quality_issues: QualityIssue[] }
type ColumnRole = 'Auto' | 'Date' | 'Measure' | 'Category' | 'Identifier' | 'Ignore'
type UploadEntry = { chatId?: string; file?: File; name: string; size: number; status: 'queued' | 'uploading' | 'ready' | 'error'; profile?: DatasetProfile; message?: string; controller?: AbortController }

const MAX_FILES = 1
const MAX_BYTES = 50 * 1024 * 1024
const roleOptions: ColumnRole[] = ['Auto', 'Date', 'Measure', 'Category', 'Identifier', 'Ignore']

function formatSize(size: number) {
  return size >= 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : `${(size / 1024).toFixed(0)} KB`
}

function schemaRole(type: string): ColumnRole {
  if (/date|time/i.test(type)) return 'Date'
  if (/int|float|double|decimal|numeric/i.test(type)) return 'Measure'
  return 'Auto'
}

async function readApiResponse(response: Response): Promise<unknown> {
  const body = await response.text()
  if (!body.trim()) throw new Error(`The local API returned an empty response (${response.status}). Check that the backend is running.`)
  let result: unknown
  try {
    result = JSON.parse(body)
  } catch {
    throw new Error(`The local API returned an unreadable response (${response.status}). Check that the backend is running.`)
  }
  if (!response.ok) {
    const detail = typeof result === 'object' && result !== null && 'detail' in result ? result.detail : undefined
    throw new Error(typeof detail === 'string' ? detail : `The local API request failed (${response.status}).`)
  }
  return result
}

function requestError(reason: unknown, fallback: string) {
  if (reason instanceof TypeError) return 'Local API is offline. Start the FastAPI backend, then retry.'
  return reason instanceof Error ? reason.message : fallback
}

export default function Workspace({ initialChatId }: { initialChatId?: string }) {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [allEntries, setEntries] = useState<UploadEntry[]>([])
  const [savedChats] = useState(getSavedChats)
  const [lastChat] = useState(readLastChat)
  const [draftChatId] = useState(() => crypto.randomUUID())
  const [dragging, setDragging] = useState(false)
  const [apiOnline, setApiOnline] = useState(false)
  const [ollamaOnline, setOllamaOnline] = useState(false)
  const [persistenceAvailable, setPersistenceAvailable] = useState(false)
  const [roleMap, setRoleMap] = useState<Record<string, ColumnRole>>({})
  const [notices, setNotices] = useState<Record<string, string>>({})
  const previouslyOnline = useRef(false)

  const legacyEntry = allEntries.find(entry => entry.profile && !entry.profile.chat_id)
  const legacyId = legacyEntry?.profile?.id
  const legacyOwner = legacyId ? savedChats.find(chat =>
    chat.lastResult?.dataset_id === legacyId || chat.turns?.some(turn => turn.result.dataset_id === legacyId),
  )?.id ?? savedChats.find(chat => !chat.lastResult && !chat.turns?.length)?.id ?? draftChatId : undefined
  const lastSavedChat = savedChats.find(chat => chat.id === lastChat)?.id
  const chatId = initialChatId ?? lastSavedChat ?? legacyOwner ?? savedChats[0]?.id ?? draftChatId
  const ownedEntries = allEntries.filter(entry => (entry.profile?.chat_id ?? entry.chatId) === chatId)
  const entries = ownedEntries.length || legacyOwner !== chatId || !legacyEntry ? ownedEntries : [legacyEntry]
  const datasets = entries.flatMap(entry => entry.profile ? [entry.profile] : []).slice(0, MAX_FILES)
  const selectedDatasetId = datasets[0]?.id ?? ''
  const notice = notices[chatId]
  const pending = entries.some(entry => entry.status === 'uploading')

  function setNotice(message: string, owner = chatId) {
    setNotices(current => ({ ...current, [owner]: message }))
  }

  useEffect(() => {
    let active = true
    async function checkHealth() {
      try {
        const response = await fetch('/api/v1/health')
        if (!response.ok) throw new Error('Local API is offline')
        if (active) setApiOnline(true)
      } catch {
        if (active) setApiOnline(false)
      }
    }
    void checkHealth()
    const interval = window.setInterval(() => void checkHealth(), 5000)
    return () => { active = false; window.clearInterval(interval) }
  }, [])

  useEffect(() => {
    if (!apiOnline) return
    let active = true
    async function restoreDatasets() {
      try {
        const response = await fetch('/api/v1/datasets')
        const stored = await readApiResponse(response)
        if (!Array.isArray(stored)) return
        const profiles = stored as DatasetProfile[]
        if (!active || profiles.length === 0) return
        setEntries(current => {
          const existingIds = new Set(current.flatMap(entry => entry.profile ? [entry.profile.id] : []))
          const recovered = profiles.filter(profile => !existingIds.has(profile.id)).map(profile => ({ name: profile.name, size: profile.size, status: 'ready' as const, profile }))
          return [...current, ...recovered]
        })
      } catch {
        // Keep the workspace usable while the local companion starts.
      }
    }
    void restoreDatasets()
    return () => { active = false }
  }, [apiOnline])

  useEffect(() => {
    if (!apiOnline) return
    let active = true
    async function checkPersistence() {
      try {
        const response = await fetch('/api/v1/persistence/status')
        const status = await readApiResponse(response)
        if (active && typeof status === 'object' && status !== null && 'available' in status) setPersistenceAvailable(status.available === true)
      } catch {
        if (active) setPersistenceAvailable(false)
      }
    }
    void checkPersistence()
    const interval = window.setInterval(() => void checkPersistence(), 15000)
    return () => { active = false; window.clearInterval(interval) }
  }, [apiOnline])

  useEffect(() => {
    if (!apiOnline) return
    let active = true
    async function checkOllama() {
      try {
        const response = await fetch('/api/v1/ollama/status')
        const status = await readApiResponse(response)
        if (active && typeof status === 'object' && status !== null && 'available' in status) setOllamaOnline(status.available === true)
      } catch {
        if (active) setOllamaOnline(false)
      }
    }
    void checkOllama()
    return () => { active = false }
  }, [apiOnline])

  function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList)
    const available = Math.max(0, MAX_FILES - entries.length)
    const selected = incoming.slice(0, available)
    const rejected = incoming.length - selected.length
    if (rejected) setNotice('Each chat holds one CSV. Open a new chat to analyze another file.')
    if (!selected.length) return
    if (!initialChatId) navigate(`/analytics/chats/${chatId}`, { replace: true })
    const next = selected.map(file => ({ chatId, file, name: file.name, size: file.size, status: 'queued' as const }))
    setEntries(current => [...current, ...next])
    void processFiles(next)
  }

  async function processFiles(queue: UploadEntry[]) {
    for (const entry of queue) {
      const file = entry.file
      if (!file) continue
      const validation = file.name.toLowerCase().endsWith('.csv')
        ? file.size > MAX_BYTES ? 'CSV files must be 50 MB or smaller.' : file.size === 0 ? 'This file is empty.' : ''
        : 'Choose a CSV file.'
      if (validation) {
        setEntries(current => current.map(item => item.file === entry.file ? { ...item, status: 'error', message: validation } : item))
        continue
      }
      const controller = new AbortController()
      setEntries(current => current.map(item => item.file === entry.file ? { ...item, status: 'uploading', message: undefined, controller } : item))
      try {
        const form = new FormData()
        form.append('file', file)
        if (entry.chatId) form.append('chat_id', entry.chatId)
        const response = await fetch('/api/v1/datasets/upload', { method: 'POST', body: form, signal: controller.signal })
        const result = await readApiResponse(response)
        const profile = result as DatasetProfile
        setEntries(current => current.filter(item => item.file === entry.file || item.profile?.id !== profile.id).map(item => item.file === entry.file ? { ...item, status: 'ready', profile } : item))
        setNotice(`${profile.name} is ready for schema review.`, entry.chatId)
      } catch (reason) {
        if (reason instanceof DOMException && reason.name === 'AbortError') {
          setEntries(current => current.filter(item => item.file !== entry.file))
          continue
        }
        setEntries(current => current.map(item => item.file === entry.file ? { ...item, status: 'error', message: requestError(reason, 'Upload failed.') } : item))
      }
    }
  }

  useEffect(() => {
    const justConnected = apiOnline && !previouslyOnline.current
    previouslyOnline.current = apiOnline
    if (!justConnected) return
    const interrupted = allEntries.filter(entry => entry.status === 'error' && /Unexpected end of JSON input|Local API is offline|local API returned an empty response/i.test(entry.message ?? ''))
    if (interrupted.length) void processFiles(interrupted)
  }, [apiOnline, allEntries])

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files)
    event.target.value = ''
  }

  function cancelUpload(entry: UploadEntry) {
    entry.controller?.abort()
    setEntries(current => current.filter(item => item !== entry))
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    addFiles(event.dataTransfer.files)
  }

  async function removeDataset(datasetId: string) {
    let response: Response
    try {
      response = await fetch(`/api/v1/datasets/${datasetId}`, { method: 'DELETE' })
    } catch {
      setNotice('Could not remove this file from local storage. Try again.')
      return
    }
    if (!response.ok) {
      setNotice('Could not remove this file from local storage. Try again.')
      return
    }
    const removed = datasets.find(dataset => dataset.id === datasetId)
    setEntries(current => current.filter(entry => entry.profile?.id !== datasetId))
    setRoleMap(current => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${datasetId}:`))))
    setNotice(`${removed?.name ?? 'File'} was removed from this workspace and local storage.`)
  }

  async function askQuestion(question: string, datasetId: string, context: AnalysisContextTurn[]) {
    return askDataset(datasetId, question, context)
  }

  async function buildDashboard(datasetId: string) {
    return generateDatasetDashboard(datasetId)
  }

  return (
    <WorkspaceLayout
      chatId={chatId}
      apiOnline={apiOnline}
      ollamaOnline={apiOnline && ollamaOnline}
      persistenceAvailable={apiOnline && persistenceAvailable}
      datasets={datasets}
      selectedDatasetId={selectedDatasetId}
      onRemoveDataset={removeDataset}
      onAskQuestion={askQuestion}
      onGenerateDashboard={buildDashboard}
    >
      <main className="min-w-0 px-5 py-8 md:px-10 md:py-11">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Badge tone="accent">LOCAL WORKSPACE / NEW CHAT</Badge>
              <h1 className="mt-3 font-display text-3xl font-extrabold tracking-[-1.2px] md:text-4xl">
                Start with your data.
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-text-soft">
                Upload one CSV, review its columns, then ask questions or generate a dashboard and report.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface-1 px-3.5 py-1.5 font-mono text-[11px] font-medium text-text-soft">
              <span className={`size-1.5 rounded-full ${datasets.length ? 'bg-lime' : 'bg-muted'}`} />
              {datasets.length} / {MAX_FILES} dataset
            </span>
          </div>

          <section id="datasets" className="mt-7 scroll-mt-24">
            <div
              className={`relative overflow-hidden rounded-2xl border p-6 transition duration-200 md:p-9 ${
                dragging
                  ? 'border-accent bg-accent-soft shadow-[0_0_0_4px_var(--accent-soft)]'
                  : 'border-dashed border-line-strong bg-surface-1 hover:border-accent/50'
              }`}
              onDragEnter={event => { event.preventDefault(); setDragging(true) }}
              onDragOver={event => event.preventDefault()}
              onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false) }}
              onDrop={onDrop}
            >
              <div className="dot-matrix pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,black,transparent_90%)]" />

              <div className="relative z-10 flex flex-col items-center py-4 text-center">
                <span
                  className={`grid size-14 place-items-center rounded-2xl border transition ${
                    dragging
                      ? 'scale-105 border-accent bg-accent text-white shadow-lg shadow-accent/30'
                      : 'border-accent/30 bg-accent-soft text-accent'
                  }`}
                >
                  <Upload size={22} />
                </span>
                <h2 className="mt-4 font-display text-xl font-bold tracking-tight">
                  {dragging ? 'Drop your CSV file' : datasets.length ? 'One file is already loaded' : 'Drop a CSV file here'}
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-6 text-text-soft">
                  Choose one CSV file up to 50 MB. Files are profiled locally by DuckDB on this computer.
                </p>

                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={datasets.length >= MAX_FILES || pending}
                  className="group relative mt-5 inline-flex min-h-11 items-center gap-2 overflow-hidden rounded-xl bg-accent px-5 text-xs font-bold text-white shadow-sm ring-1 ring-inset ring-white/25 transition hover:-translate-y-0.5 hover:bg-accent-strong active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={15} />
                  <span>Choose CSV file</span>
                </button>
                <input ref={inputRef} hidden type="file" accept=".csv,text/csv" onChange={onInputChange} />

                <div className="mt-5 flex flex-wrap justify-center gap-2 font-mono text-[10px] text-muted">
                  <span className="rounded-md border border-line bg-surface-2/80 px-2.5 py-1">.CSV only</span>
                  <span className="rounded-md border border-line bg-surface-2/80 px-2.5 py-1">Up to 50 MB</span>
                  <span className="rounded-md border border-line bg-surface-2/80 px-2.5 py-1">1 CSV per chat</span>
                  <span className="rounded-md border border-line bg-surface-2/80 px-2.5 py-1">Stored locally</span>
                </div>
              </div>
            </div>

            {notice && (
              <div
                role="status"
                className="mt-3.5 flex items-start justify-between gap-4 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-xs leading-5 text-text"
              >
                <span className="flex items-start gap-2.5">
                  <Check size={15} className="mt-0.5 shrink-0 text-accent" />
                  <span>{notice}</span>
                </span>
                <button
                  type="button"
                  aria-label="Dismiss notice"
                  onClick={() => setNotice('')}
                  className="shrink-0 rounded-lg p-1 text-text-soft transition hover:bg-surface-1 hover:text-text"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {entries.length > 0 && (
              <div className="mt-5 space-y-2.5" aria-live="polite">
                {entries.map((entry, index) => (
                  <article
                    key={`${entry.profile?.id ?? entry.name}-${index}`}
                    className="flex flex-wrap items-center gap-3.5 rounded-xl border border-line bg-surface-1 p-4 shadow-sm"
                  >
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-xl border ${
                        entry.status === 'error'
                          ? 'border-warning/30 bg-warning-soft text-warning'
                          : 'border-accent/25 bg-accent-soft text-accent'
                      }`}
                    >
                      {entry.status === 'uploading' ? (
                        <LoaderCircle size={18} className="animate-spin" />
                      ) : entry.status === 'error' ? (
                        <AlertTriangle size={17} />
                      ) : (
                        <FileSpreadsheet size={18} />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-text">{entry.name}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted">
                        {formatSize(entry.size)}
                        {entry.profile ? ` · ${entry.profile.rows.toLocaleString()} rows · ${entry.profile.columns.length} columns` : ''}
                        {entry.status === 'uploading' ? ' · Profiling file…' : ''}
                      </p>
                      {entry.message && (
                        <p role="alert" className="mt-1.5 text-xs text-warning">
                          {entry.message}
                        </p>
                      )}
                    </div>

                    {entry.status === 'ready' && (
                      <Badge tone="lime" dotTone="lime">
                        Ready
                      </Badge>
                    )}
                    {entry.status === 'queued' && (
                      <Badge tone="neutral">Queued</Badge>
                    )}
                    {entry.status === 'uploading' && (
                      <button
                        type="button"
                        onClick={() => cancelUpload(entry)}
                        className="rounded-lg border border-line-strong px-2.5 py-1.5 text-[11px] font-semibold text-text-soft transition hover:border-warning/50 hover:bg-warning-soft hover:text-warning"
                      >
                        Cancel
                      </button>
                    )}
                    {entry.status === 'error' && entry.file && (
                      <button
                        type="button"
                        onClick={() => {
                          setEntries(current => current.map(item => item === entry ? { ...item, status: 'queued', message: undefined } : item))
                          void processFiles([{ file: entry.file, name: entry.name, size: entry.size, status: 'queued' }])
                        }}
                        className="rounded-lg border border-accent/30 bg-accent-soft px-2.5 py-1.5 text-[11px] font-semibold text-accent transition hover:bg-accent hover:text-white"
                      >
                        Retry
                      </button>
                    )}
                    {(entry.profile || entry.status === 'error') && (
                      <button
                        type="button"
                        onClick={() => entry.profile ? void removeDataset(entry.profile.id) : setEntries(current => current.filter(item => item !== entry))}
                        aria-label={`Remove ${entry.name}`}
                        className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {datasets.map(dataset => (
            <section
              id={`dataset-${dataset.id}`}
              key={dataset.id}
              className="surface-card mt-7 scroll-mt-24 overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-2/60 px-4 py-4 md:px-6">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl border border-accent/25 bg-accent-soft text-accent">
                    <FileSpreadsheet size={18} />
                  </span>
                  <div>
                    <h2 className="font-display text-sm font-bold md:text-base">{dataset.name}</h2>
                    <p className="mt-0.5 font-mono text-[10px] text-muted">
                      {dataset.rows.toLocaleString()} rows · {dataset.columns.length} columns · {formatSize(dataset.size)}
                    </p>
                  </div>
                </div>
                <Badge tone="lime" dotTone="lime">
                  SCHEMA PROFILED
                </Badge>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 md:px-6">
                <div>
                  <p className="font-mono text-[10px] tracking-[.1em] text-accent">SCHEMA REVIEW</p>
                  <p className="mt-1 text-xs leading-5 text-text-soft">
                    Set a role for each column. Changes apply to this workspace only.
                  </p>
                </div>
                <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 font-mono text-[10px] text-muted">
                  {dataset.columns.length} fields detected
                </span>
              </div>

              {dataset.quality_issues?.length > 0 && (
                <section
                  aria-label={`Data quality issues in ${dataset.name}`}
                  className="mx-4 mt-4 rounded-xl border border-warning/30 bg-warning-soft p-3.5 md:mx-6 md:p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="flex items-center gap-2 text-xs font-bold text-text">
                      <ShieldAlert size={15} className="text-warning" />
                      Data quality alerts
                    </h3>
                    <span className="font-mono text-[10px] text-muted">
                      {dataset.quality_issues.length} detected
                    </span>
                  </div>
                  <ul className="mt-2.5 divide-y divide-line">
                    {dataset.quality_issues.slice(0, 8).map((issue, index) => (
                      <li key={`${issue.kind}-${issue.column ?? 'rows'}-${index}`} className="flex items-start gap-2.5 py-2 text-xs leading-5">
                        <span
                          className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                            issue.severity === 'high'
                              ? 'bg-danger-soft text-danger'
                              : 'bg-surface-1 text-warning'
                          }`}
                        >
                          {issue.severity}
                        </span>
                        <span className="text-text-soft">{issue.message}</span>
                      </li>
                    ))}
                  </ul>
                  {dataset.quality_issues.length > 8 && (
                    <p className="mb-0 mt-2 font-mono text-[10px] text-muted">
                      Showing 8 of {dataset.quality_issues.length} issues.
                    </p>
                  )}
                </section>
              )}

              <div className="mt-4 overflow-x-auto px-4 pb-5 md:px-6">
                <div className="overflow-hidden rounded-xl border border-line">
                  <table className="w-full min-w-[740px] text-left text-xs">
                    <thead className="border-b border-line bg-surface-2 font-mono text-[10px] uppercase tracking-wider text-text-soft">
                      <tr>
                        {['Column', 'Detected type', 'Role', 'Missing', 'Distinct', 'Sample values'].map(label => (
                          <th className="px-3.5 py-3 font-medium" key={label}>
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {dataset.columns.map(column => {
                        const key = `${dataset.id}:${column.name}`
                        const role = roleMap[key] ?? schemaRole(column.type)
                        return (
                          <tr className="transition-colors hover:bg-surface-2/50" key={column.name}>
                            <td className="px-3.5 py-3 font-semibold text-text">{column.name}</td>
                            <td className="px-3.5 py-3">
                              <span className="rounded-md border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] text-muted">
                                {column.type}
                              </span>
                            </td>
                            <td className="px-3.5 py-2">
                              <select
                                aria-label={`Role for ${column.name}`}
                                value={role}
                                onChange={event => setRoleMap(current => ({ ...current, [key]: event.target.value as ColumnRole }))}
                                className="rounded-lg border border-line-strong bg-surface-1 px-2.5 py-1.5 text-xs text-text outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
                              >
                                {roleOptions.map(option => <option key={option}>{option}</option>)}
                              </select>
                            </td>
                            <td className="px-3.5 py-3 font-mono tabular-nums text-text-soft">{column.nulls.toLocaleString()}</td>
                            <td className="px-3.5 py-3 font-mono tabular-nums text-text-soft">{column.distinct.toLocaleString()}</td>
                            <td className="max-w-[240px] truncate px-3.5 py-3 text-text-soft">
                              {column.samples.join(', ') || 'No nonempty values'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          ))}

          {datasets.length > 0 && (
            <p className="mt-5 flex items-center gap-2 text-xs text-text-soft">
              <Database size={14} className="text-accent" />
              Schema roles stay in this browser session. Dataset files remain in local storage until you remove them.
            </p>
          )}
        </div>
      </main>
    </WorkspaceLayout>
  )
}
