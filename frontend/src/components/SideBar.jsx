import { useEffect, useState } from 'react'
import {
  Coins,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  User,
  X,
} from 'lucide-react'
import { getConversations } from '../features/getConversations'
import getCurrentUser from '../features/getCurrentUser'
import { useDispatch, useSelector } from 'react-redux'
import { setConversations, setSelectedConversation } from '../redux/conversationSlice'
import { setArtifacts, setMessages } from '../redux/messageSlice'
import logOut from '../features/logOut'
import { openAuthModal, setUserdata } from '../redux/userSlice'
import BillingDrawer from './BillingDrawer'
import BrandLogo from './BrandLogo'

function SideBar() {
  const [collapsed, setCollapsed] = useState(false)
  const dispatch = useDispatch()
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('')
  const { conversations, selectedConversation } = useSelector((state) => state.conversation)
  const { userData } = useSelector((state) => state.user)
  const [showBilling, setShowBilling] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const getConv = async () => {
      if (!userData?.userId && !userData?._id) return
      const data = await getConversations()
      dispatch(setConversations(Array.isArray(data) ? data : []))
    }
    getConv()
  }, [userData?.userId, userData?._id, dispatch])

  const handleNewChat = () => {
    dispatch(setSelectedConversation(null))
    dispatch(setMessages([]))
    dispatch(setArtifacts([]))
    setMobileOpen(false)
  }

  const handleSelectConversation = (conv) => {
    dispatch(setSelectedConversation(conv))
    setMobileOpen(false)
  }

  const handleLogout = async () => {
    await logOut()
    dispatch(setSelectedConversation(null))
    dispatch(setMessages([]))
    dispatch(setArtifacts([]))
    const guestSession = await getCurrentUser()
    dispatch(setUserdata(guestSession))
    const convs = await getConversations()
    dispatch(setConversations(Array.isArray(convs) ? convs : []))
  }

  const isGuest = !userData || userData.isGuest
  const planLabel = isGuest ? 'guest' : userData?.plan || 'free'
  const credits = typeof userData?.credits === 'number' ? userData.credits : null
  const totalCredits = userData?.totalCredits || (isGuest ? 25 : 100)
  const creditPercent =
    credits !== null ? Math.min(100, Math.max(0, (credits / totalCredits) * 100)) : 0
  const lowThreshold =
    typeof userData?.lowCreditThreshold === 'number'
      ? userData.lowCreditThreshold
      : Math.max(1, Math.min(10, Math.floor(totalCredits * 0.4)))
  const isExhausted = credits === 0
  const isLow = credits !== null && credits > 0 && credits <= lowThreshold

  const renderAvatar = (sizeClass = 'w-8 h-8') =>
    userData?.avatar && userData.avatar !== failedAvatarUrl ? (
      <img
        className={`${sizeClass} rounded-lg object-cover border border-indigo-400/25`}
        src={userData.avatar}
        alt={userData?.name || 'User avatar'}
        onError={() => setFailedAvatarUrl(userData.avatar)}
      />
    ) : (
      <div
        className={`${sizeClass} rounded-lg bg-white/[0.06] border border-white/[0.08] flex items-center justify-center`}
      >
        <User size={15} className='text-slate-300' />
      </div>
    )

  return (
    <>
      {/* Mobile menu trigger */}
      <button
        type='button'
        aria-label='Open sidebar'
        title='Open sidebar'
        onClick={() => setMobileOpen(true)}
        className='lg:hidden fixed top-2.5 left-3 z-30 flex items-center justify-center w-9 h-9 rounded-xl bg-[#111520]/90 backdrop-blur-md border border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors duration-150 cursor-pointer'
      >
        <Menu size={16} />
      </button>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          aria-hidden='true'
          className='lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs'
        />
      )}

      {/* Desktop collapsed rail */}
      {collapsed && (
        <aside
          aria-label='Sidebar collapsed'
          className='hidden lg:flex flex-col items-center w-[64px] h-dvh bg-[#0c0f16] border-r border-white/[0.07] py-3.5 gap-2 shrink-0'
        >
          <button
            type='button'
            aria-label='Expand sidebar'
            title='Expand sidebar'
            onClick={() => setCollapsed(false)}
            className='flex items-center justify-center w-9 h-9 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition-colors duration-150 cursor-pointer'
          >
            <PanelLeftOpen size={17} />
          </button>

          <button
            type='button'
            aria-label='New Chat'
            title='New Chat'
            onClick={handleNewChat}
            className='flex items-center justify-center w-9 h-9 rounded-xl text-white bg-gradient-to-br from-indigo-500 to-violet-600 hover:opacity-90 shadow-sm shadow-indigo-950/50 transition-opacity duration-150 cursor-pointer'
          >
            <Plus size={17} />
          </button>

          <div className='w-7 h-px bg-white/[0.07] my-1' />

          <div className='flex-1 w-full overflow-y-auto px-2.5 pb-2 no-scrollbar flex flex-col items-center gap-1'>
            {conversations?.map((conv, i) => {
              const isActive = selectedConversation?._id === conv?._id
              return (
                <button
                  key={conv?._id || i}
                  type='button'
                  title={conv?.title || 'New Chat'}
                  aria-label={conv?.title || 'New Chat'}
                  onClick={() => handleSelectConversation(conv)}
                  className={`flex items-center justify-center shrink-0 w-9 h-9 rounded-xl border transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300'
                      : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.05]'
                  }`}
                >
                  <MessageSquare size={15} />
                </button>
              )
            })}
          </div>

          <div className='w-7 h-px bg-white/[0.07]' />

          <div className='flex flex-col items-center gap-1.5 pt-1'>
            {isGuest ? (
              <button
                type='button'
                aria-label='Sign in with Google'
                title='Sign in with Google'
                onClick={() => dispatch(openAuthModal({ reason: 'manual' }))}
                className='flex items-center justify-center w-9 h-9 rounded-xl text-indigo-300 hover:text-white hover:bg-indigo-500/20 transition-colors duration-150 cursor-pointer'
              >
                <LogIn size={16} />
              </button>
            ) : (
              <>
                <button
                  type='button'
                  aria-label='Billing and credits'
                  title='Billing and credits'
                  onClick={() => setShowBilling(true)}
                  className='flex items-center justify-center w-9 h-9 rounded-xl text-amber-400/90 hover:text-amber-300 hover:bg-amber-500/10 transition-colors duration-150 cursor-pointer'
                >
                  <Coins size={16} />
                </button>
                <div className='relative shrink-0' title={userData?.name || 'User'}>
                  {renderAvatar('w-8 h-8')}
                </div>
              </>
            )}
          </div>
        </aside>
      )}

      {/* Expanded sidebar */}
      <aside
        aria-label='Sidebar navigation'
        className={`${
          collapsed ? 'lg:hidden' : 'lg:flex'
        } fixed lg:static inset-y-0 left-0 z-50 flex flex-col w-[272px] max-w-[85vw] h-dvh shrink-0 bg-[#0c0f16] border-r border-white/[0.07] transition-transform duration-200 ease-out ${
          mobileOpen
            ? 'translate-x-0 shadow-2xl shadow-black/60'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className='flex flex-col h-full'>
          {/* Brand Header */}
          <div className='h-14 flex items-center gap-2 px-3.5 border-b border-white/[0.07] shrink-0'>
            <div className='flex items-center gap-2.5 flex-1 min-w-0'>
              <BrandLogo size={26} />
              <span className='text-[15px] font-semibold text-slate-100 tracking-tight whitespace-nowrap'>
                Veloce AI
              </span>
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-md border shrink-0 ${
                  isGuest
                    ? 'text-cyan-300 bg-cyan-500/10 border-cyan-400/20'
                    : 'text-indigo-300 bg-indigo-500/12 border-indigo-400/20'
                }`}
              >
                {planLabel}
              </span>
            </div>

            <button
              type='button'
              aria-label='Collapse sidebar'
              title='Collapse sidebar'
              onClick={() => setCollapsed(true)}
              className='hidden lg:flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition-colors duration-150 cursor-pointer shrink-0'
            >
              <PanelLeftClose size={16} />
            </button>

            <button
              type='button'
              aria-label='Close sidebar'
              title='Close sidebar'
              onClick={() => setMobileOpen(false)}
              className='lg:hidden flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] transition-colors duration-150 cursor-pointer shrink-0'
            >
              <X size={16} />
            </button>
          </div>

          {/* Primary CTA */}
          <div className='px-3.5 pt-3.5 pb-2 shrink-0'>
            <button
              type='button'
              onClick={handleNewChat}
              className='w-full flex items-center justify-center gap-2 h-10 text-[13.5px] font-medium text-white bg-gradient-to-r from-indigo-500 to-violet-600 rounded-xl shadow-[0_2px_14px_rgba(99,102,241,0.28)] hover:brightness-110 active:scale-[0.99] transition-all duration-150 cursor-pointer'
            >
              <Plus size={16} />
              New Chat
            </button>
          </div>

          {/* Conversations Header */}
          <div className='px-4 pt-3 pb-1.5 flex items-center justify-between shrink-0'>
            <span className='text-[11px] font-semibold uppercase tracking-wider text-slate-400'>
              {conversations?.length > 0 ? 'Recent Chats' : 'History'}
            </span>
            {conversations?.length > 0 && (
              <span className='text-[11px] font-medium text-slate-500 tabular-nums'>
                {conversations.length}
              </span>
            )}
          </div>

          {/* Conversations List */}
          <div className='flex-1 overflow-y-auto px-2.5 pb-3 veloce-scroll'>
            {!conversations || conversations.length === 0 ? (
              <div className='mx-1.5 mt-2 rounded-xl border border-dashed border-white/[0.08] bg-white/[0.015] px-4 py-6 text-center'>
                <div className='mx-auto mb-2.5 w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center'>
                  <MessageSquare size={14} className='text-slate-400' />
                </div>
                <p className='text-[12.5px] font-medium text-slate-300'>No conversations yet</p>
                <p className='text-[11.5px] text-slate-400 mt-0.5 leading-relaxed'>
                  Start chatting to save your recent threads here.
                </p>
              </div>
            ) : (
              <div className='space-y-0.5'>
                {conversations.map((conv, i) => {
                  const isActive = selectedConversation?._id === conv?._id
                  return (
                    <button
                      key={conv?._id || i}
                      type='button'
                      onClick={() => handleSelectConversation(conv)}
                      className={`group w-full flex items-center gap-2.5 text-left px-2.5 py-2 rounded-xl border transition-all duration-150 cursor-pointer ${
                        isActive
                          ? 'bg-indigo-500/12 border-indigo-500/25 text-white'
                          : 'bg-transparent border-transparent text-slate-300 hover:bg-white/[0.04] hover:text-white'
                      }`}
                    >
                      <div
                        className={`flex items-center justify-center shrink-0 w-7 h-7 rounded-lg transition-colors duration-150 ${
                          isActive
                            ? 'bg-indigo-500/20 text-indigo-300'
                            : 'bg-white/[0.04] text-slate-400 group-hover:text-slate-200 group-hover:bg-white/[0.07]'
                        }`}
                      >
                        <MessageSquare size={13} />
                      </div>
                      <span className='text-[13px] font-medium truncate flex-1'>
                        {conv?.title || 'New Chat'}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Footer Account / Guest Credits Area */}
          <div className='mx-3 h-px bg-white/[0.07] shrink-0' />
          <div className='p-3 shrink-0'>
            {!isGuest ? (
              <div className='flex items-center gap-2.5 rounded-xl p-2 bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.1] transition-colors duration-150'>
                <div className='relative shrink-0'>{renderAvatar('w-9 h-9')}</div>
                <div className='flex-1 min-w-0'>
                  <p className='text-[13px] font-semibold text-slate-100 truncate leading-tight'>
                    {userData?.name || 'User'}
                  </p>
                  <p className='text-[11.5px] text-slate-400 mt-0.5 truncate tabular-nums'>
                    {credits !== null ? (
                      `${credits}/${totalCredits} credits`
                    ) : (
                      <span className='capitalize'>{planLabel} plan</span>
                    )}
                  </p>
                </div>
                <div className='flex items-center gap-0.5 shrink-0'>
                  <button
                    type='button'
                    aria-label='Billing and credits'
                    title='Billing and credits'
                    onClick={() => setShowBilling(true)}
                    className='flex items-center justify-center w-8 h-8 rounded-lg text-amber-400 hover:bg-amber-500/12 hover:text-amber-300 transition-colors duration-150 cursor-pointer'
                  >
                    <Coins size={15} />
                  </button>
                  <button
                    type='button'
                    aria-label='Log out'
                    title='Log out'
                    onClick={handleLogout}
                    className='flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-300 transition-colors duration-150 cursor-pointer'
                  >
                    <LogOut size={15} />
                  </button>
                </div>
              </div>
            ) : (
              <div className='rounded-xl p-3 bg-white/[0.025] border border-white/[0.07] space-y-2.5'>
                <div className='flex items-center justify-between gap-2'>
                  <span className='text-[12px] font-semibold text-slate-200'>
                    Guest Credits
                  </span>
                  <span
                    className={`text-[11.5px] font-semibold tabular-nums ${
                      isExhausted
                        ? 'text-rose-400'
                        : isLow
                        ? 'text-amber-300'
                        : 'text-indigo-300'
                    }`}
                  >
                    {credits !== null ? `${credits} / ${totalCredits}` : 'Loading...'}
                  </span>
                </div>

                <div className='h-1.5 rounded-full bg-white/[0.08] overflow-hidden'>
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isExhausted
                        ? 'bg-rose-500'
                        : isLow
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-r from-indigo-500 to-cyan-400'
                    }`}
                    style={{ width: `${creditPercent}%` }}
                  />
                </div>

                <button
                  type='button'
                  onClick={() =>
                    dispatch(
                      openAuthModal({
                        reason: isExhausted ? 'exhausted' : 'manual',
                      })
                    )
                  }
                  className='w-full flex items-center justify-center gap-2 h-9 rounded-lg text-[12.5px] font-semibold text-slate-900 bg-white hover:bg-slate-100 transition-colors duration-150 cursor-pointer'
                >
                  <LogIn size={14} />
                  Sign in with Google
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <BillingDrawer open={showBilling} onClose={() => setShowBilling(false)} />
    </>
  )
}

export default SideBar
