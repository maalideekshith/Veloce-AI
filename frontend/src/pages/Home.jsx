import { signInWithPopup } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { auth, googleProvider } from '../../utils/firebase'
import api from '../../utils/axios'
import { FcGoogle } from 'react-icons/fc'
import {
  Code2,
  FileText,
  Globe,
  ImageIcon,
  Loader2,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react'
import { useDispatch, useSelector } from 'react-redux'
import { closeAuthModal, setUserdata } from '../redux/userSlice'
import { setConversations, setSelectedConversation } from '../redux/conversationSlice'
import { setArtifacts, setMessages } from '../redux/messageSlice'
import { getConversations } from '../features/getConversations'
import SideBar from '../components/SideBar'
import ChatArea from '../components/ChatArea'
import Artifact from '../components/Artifact'
import BrandLogo from '../components/BrandLogo'

const CAPABILITIES = [
  { icon: MessageSquare, label: 'Chat' },
  { icon: Code2, label: 'Code & Preview' },
  { icon: FileText, label: 'PDF & PPT' },
  { icon: ImageIcon, label: 'Vision' },
  { icon: Globe, label: 'Web Search' },
]

function Home() {
  const { authModalOpen, authModalReason, authModalMessage } = useSelector((state) => state.user)
  const dispatch = useDispatch()
  const [signingIn, setSigningIn] = useState(false)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (!authModalOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !signingIn) {
        dispatch(closeAuthModal())
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [authModalOpen, signingIn, dispatch])

  const handleLogin = async (token) => {
    try {
      const { data } = await api.post('/api/auth/login', { token })
      dispatch(setUserdata({ ...data, isGuest: false }))
      const convs = await getConversations()
      dispatch(setConversations(Array.isArray(convs) ? convs : []))
      dispatch(setSelectedConversation(null))
      dispatch(setMessages([]))
      dispatch(setArtifacts([]))
      dispatch(closeAuthModal())
    } catch (error) {
      console.log(error)
      setAuthError('Unable to complete sign-in. Please try again.')
    }
  }

  const googleLogin = async () => {
    if (signingIn) return
    setAuthError('')
    setSigningIn(true)
    try {
      const data = await signInWithPopup(auth, googleProvider)
      const token = await data.user.getIdToken()
      await handleLogin(token)
    } catch (error) {
      if (error?.code !== 'auth/popup-closed-by-user') {
        console.log(error)
        setAuthError('Google sign-in failed. Please try again.')
      }
    } finally {
      setSigningIn(false)
    }
  }

  const modalHeading =
    authModalReason === 'exhausted'
      ? 'Free Guest Credits Used'
      : authModalReason === 'insufficient'
      ? 'Need More Credits?'
      : 'Welcome to Veloce AI'

  const modalSubtitle =
    authModalMessage ||
    (authModalReason === 'exhausted'
      ? 'Your free guest credits have been exhausted. Sign in with Google to continue using Veloce AI with your own account.'
      : authModalReason === 'billing'
      ? 'Sign in with Google to manage your plan, credits, and billing.'
      : 'Enjoying Veloce AI? Sign in with Google to unlock your personalized AI experience.')

  return (
    <div className='relative h-dvh min-h-screen flex bg-[#090b10] text-slate-100 overflow-hidden'>
      {/* Subtle ambient background accent */}
      <div
        aria-hidden='true'
        className='pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_-10%,rgba(99,102,241,0.12),transparent_70%)]'
      />

      {/* Main workspace is immediately accessible — no mandatory login gate */}
      <SideBar />
      <ChatArea />
      <Artifact />

      {/* Optional contextual sign-in modal */}
      {authModalOpen && (
        <div
          role='dialog'
          aria-modal='true'
          aria-labelledby='veloce-login-title'
          onClick={() => {
            if (!signingIn) dispatch(closeAuthModal())
          }}
          className='fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#07090e]/75 backdrop-blur-md'
        >
          <div
            aria-hidden='true'
            className='pointer-events-none absolute w-[420px] h-[420px] rounded-full bg-indigo-600/15 blur-[100px]'
          />

          <div
            onClick={(e) => e.stopPropagation()}
            className='relative w-full max-w-[400px] bg-[#11141d]/95 border border-white/[0.09] rounded-2xl p-6 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.65)] flex flex-col items-center text-center gap-6'
          >
            <button
              type='button'
              aria-label='Close sign-in dialog'
              disabled={signingIn}
              onClick={() => dispatch(closeAuthModal())}
              className='absolute top-3.5 right-3.5 flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.07] transition-colors cursor-pointer disabled:opacity-50'
            >
              <X size={16} />
            </button>

            <div className='flex flex-col items-center gap-3.5 pt-1'>
              <BrandLogo size={48} showGlow />
              <div className='space-y-1.5'>
                <h2
                  id='veloce-login-title'
                  className='text-[22px] font-semibold text-white tracking-tight'
                >
                  {modalHeading}
                </h2>
                <p className='text-[13.5px] text-slate-400 leading-relaxed max-w-[300px] mx-auto'>
                  {modalSubtitle}
                </p>
              </div>
            </div>

            <div className='flex flex-wrap items-center justify-center gap-1.5'>
              {CAPABILITIES.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-slate-300 bg-white/[0.04] border border-white/[0.07]'
                >
                  <Icon size={11} className='text-indigo-400' />
                  {label}
                </span>
              ))}
            </div>

            <div className='w-full space-y-3'>
              {authError && (
                <div
                  role='alert'
                  className='w-full rounded-xl bg-red-500/10 border border-red-500/25 px-3.5 py-2.5 text-[12.5px] text-red-300'
                >
                  {authError}
                </div>
              )}

              <button
                type='button'
                disabled={signingIn}
                onClick={googleLogin}
                className='w-full flex items-center justify-center gap-2.5 h-11 rounded-xl text-[14px] font-semibold text-slate-900 bg-white hover:bg-slate-100 active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed shadow-[0_1px_2px_rgba(0,0,0,0.3),0_8px_24px_rgba(255,255,255,0.08)] transition-all duration-150 cursor-pointer'
              >
                {signingIn ? (
                  <>
                    <Loader2 size={16} className='animate-spin text-slate-700' />
                    Signing in...
                  </>
                ) : (
                  <>
                    <FcGoogle size={18} />
                    Continue with Google
                  </>
                )}
              </button>

              <p className='flex items-center justify-center gap-1.5 text-[11.5px] text-slate-400 pt-0.5 whitespace-nowrap'>
                <ShieldCheck size={13} className='text-emerald-400/85 shrink-0' />
                Secured with Google OAuth
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Home
