import { useEffect, useRef, useState } from 'react'
import Nav from './Nav'
import MessageList from './MessageList'
import ChatInput from './ChatInput'
import BillingDrawer from './BillingDrawer'
import { useDispatch, useSelector } from 'react-redux'
import getMessages from '../features/getMessages'
import { setArtifacts, setMessages } from '../redux/messageSlice'

function ChatArea() {
  const { selectedConversation } = useSelector((state) => state.conversation)
  const { isLoading } = useSelector((state) => state.message)
  const dispatch = useDispatch()
  const [promptValue, setPromptValue] = useState('')
  const [selectedAgent, setSelectedAgent] = useState('Auto')
  const [showBilling, setShowBilling] = useState(false)
  const textareaRef = useRef(null)
  const isLoadingRef = useRef(isLoading)
  const selectedConversationId = selectedConversation?._id

  useEffect(() => {
    isLoadingRef.current = isLoading
  }, [isLoading])

  useEffect(() => {
    if (!selectedConversationId || isLoadingRef.current) return

    let cancelled = false
    const getMesg = async () => {
      dispatch(setMessages([]))
      dispatch(setArtifacts([]))
      const data = await getMessages(selectedConversationId)
      if (cancelled) return
      const messages = Array.isArray(data) ? data : []
      dispatch(setMessages(messages))
      const latestArtifactMessage = [...messages]
        .reverse()
        .find((msg) => msg.artifacts && msg.artifacts.length > 0)
      dispatch(setArtifacts(latestArtifactMessage?.artifacts || []))
    }

    getMesg()

    return () => {
      cancelled = true
    }
  }, [selectedConversationId, dispatch])

  const handleSelectPrompt = (prompt, agent) => {
    setPromptValue(prompt)
    if (agent) setSelectedAgent(agent)
    requestAnimationFrame(() => {
      textareaRef.current?.focus()
    })
  }

  return (
    <main className='relative flex-1 flex flex-col min-w-0 h-full bg-transparent'>
      <Nav onOpenBilling={() => setShowBilling(true)} />
      <MessageList onSelectPrompt={handleSelectPrompt} />
      <ChatInput
        value={promptValue}
        onChangeValue={setPromptValue}
        selectedAgent={selectedAgent}
        onSelectAgent={setSelectedAgent}
        textareaRef={textareaRef}
        onOpenBilling={() => setShowBilling(true)}
      />
      <BillingDrawer open={showBilling} onClose={() => setShowBilling(false)} />
    </main>
  )
}

export default ChatArea
