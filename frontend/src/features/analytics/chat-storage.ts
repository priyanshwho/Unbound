import type { AnalysisResponse } from '../analysis-chat/types'

export type ChatTurn = { question: string; result: AnalysisResponse }
export type ChatSummary = { id: string; title: string; lastQuestion?: string; lastResult?: AnalysisResponse; turns?: ChatTurn[] }
export const CHAT_STORAGE_KEY = 'unbound-recent-chats'
const LAST_CHAT_STORAGE_KEY = 'unbound-last-chat'

export function readLastChat() {
  try { return localStorage.getItem(LAST_CHAT_STORAGE_KEY) } catch { return null }
}

export function rememberLastChat(chatId: string) {
  try { localStorage.setItem(LAST_CHAT_STORAGE_KEY, chatId) } catch { /* The chat route is still active. */ }
}

export function getSavedChats(): ChatSummary[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((item): item is ChatSummary => typeof item?.id === 'string' && typeof item?.title === 'string') : []
  } catch {
    return []
  }
}

export function rememberChats(chats: ChatSummary[]) {
  try { localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chats)) } catch { /* Keep this session’s chat history in memory. */ }
  return chats
}
