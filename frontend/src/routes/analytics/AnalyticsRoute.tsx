import { useMatch } from 'react-router-dom'
import Workspace from '../../features/analytics/Workspace'

export function AnalyticsRoute() {
  const chatId = useMatch('/analytics/chats/:chatId')?.params.chatId
  return <Workspace initialChatId={chatId}/>
}
