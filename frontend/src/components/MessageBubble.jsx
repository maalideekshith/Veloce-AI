import { Check, Copy, ExternalLink, X } from 'lucide-react'
import React, { Suspense, useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import BrandLogo from './BrandLogo'

const LazyCodeBlock = React.lazy(() => import('./CodeBlock'))

function MessageBubble({ role, content, images = [] }) {
  const isUser = role === 'user'
  const [lightBox, setLightBox] = useState(null)
  const [copiedCode, setCopiedCode] = useState('')

  useEffect(() => {
    if (!lightBox) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightBox(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightBox])

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
      setTimeout(() => setCopiedCode(''), 2000)
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start items-start'}`}>
      {!isUser && <BrandLogo size={26} className='mt-0.5' />}

      <div
        className={`min-w-0 break-words leading-relaxed ${
          isUser
            ? 'max-w-[88%] sm:max-w-[78%] px-4 py-2.5 rounded-2xl rounded-tr-sm bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_4px_18px_rgba(79,70,229,0.22)] text-[14px]'
            : 'flex-1 text-slate-200 text-[14.5px] pt-0.5'
        }`}
      >
        {images.length > 0 && (
          <div className='flex flex-wrap gap-2.5 mb-3'>
            {images.map((img, i) => (
              <button
                key={i}
                type='button'
                aria-label={`Open image ${i + 1}`}
                onClick={() => setLightBox(img)}
                className='rounded-xl overflow-hidden border border-white/10 hover:border-indigo-400/50 transition-colors cursor-zoom-in'
              >
                <img
                  src={img}
                  alt={`Attachment ${i + 1}`}
                  loading='lazy'
                  onError={(e) => e.currentTarget.closest('button')?.remove()}
                  className='w-40 h-28 object-cover hover:scale-[1.03] transition-transform duration-200'
                />
              </button>
            ))}
          </div>
        )}

        <Markdown
          remarkPlugins={[remarkGfm]}
          components={{
            h1: ({ children }) => (
              <h1 className='text-[21px] font-bold text-white tracking-tight mt-5 mb-2.5 first:mt-0'>
                {children}
              </h1>
            ),
            h2: ({ children }) => (
              <h2 className='text-[18px] font-semibold text-white tracking-tight mt-4 mb-2 first:mt-0'>
                {children}
              </h2>
            ),
            h3: ({ children }) => (
              <h3 className='text-[15.5px] font-semibold text-slate-100 mt-3.5 mb-1.5 first:mt-0'>
                {children}
              </h3>
            ),
            p: ({ children }) => (
              <p className='mb-3 last:mb-0 whitespace-pre-wrap break-words'>{children}</p>
            ),
            strong: ({ children }) => (
              <strong className='font-semibold text-white'>{children}</strong>
            ),
            ul: ({ children }) => (
              <ul className='list-disc pl-5 space-y-1.5 my-2.5 marker:text-indigo-400'>
                {children}
              </ul>
            ),
            ol: ({ children }) => (
              <ol className='list-decimal pl-5 space-y-1.5 my-2.5 marker:text-indigo-400'>
                {children}
              </ol>
            ),
            blockquote: ({ children }) => (
              <blockquote className='border-l-2 border-indigo-400/60 bg-indigo-500/[0.06] pl-4 pr-3 py-2 my-3 rounded-r-lg text-slate-300 italic'>
                {children}
              </blockquote>
            ),
            hr: () => <hr className='my-5 border-white/[0.08]' />,
            table: ({ children }) => (
              <div className='overflow-x-auto my-4 rounded-xl border border-white/[0.09] veloce-scroll'>
                <table className='min-w-full text-[13px] border-collapse'>{children}</table>
              </div>
            ),
            thead: ({ children }) => (
              <thead className='bg-white/[0.05] text-slate-100'>{children}</thead>
            ),
            tr: ({ children }) => (
              <tr className='border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.02]'>
                {children}
              </tr>
            ),
            th: ({ children }) => (
              <th className='px-3.5 py-2.5 text-left font-semibold whitespace-nowrap'>
                {children}
              </th>
            ),
            td: ({ children }) => (
              <td className='px-3.5 py-2.5 text-slate-300'>{children}</td>
            ),
            a: ({ href, children }) => (
              <a
                href={href}
                target='_blank'
                rel='noreferrer'
                className='text-indigo-300 hover:text-indigo-200 underline underline-offset-2 decoration-indigo-400/50 inline-flex items-center gap-1'
              >
                {children}
                <ExternalLink size={12} />
              </a>
            ),
            code: ({ className, children }) => {
              const raw = String(children).replace(/\n$/, '')
              const isBlock = Boolean(className) || String(children).includes('\n')

              if (!isBlock) {
                return (
                  <code className='px-1.5 py-0.5 rounded-md bg-white/[0.09] text-indigo-200 text-[0.88em] font-mono'>
                    {raw}
                  </code>
                )
              }

              const language = (className || 'language-plaintext').replace('language-', '')
              const isCopied = copiedCode === raw

              return (
                <div className='my-4 overflow-hidden rounded-xl border border-white/[0.09] bg-[#0b0e14]'>
                  <div className='flex items-center justify-between bg-[#141822] border-b border-white/[0.07] px-3.5 py-2'>
                    <span className='uppercase text-[11px] font-semibold tracking-wider text-slate-400 font-mono'>
                      {language || 'code'}
                    </span>
                    <button
                      type='button'
                      onClick={() => copyCode(raw)}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                        isCopied
                          ? 'text-emerald-300 bg-emerald-500/10'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
                      }`}
                    >
                      {isCopied ? (
                        <>
                          <Check size={13} />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy size={13} />
                          Copy
                        </>
                      )}
                    </button>
                  </div>

                  <Suspense
                    fallback={
                      <pre className='p-4 text-[13px] font-mono text-slate-300 overflow-x-auto leading-relaxed'>
                        <code>{raw}</code>
                      </pre>
                    }
                  >
                    <LazyCodeBlock language={language} value={raw} />
                  </Suspense>
                </div>
              )
            },
            img: ({ src, alt }) => {
              if (!src) return null
              return (
                <img
                  src={src}
                  alt={alt || 'Generated image'}
                  onClick={() => setLightBox(src)}
                  loading='lazy'
                  onError={(e) => e.currentTarget.remove()}
                  className='w-44 h-32 rounded-xl object-cover border border-white/10 cursor-zoom-in hover:opacity-90 transition my-2'
                />
              )
            },
          }}
        >
          {content}
        </Markdown>
      </div>

      {lightBox && (
        <div
          role='dialog'
          aria-modal='true'
          aria-label='Image preview'
          onClick={() => setLightBox(null)}
          className='fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6'
        >
          <button
            type='button'
            aria-label='Close image preview'
            onClick={() => setLightBox(null)}
            className='absolute top-4 right-4 text-slate-200 hover:text-white bg-white/10 hover:bg-white/20 rounded-full p-2 transition-colors cursor-pointer'
          >
            <X size={20} />
          </button>
          <img
            src={lightBox}
            alt='Full preview'
            onClick={(e) => e.stopPropagation()}
            className='max-w-[92vw] max-h-[85vh] rounded-2xl border border-white/10 shadow-2xl object-contain'
          />
        </div>
      )}
    </div>
  )
}

export default MessageBubble
