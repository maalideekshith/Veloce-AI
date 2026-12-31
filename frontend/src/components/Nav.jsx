import { Coins, LogIn, MessageSquare } from 'lucide-react'
import { useDispatch, useSelector } from 'react-redux'
import { openAuthModal } from '../redux/userSlice'
import BrandLogo from './BrandLogo'

function Nav({ onOpenBilling }) {
  const { selectedConversation } = useSelector((state) => state.conversation)
  const { messages } = useSelector((state) => state.message)
  const { userData } = useSelector((state) => state.user)
  const dispatch = useDispatch()

  const msgCount = messages?.length || 0
  const isGuest = !userData || userData.isGuest
  const credits = typeof userData?.credits === 'number' ? userData.credits : null
  const totalCredits = userData?.totalCredits || (isGuest ? 25 : 100)
  const lowThreshold =
    typeof userData?.lowCreditThreshold === 'number'
      ? userData.lowCreditThreshold
      : Math.max(1, Math.min(10, Math.floor(totalCredits * 0.4)))

  const isExhausted = credits === 0
  const isLow = credits !== null && credits > 0 && credits <= lowThreshold

  const pillTone = isExhausted
    ? 'bg-rose-500/12 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
    : isLow
    ? 'bg-amber-500/12 border-amber-400/30 text-amber-300 hover:bg-amber-500/20'
    : 'bg-white/[0.04] border-white/[0.08] text-slate-200 hover:bg-white/[0.08]'

  const handleCreditsClick = () => {
    if (isGuest) {
      dispatch(
        openAuthModal({
          reason: isExhausted ? 'exhausted' : 'manual',
        })
      )
    } else {
      onOpenBilling?.()
    }
  }

  return (
    <header className='h-14 shrink-0 flex items-center justify-between gap-3 pl-14 lg:pl-5 pr-3 sm:pr-5 border-b border-white/[0.07] bg-[#0c0f16]/85 backdrop-blur-md'>
      {/* Left: Conversation title or mobile brand */}
      {selectedConversation ? (
        <div className='flex items-center gap-2.5 min-w-0 flex-1'>
          <div className='hidden sm:flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-500/12 border border-indigo-400/20 shrink-0'>
            <MessageSquare size={13} className='text-indigo-300' />
          </div>
          <h1 className='text-[14px] font-semibold text-slate-100 tracking-tight truncate'>
            {selectedConversation?.title || 'New Chat'}
          </h1>
          <span className='hidden md:inline-flex items-center text-[11px] font-medium text-slate-400 bg-white/[0.04] border border-white/[0.07] px-2 py-0.5 rounded-full shrink-0 tabular-nums'>
            {msgCount} {msgCount === 1 ? 'message' : 'messages'}
          </span>
        </div>
      ) : (
        <div className='flex items-center gap-2 min-w-0'>
          <BrandLogo size={24} className='lg:hidden' />
          <span className='text-[14px] font-semibold text-slate-100 tracking-tight lg:hidden'>
            Veloce AI
          </span>
          <span className='hidden lg:inline-flex items-center text-[12px] font-medium text-slate-400'>
            {isGuest ? 'Guest Workspace' : 'Personal Workspace'}
          </span>
        </div>
      )}

      {/* Right: Credits badge + non-intrusive sign-in button for guests */}
      <div className='flex items-center gap-2 shrink-0'>
        {credits !== null && (
          <button
            type='button'
            onClick={handleCreditsClick}
            title={
              isGuest
                ? `${credits} of ${totalCredits} free guest credits remaining`
                : `${credits} of ${totalCredits} credits remaining — click to manage billing`
            }
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-[12px] font-medium transition-colors duration-150 cursor-pointer tabular-nums ${pillTone}`}
          >
            <Coins size={13} className='shrink-0' />
            <span>
              {credits}
              <span className='hidden sm:inline opacity-65'>/{totalCredits}</span>
              <span className='hidden sm:inline ml-1 opacity-80'>
                {isGuest ? 'free' : 'cr'}
              </span>
            </span>
          </button>
        )}

        {isGuest && (
          <button
            type='button'
            onClick={() => dispatch(openAuthModal({ reason: 'manual' }))}
            className='inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white text-slate-900 hover:bg-slate-100 text-[12px] font-semibold transition-colors duration-150 cursor-pointer shadow-xs'
          >
            <LogIn size={13} className='shrink-0' />
            <span>Sign in</span>
          </button>
        )}
      </div>
    </header>
  )
}

export default Nav
