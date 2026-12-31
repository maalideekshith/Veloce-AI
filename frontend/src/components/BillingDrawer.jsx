import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Crown, Loader2, Sparkles, X } from 'lucide-react'
import { useDispatch, useSelector } from 'react-redux'
import { createOrder } from '../features/createOrder'
import { verifyPayment } from '../features/verifyPayment'
import getCurrentUser from '../features/getCurrentUser'
import { setUserdata } from '../redux/userSlice'

const PLANS = [
  {
    id: 'starter',
    name: 'Starter Plan',
    price: '₹199',
    credits: '500 Credits',
    description: 'Ideal for daily coding, research, and quick documents.',
    features: [
      '500 AI generation credits',
      'Chat, Coding & Live Preview',
      'PDF, PPT & Vision agents',
    ],
    highlighted: false,
  },
  {
    id: 'pro',
    name: 'Pro Plan',
    price: '₹499',
    credits: '1,000 Credits',
    description: 'Best value for power users and heavy multi-agent workflows.',
    features: [
      '1,000 AI generation credits',
      'All AI agents & live web search',
      'Full code artifacts & preview',
    ],
    highlighted: true,
  },
]

function BillingDrawer({ open, onClose }) {
  const { userData } = useSelector((state) => state.user)
  const dispatch = useDispatch()
  const [loadingPlan, setLoadingPlan] = useState('')

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const credits = userData?.credits ?? 0
  const totalCredits = userData?.totalCredits || 100
  const usagePercent = Math.min(100, Math.max(0, (credits / totalCredits) * 100))
  const currentPlan = (userData?.plan || 'free').toLowerCase()

  const handleUpgrade = async (plan) => {
    if (loadingPlan) return
    setLoadingPlan(plan)
    try {
      const data = await createOrder(plan)
      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: data?.order?.amount,
        currency: data?.order?.currency,
        name: 'Veloce AI',
        description: `${data?.plan?.name} Plan`,
        order_id: data?.order?.id,
        handler: async (response) => {
          try {
            await verifyPayment(response)
            const refreshed = await getCurrentUser()
            if (refreshed) dispatch(setUserdata(refreshed))
          } catch (error) {
            console.log(error)
          }
        },
        theme: {
          color: '#6366f1',
        },
      }

      const razorpay = new window.Razorpay(options)
      razorpay.open()
    } catch (error) {
      console.log(error)
    } finally {
      setLoadingPlan('')
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className='fixed inset-0 bg-black/65 backdrop-blur-xs z-40'
          />
          <motion.aside
            role='dialog'
            aria-modal='true'
            aria-label='Billing and plans'
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className='fixed right-0 top-0 z-50 h-dvh w-full max-w-[400px] bg-[#0e1118] border-l border-white/[0.08] shadow-2xl flex flex-col'
          >
            {/* Header */}
            <div className='flex items-center justify-between px-5 py-4 border-b border-white/[0.07] shrink-0'>
              <div>
                <h2 className='text-[16px] font-semibold text-white tracking-tight'>
                  Billing & Credits
                </h2>
                <p className='text-[12.5px] text-slate-400'>
                  Manage your plan and remaining credits
                </p>
              </div>
              <button
                type='button'
                aria-label='Close billing drawer'
                onClick={onClose}
                className='w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer'
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className='flex-1 overflow-y-auto p-5 space-y-5 veloce-scroll'>
              {/* Current Plan Summary */}
              <div className='rounded-2xl bg-gradient-to-br from-white/[0.05] to-white/[0.02] border border-white/[0.09] p-4'>
                <div className='flex justify-between items-start'>
                  <div>
                    <p className='text-[11.5px] font-medium uppercase tracking-wider text-slate-400'>
                      Current Plan
                    </p>
                    <h3 className='text-white text-[20px] font-bold capitalize mt-0.5'>
                      {userData?.plan || 'free'}
                    </h3>
                  </div>
                  <div className='w-9 h-9 rounded-xl bg-amber-500/12 border border-amber-400/25 flex items-center justify-center'>
                    <Crown size={17} className='text-amber-400' />
                  </div>
                </div>

                <div className='mt-5'>
                  <div className='flex justify-between text-[12px] mb-2'>
                    <span className='text-slate-400'>Available Credits</span>
                    <span className='font-semibold text-slate-100 tabular-nums'>
                      {credits} / {totalCredits}
                    </span>
                  </div>

                  <div className='h-2 rounded-full bg-white/[0.08] overflow-hidden'>
                    <div
                      className='h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500'
                      style={{ width: `${usagePercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Plans */}
              <div className='space-y-3.5'>
                <p className='text-[11.5px] font-semibold uppercase tracking-wider text-slate-400 px-0.5'>
                  Upgrade Options
                </p>

                {PLANS.map((plan) => {
                  const isCurrent = currentPlan === plan.id
                  const isBusy = loadingPlan === plan.id

                  return (
                    <div
                      key={plan.id}
                      className={`relative rounded-2xl p-4 border transition-colors ${
                        plan.highlighted
                          ? 'bg-indigo-500/[0.07] border-indigo-400/35 shadow-[0_0_24px_rgba(99,102,241,0.12)]'
                          : 'bg-white/[0.025] border-white/[0.08]'
                      }`}
                    >
                      {plan.highlighted && (
                        <span className='absolute -top-2.5 right-4 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-sm'>
                          <Sparkles size={10} />
                          Popular
                        </span>
                      )}

                      <div className='flex items-baseline justify-between gap-2'>
                        <h3 className='text-[15px] font-semibold text-white'>{plan.name}</h3>
                        <span className='text-[11.5px] font-medium text-indigo-300 bg-indigo-500/12 px-2 py-0.5 rounded-full'>
                          {plan.credits}
                        </span>
                      </div>

                      <div className='mt-2 flex items-baseline gap-1.5'>
                        <span className='text-[26px] font-bold text-white tracking-tight'>
                          {plan.price}
                        </span>
                        <span className='text-[12px] text-slate-400'>one-time</span>
                      </div>

                      <p className='text-[12.5px] text-slate-400 mt-1.5 leading-snug'>
                        {plan.description}
                      </p>

                      <ul className='mt-3.5 space-y-1.5'>
                        {plan.features.map((feat) => (
                          <li key={feat} className='flex items-center gap-2 text-[12.5px] text-slate-300'>
                            <Check size={13} className='text-emerald-400 shrink-0' />
                            {feat}
                          </li>
                        ))}
                      </ul>

                      <button
                        type='button'
                        disabled={Boolean(loadingPlan)}
                        onClick={() => handleUpgrade(plan.id)}
                        className={`mt-4 w-full h-10 rounded-xl text-[13.5px] font-semibold flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${
                          plan.highlighted
                            ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white hover:brightness-110 shadow-[0_2px_14px_rgba(99,102,241,0.3)]'
                            : 'bg-white/[0.08] hover:bg-white/[0.13] text-white border border-white/[0.08]'
                        }`}
                      >
                        {isBusy ? (
                          <>
                            <Loader2 size={15} className='animate-spin' />
                            Opening checkout...
                          </>
                        ) : isCurrent ? (
                          'Buy More Credits'
                        ) : (
                          `Upgrade to ${plan.name.replace(' Plan', '')}`
                        )}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className='px-5 py-3 border-t border-white/[0.06] text-center text-[11.5px] text-slate-400 shrink-0'>
              Secure payments powered by Razorpay
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

export default BillingDrawer
