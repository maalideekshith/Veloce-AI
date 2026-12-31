import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

const THINKING_LABELS = ['Thinking', 'Analyzing', 'Reasoning', 'Generating']

function LoadingAnimation() {
  const [labelIndex, setLabelIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setLabelIndex((prev) => (prev + 1) % THINKING_LABELS.length)
    }, 1800)
    return () => clearInterval(interval)
  }, [])

  const label = THINKING_LABELS[labelIndex]

  return (
    <div className='flex items-center gap-3 py-1' role='status' aria-live='polite'>
      <div className='relative w-7 h-7 flex items-center justify-center shrink-0'>
        {[0, 0.45, 0.9].map((delay, i) => (
          <motion.div
            key={i}
            className='absolute inset-0 rounded-full border border-indigo-400/35'
            initial={{ scale: 0.35, opacity: 0.6 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{
              duration: 1.8,
              repeat: Infinity,
              delay,
              ease: 'easeOut',
            }}
          />
        ))}

        <motion.span
          className='w-2.5 h-2.5 rounded-full bg-gradient-to-br from-indigo-300 to-violet-400'
          style={{ boxShadow: '0 0 14px rgba(129,140,248,0.65)' }}
          animate={{ scale: [1, 1.25, 1] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <div className='flex overflow-hidden'>
        <AnimatePresence mode='wait'>
          <motion.div
            key={label}
            className='flex'
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {label.split('').map((ch, i) => (
              <motion.span
                key={i}
                className='text-[13px] font-medium tracking-wide text-slate-300'
                animate={{ opacity: [0.35, 1, 0.35] }}
                transition={{
                  duration: 1.4,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: i * 0.06,
                }}
              >
                {ch}
              </motion.span>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

export default LoadingAnimation
