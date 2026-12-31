import {
  AlertCircle,
  Code2,
  FileText,
  Globe,
  ImageIcon,
  Loader2,
  LogIn,
  MessageSquare,
  Mic,
  Paperclip,
  Presentation,
  SendHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import sendMessage from '../features/sendMessage'
import { useDispatch, useSelector } from 'react-redux'
import {
  addMessage,
  removeLastMessage,
  setArtifacts,
  setIsLoading,
  setMessages,
} from '../redux/messageSlice'
import { createConversation } from '../features/createConversation'
import { addConversation, setConvTitle, setSelectedConversation } from '../redux/conversationSlice'
import { updateConversation } from '../features/updateConversation'
import { openAuthModal, updateCredits } from '../redux/userSlice'

const AGENTS = [
  { id: 'auto', icon: Zap, label: 'Auto' },
  { id: 'chat', icon: MessageSquare, label: 'Chat' },
  { id: 'coding', icon: Code2, label: 'Coding' },
  { id: 'pdf', icon: FileText, label: 'PDF' },
  { id: 'ppt', icon: Presentation, label: 'PPT' },
  { id: 'vision', icon: ImageIcon, label: 'Vision' },
  { id: 'search', icon: Globe, label: 'Search' },
]

function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function ChatInput({
  value: controlledValue,
  onChangeValue,
  selectedAgent: controlledAgent,
  onSelectAgent,
  textareaRef: externalRef,
  onOpenBilling,
}) {
  const [localValue, setLocalValue] = useState('')
  const [localAgent, setLocalAgent] = useState('Auto')
  const value = controlledValue !== undefined ? controlledValue : localValue
  const setValue = onChangeValue || setLocalValue
  const selectedAgent = controlledAgent !== undefined ? controlledAgent : localAgent
  const setSelectedAgent = onSelectAgent || setLocalAgent

  const { selectedConversation } = useSelector((state) => state.conversation)
  const { isLoading } = useSelector((state) => state.message)
  const { userData } = useSelector((state) => state.user)
  const [selectedFile, setSelectedFile] = useState(null)
  const [listening, setListening] = useState(false)
  const [notice, setNotice] = useState('')
  const [reminderDismissed, setReminderDismissed] = useState(false)
  const recognitionRef = useRef(null)
  const fileRef = useRef(null)
  const internalRef = useRef(null)
  const textareaRef = externalRef || internalRef
  const dispatch = useDispatch()

  const isGuest = !userData || userData.isGuest
  const credits = typeof userData?.credits === 'number' ? userData.credits : null
  const totalCredits = userData?.totalCredits || (isGuest ? 25 : 100)
  const lowThreshold =
    typeof userData?.lowCreditThreshold === 'number'
      ? userData.lowCreditThreshold
      : Math.max(1, Math.min(10, Math.floor(totalCredits * 0.4)))

  const isExhausted = isGuest && credits === 0
  const isLowCredits = isGuest && credits !== null && credits > 0 && credits <= lowThreshold

  const filePreviewUrl = useMemo(() => {
    if (selectedFile && selectedFile.type.startsWith('image/')) {
      return URL.createObjectURL(selectedFile)
    }
    return ''
  }, [selectedFile])

  useEffect(() => {
    if (!filePreviewUrl) return
    return () => URL.revokeObjectURL(filePreviewUrl)
  }, [filePreviewUrl])

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return

    const recognition = new SpeechRecognition()
    recognition.lang = 'en-US'
    recognition.interimResults = true
    recognition.continuous = true

    recognition.onresult = (event) => {
      let transcript = ''
      for (let index = event.resultIndex; index < event.results.length; index++) {
        transcript += event.results[index][0].transcript
      }
      setValue(transcript)
    }

    recognition.onend = () => {
      setListening(false)
    }

    recognitionRef.current = recognition

    return () => {
      try {
        recognition.stop()
      } catch {
        // Ignore if not running
      }
    }
  }, [setValue])

  const showNotice = (text) => {
    setNotice(text)
    setTimeout(() => setNotice(''), 4000)
  }

  const toggleMic = () => {
    if (!recognitionRef.current) {
      showNotice('Voice input is not supported in this browser.')
      return
    }
    if (listening) {
      recognitionRef.current.stop()
      setListening(false)
    } else {
      try {
        recognitionRef.current.start()
        setListening(true)
      } catch {
        setListening(false)
      }
    }
  }

  const handleSendMessage = async () => {
    const trimmed = value.trim()
    if (!trimmed || isLoading) return

    // Soft UX guard only; backend strictly enforces credit balances
    if (isExhausted) {
      dispatch(
        openAuthModal({
          reason: 'exhausted',
          message:
            'Your free guest credits have been exhausted. Sign in with Google to continue using Veloce AI.',
        })
      )
      return
    }

    dispatch(setIsLoading(true))
    let pushedOptimistic = false
    try {
      let conversation = selectedConversation
      if (!conversation) {
        dispatch(setMessages([]))
        const conv = await createConversation()
        if (!conv?._id) {
          throw new Error('Could not start a new conversation. Please try again.')
        }
        dispatch(setSelectedConversation(conv))
        dispatch(addConversation(conv))
        conversation = conv
      }

      if (conversation.title == 'New Chat') {
        await updateConversation({ id: conversation?._id, title: trimmed })
        dispatch(setConvTitle({ conversationId: conversation?._id, title: trimmed.slice(0, 40) }))
      }

      const formData = new FormData()
      formData.append('prompt', trimmed)
      formData.append('conversationId', conversation?._id)
      formData.append('agent', selectedAgent.toLowerCase())
      if (selectedFile) {
        formData.append('file', selectedFile)
      }

      dispatch(addMessage({ role: 'user', content: trimmed }))
      pushedOptimistic = true
      setValue('')

      const data = await sendMessage(formData)

      setSelectedFile(null)
      if (fileRef.current) fileRef.current.value = ''

      dispatch(setArtifacts(data?.artifacts || []))
      dispatch(addMessage({ role: 'assistant', content: data?.answer, images: data?.images }))

      // Always synchronize credits from the authoritative backend response
      if (typeof data?.credits === 'number') {
        dispatch(
          updateCredits({
            credits: data.credits,
            totalCredits: data.totalCredits,
            lowCreditThreshold: data.lowCreditThreshold,
            isGuest: data.isGuest,
          })
        )
      }
    } catch (error) {
      if (pushedOptimistic) {
        dispatch(removeLastMessage())
        setValue(trimmed)
      }

      const status = error?.status
      const errData = error?.data

      if (typeof errData?.credits === 'number') {
        dispatch(
          updateCredits({
            credits: errData.credits,
            totalCredits: errData.totalCredits,
            lowCreditThreshold: errData.lowCreditThreshold,
            isGuest: errData.isGuest,
          })
        )
      }

      if (status === 402 || errData?.code === 'INSUFFICIENT_CREDITS') {
        if (isGuest || errData?.isGuest) {
          dispatch(
            openAuthModal({
              reason: errData?.credits === 0 ? 'exhausted' : 'insufficient',
              message: errData?.message,
            })
          )
        } else {
          showNotice(errData?.message || 'Not enough credits. Upgrade your plan to continue.')
          onOpenBilling?.()
        }
      } else {
        showNotice(error?.message || 'Request failed. No credits were deducted.')
      }
    } finally {
      dispatch(setIsLoading(false))
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const canSend = value.trim().length > 0 && !isLoading

  return (
    <div className='w-full px-3 sm:px-6 pt-2 pb-3 sm:pb-5 shrink-0 bg-gradient-to-t from-[#090b10] via-[#090b10]/95 to-transparent'>
      <div className='max-w-3xl xl:max-w-4xl mx-auto w-full space-y-2.5'>
        {/* Contextual guest reminder banners (non-intrusive) */}
        {isExhausted && (
          <div
            role='status'
            className='flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl bg-rose-500/[0.09] border border-rose-500/25 px-3.5 py-2.5'
          >
            <div className='flex items-start sm:items-center gap-2.5 min-w-0'>
              <AlertCircle size={16} className='text-rose-400 shrink-0 mt-0.5 sm:mt-0' />
              <p className='text-[12.5px] text-rose-100 leading-snug'>
                Your free guest credits have been exhausted. Sign in with Google to continue using Veloce AI.
              </p>
            </div>
            <button
              type='button'
              onClick={() => dispatch(openAuthModal({ reason: 'exhausted' }))}
              className='shrink-0 inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-[12px] font-semibold transition-colors cursor-pointer'
            >
              <LogIn size={13} />
              Sign in with Google
            </button>
          </div>
        )}

        {isLowCredits && !reminderDismissed && (
          <div
            role='status'
            className='flex items-center justify-between gap-2.5 rounded-xl bg-indigo-500/[0.08] border border-indigo-400/25 px-3.5 py-2'
          >
            <div className='flex items-center gap-2 min-w-0'>
              <Sparkles size={14} className='text-amber-300 shrink-0' />
              <p className='text-[12.5px] text-slate-200 leading-snug'>
                <span className='font-semibold text-amber-300 tabular-nums'>
                  {credits} {credits === 1 ? 'credit' : 'credits'} left.
                </span>{' '}
                Enjoying Veloce AI? Sign in with Google to unlock your personalized AI experience.
              </p>
            </div>
            <div className='flex items-center gap-1.5 shrink-0'>
              <button
                type='button'
                onClick={() => dispatch(openAuthModal({ reason: 'manual' }))}
                className='h-7 px-2.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap'
              >
                Sign in
              </button>
              <button
                type='button'
                aria-label='Dismiss reminder'
                onClick={() => setReminderDismissed(true)}
                className='flex items-center justify-center w-6 h-6 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer'
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        <div className='flex flex-col gap-2.5 bg-[#121621]/95 border border-white/[0.08] focus-within:border-indigo-500/45 focus-within:ring-2 focus-within:ring-indigo-500/15 rounded-2xl p-3 sm:p-3.5 shadow-[0_8px_32px_rgba(0,0,0,0.35)] transition-all duration-150'>
          {/* Agent Mode Selector with subtle mobile right fade hint */}
          <div className='relative'>
            <div
              role='group'
              aria-label='AI agent mode'
              className='flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pr-6 sm:pr-0 pb-0.5'
            >
              {AGENTS.map((agent) => {
                const isActive = selectedAgent === agent.label
                const Icon = agent.icon
                return (
                  <button
                    key={agent.id}
                    type='button'
                    title={`${agent.label} mode`}
                    aria-pressed={isActive}
                    onClick={() => setSelectedAgent(agent.label)}
                    className={`shrink-0 cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium border transition-all duration-150 ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white border-transparent shadow-[0_2px_10px_rgba(99,102,241,0.35)]'
                        : 'bg-white/[0.03] text-slate-300 border-white/[0.06] hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <Icon
                      size={13}
                      className={isActive ? 'text-white' : 'text-slate-400'}
                    />
                    <span>{agent.label}</span>
                  </button>
                )
              })}
            </div>
            <div
              aria-hidden='true'
              className='sm:hidden pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#121621] to-transparent'
            />
          </div>

          {/* Inline Notice */}
          {notice && (
            <div
              role='status'
              className='text-[12px] text-amber-300 bg-amber-500/10 border border-amber-400/20 rounded-lg px-3 py-1.5'
            >
              {notice}
            </div>
          )}

          {/* File Attachment Preview */}
          {selectedFile && (
            <div className='flex items-center gap-2.5'>
              <div className='inline-flex items-center gap-2.5 rounded-xl border border-white/[0.1] bg-white/[0.04] pl-2.5 pr-2 py-2 max-w-full'>
                {selectedFile?.type === 'application/pdf' ? (
                  <div className='w-9 h-9 rounded-lg bg-red-500/12 border border-red-400/20 flex items-center justify-center shrink-0'>
                    <FileText size={16} className='text-red-400' />
                  </div>
                ) : filePreviewUrl ? (
                  <img
                    src={filePreviewUrl}
                    alt={selectedFile.name}
                    className='h-9 w-9 rounded-lg object-cover border border-white/10 shrink-0'
                  />
                ) : null}

                <div className='min-w-0'>
                  <p className='text-[12.5px] font-medium text-slate-100 truncate max-w-[180px] sm:max-w-[260px]'>
                    {selectedFile?.name}
                  </p>
                  <p className='text-[11px] text-slate-400'>
                    {formatFileSize(selectedFile.size)}
                  </p>
                </div>

                <button
                  type='button'
                  aria-label='Remove attachment'
                  title='Remove attachment'
                  onClick={() => {
                    setSelectedFile(null)
                    if (fileRef.current) fileRef.current.value = ''
                  }}
                  className='ml-1 flex items-center justify-center w-6 h-6 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0'
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            placeholder={
              isExhausted
                ? 'Sign in with Google to continue chatting...'
                : `Ask anything using ${selectedAgent} mode...`
            }
            aria-label='Message prompt'
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            value={value}
            className='w-full bg-transparent outline-none resize-none text-[14px] text-slate-100 placeholder:text-slate-400/70 leading-relaxed max-h-40 px-1 py-0.5 veloce-scroll disabled:opacity-50'
            rows={2}
          />

          {/* Bottom Toolbar */}
          <div className='flex items-center justify-between gap-2 pt-0.5'>
            <div className='flex items-center gap-1'>
              <input
                type='file'
                accept='.pdf,image/*'
                hidden
                ref={fileRef}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) setSelectedFile(file)
                }}
              />

              <button
                type='button'
                aria-label='Attach PDF or image'
                title='Attach PDF or image'
                onClick={() => fileRef.current?.click()}
                className='flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.07] transition-colors duration-150 cursor-pointer'
              >
                <Paperclip size={16} />
              </button>

              <button
                type='button'
                aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                title={listening ? 'Stop voice input' : 'Start voice input'}
                onClick={toggleMic}
                className={`flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-150 cursor-pointer ${
                  listening
                    ? 'bg-red-500/90 text-white shadow-[0_0_12px_rgba(239,68,68,0.45)] animate-pulse'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.07]'
                }`}
              >
                <Mic size={16} />
              </button>

              {listening && (
                <span className='text-[11.5px] font-medium text-red-400 ml-1'>
                  Listening...
                </span>
              )}
            </div>

            <div className='flex items-center gap-2.5'>
              <span className='hidden md:inline text-[11px] text-slate-500'>
                Enter to send · Shift + Enter for newline
              </span>

              <button
                type='button'
                aria-label='Send message'
                title='Send message'
                disabled={!canSend}
                onClick={handleSendMessage}
                className={`flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-150 ${
                  canSend
                    ? 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_2px_12px_rgba(99,102,241,0.35)] hover:brightness-110 active:scale-[0.97] cursor-pointer'
                    : 'bg-white/[0.05] text-slate-500 cursor-not-allowed'
                }`}
              >
                {isLoading ? (
                  <Loader2 size={16} className='animate-spin' />
                ) : (
                  <SendHorizontal size={16} />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChatInput
