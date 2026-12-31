import { useEffect, useRef } from 'react'
import { useSelector } from 'react-redux'
import { Code2, FileText, Globe, ImageIcon, Sparkles } from 'lucide-react'
import MessageBubble from './MessageBubble'
import LoadingAnimation from './LoadingAnimation'
import BrandLogo from './BrandLogo'

const STARTER_CARDS = [
  {
    icon: Globe,
    title: 'Chat & Research',
    subtitle: 'Answers, deep explanations & live web search',
    badge: 'Chat',
    prompt: 'Research and explain how Redis works internally with real-world use cases',
    agent: 'Chat',
    iconClass: 'bg-sky-500/12 border-sky-400/25 text-sky-300 group-hover:bg-sky-500/20',
    hoverBorder: 'hover:border-sky-400/40',
  },
  {
    icon: Code2,
    title: 'Coding',
    subtitle: 'Build, debug & preview responsive apps',
    badge: 'Coding',
    prompt: 'Build a modern SaaS analytics dashboard with HTML, CSS, and JavaScript',
    agent: 'Coding',
    iconClass: 'bg-indigo-500/12 border-indigo-400/25 text-indigo-300 group-hover:bg-indigo-500/20',
    hoverBorder: 'hover:border-indigo-400/40',
  },
  {
    icon: FileText,
    title: 'PDF & PPT Generator',
    subtitle: 'Create polished documents & slide decks',
    badge: 'PDF · PPT',
    prompt: 'Create a structured presentation outline about the future of AI agents',
    agent: 'PDF',
    iconClass: 'bg-amber-500/12 border-amber-400/25 text-amber-300 group-hover:bg-amber-500/20',
    hoverBorder: 'hover:border-amber-400/40',
  },
  {
    icon: ImageIcon,
    title: 'Image Generator',
    subtitle: 'Generate stunning visuals from any prompt',
    badge: 'Vision',
    prompt: 'Generate a futuristic minimalist workspace bathed in soft neon dusk light',
    agent: 'Vision',
    iconClass: 'bg-fuchsia-500/12 border-fuchsia-400/25 text-fuchsia-300 group-hover:bg-fuchsia-500/20',
    hoverBorder: 'hover:border-fuchsia-400/40',
  },
]

function MessageList({ onSelectPrompt }) {
  const { selectedConversation } = useSelector((state) => state.conversation)
  const { messages, isLoading } = useSelector((state) => state.message)
  const bottomRef = useRef(null)

  useEffect(() => {
    requestAnimationFrame(() => {
      bottomRef?.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'end',
      })
    })
  }, [messages?.length, isLoading])

  const isEmpty = !messages || messages.length === 0 || !selectedConversation

  return (
    <div className='flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 veloce-scroll'>
      <div className='max-w-3xl xl:max-w-4xl mx-auto w-full min-h-full flex flex-col'>
        {isEmpty ? (
          <div className='flex-1 flex flex-col items-center justify-center py-2 sm:py-6 px-1 text-center'>
            <div className='relative mb-3 sm:mb-4'>
              <div
                aria-hidden='true'
                className='absolute -inset-4 rounded-full bg-indigo-500/15 blur-2xl'
              />
              <BrandLogo size={48} showGlow className='relative' />
            </div>

            <div className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-400/20 text-[11px] font-medium text-indigo-300 mb-2.5'>
              <Sparkles size={11} />
              Veloce AI · Multi-Agent Workspace
            </div>

            <h1 className='text-2xl sm:text-[28px] font-semibold text-white tracking-tight'>
              How can I help you today?
            </h1>
            <p className='text-[13.5px] sm:text-[14px] text-slate-400 max-w-[460px] leading-relaxed mt-1.5'>
              Ask anything — write and preview code, analyze PDFs, build presentations, inspect images, or search the live web.
            </p>

            <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full max-w-4xl mt-6 sm:mt-7 text-left'>
              {STARTER_CARDS.map(
                ({ icon: Icon, title, subtitle, badge, prompt, agent, iconClass, hoverBorder }) => (
                  <button
                    key={title}
                    type='button'
                    onClick={() => onSelectPrompt?.(prompt, agent)}
                    className={`group h-full flex flex-col justify-between gap-3.5 rounded-2xl bg-white/[0.025] hover:bg-white/[0.05] border border-white/[0.07] ${hoverBorder} p-4 transition-all duration-150 cursor-pointer text-left hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(0,0,0,0.3)]`}
                  >
                    <div className='flex items-center justify-between w-full gap-2'>
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors duration-150 ${iconClass}`}
                      >
                        <Icon size={16} />
                      </div>
                      <span className='text-[10.5px] font-medium text-slate-400 bg-white/[0.04] border border-white/[0.07] px-2 py-0.5 rounded-full whitespace-nowrap'>
                        {badge}
                      </span>
                    </div>

                    <div className='space-y-1'>
                      <p className='text-[13.5px] font-semibold text-slate-100 group-hover:text-white transition-colors leading-snug'>
                        {title}
                      </p>
                      <p className='text-[12px] text-slate-400 leading-relaxed'>
                        {subtitle}
                      </p>
                    </div>
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
          <div className='space-y-6 pb-4'>
            {messages.map((msg, i) => (
              <MessageBubble
                key={msg?._id || `${msg?.role}-${i}`}
                role={msg?.role}
                content={msg?.content}
                images={msg?.images || []}
              />
            ))}

            {isLoading && <LoadingAnimation />}
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}

export default MessageList
