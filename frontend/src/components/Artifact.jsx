import { Check, Code2, Copy, Eye, PanelRightClose, PanelRightOpen, X } from 'lucide-react'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { AnimatePresence, easeInOut, motion } from 'motion/react'
import Editor from '@monaco-editor/react'

function Artifact() {
  const [collapsed, setCollapsed] = useState(false)
  const { artifacts } = useSelector((state) => state.message)
  const [tab, setTab] = useState('code')
  const [activeFile, setActiveFile] = useState(0)
  const [copied, setCopied] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  if (!artifacts || artifacts.length === 0) return null

  const currentArtifact = artifacts[0]
  const files = currentArtifact?.files || []
  const file = files[activeFile] || files[0]
  const htmlFile = files.find((f) => f.name == 'index.html')
  const cssFile = files.find((f) => f.name == 'style.css')
  const jsFile = files.find((f) => f.name == 'script.js')

  const canPreview = Boolean(htmlFile)

  const previewDoc = `
  <!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
     ${cssFile?.content || ''}
    </style>
</head>
<body>
 ${htmlFile?.content || ''}
<script>
    ${jsFile?.content || ''}
</script>
</body>
</html>`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(file?.content || '')
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard API unavailable
    }
  }

  const detectLanguage = (fileName = '') => {
    const name = fileName.toLowerCase()
    if (name.endsWith('.html')) return 'html'
    if (name.endsWith('.css')) return 'css'
    if (name.endsWith('.js') || name.endsWith('.jsx')) return 'javascript'
    if (name.endsWith('.ts') || name.endsWith('.tsx')) return 'typescript'
    if (name.endsWith('.json')) return 'json'
    if (name.endsWith('.py')) return 'python'
    if (name.endsWith('.java')) return 'java'
    if (name.endsWith('.cpp')) return 'cpp'
    if (name.endsWith('.c')) return 'c'
    return 'plaintext'
  }

  const renderPanelContent = (onClose) => {
    if (collapsed && !onClose) {
      return (
        <div className='hidden lg:flex h-full bg-[#0c0f16] flex-col items-center py-3.5 gap-3 shrink-0'>
          <button
            type='button'
            aria-label='Expand artifact panel'
            title='Expand artifact panel'
            onClick={() => setCollapsed(false)}
            className='flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors duration-150 cursor-pointer shrink-0'
          >
            <PanelRightOpen size={16} />
          </button>
          <div className='flex items-center gap-2 flex-1 min-w-0'>
            <div
              className='text-[10.5px] font-semibold text-slate-400 tracking-widest uppercase whitespace-nowrap'
              style={{
                writingMode: 'vertical-lr',
                transform: 'rotate(180deg)',
              }}
            >
              {currentArtifact?.title || 'Artifact'}
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className='flex flex-col h-full bg-[#0c0f16]'>
        {/* Panel Header */}
        <div className='h-14 px-3.5 border-b border-white/[0.07] flex items-center gap-2.5 shrink-0'>
          <button
            type='button'
            aria-label={onClose ? 'Close artifact panel' : 'Collapse artifact panel'}
            title={onClose ? 'Close artifact panel' : 'Collapse artifact panel'}
            onClick={onClose ?? (() => setCollapsed(true))}
            className='flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors duration-150 cursor-pointer shrink-0'
          >
            {onClose ? <X size={16} /> : <PanelRightClose size={16} />}
          </button>

          <div className='flex items-center gap-2 flex-1 min-w-0'>
            <div className='flex items-center justify-center w-6 h-6 rounded-md bg-indigo-500/12 border border-indigo-400/20 shrink-0'>
              <Code2 className='text-indigo-300' size={12} />
            </div>
            <div className='text-[13px] font-semibold text-slate-100 truncate'>
              {currentArtifact?.title || 'Generated Code'}
            </div>
          </div>

          <button
            type='button'
            onClick={handleCopy}
            aria-label={copied ? 'Copied code' : 'Copy file content'}
            title='Copy file content'
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11.5px] font-medium rounded-lg transition-colors duration-150 cursor-pointer shrink-0 ${
              copied
                ? 'text-emerald-300 bg-emerald-500/10'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span className='hidden sm:inline'>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {canPreview && (
            <div className='flex items-center gap-0.5 bg-white/[0.04] border border-white/[0.07] p-0.5 rounded-lg shrink-0'>
              <button
                type='button'
                onClick={() => setTab('code')}
                className={`flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                  tab === 'code'
                    ? 'bg-indigo-500 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Code2 size={12} /> Code
              </button>
              <button
                type='button'
                onClick={() => setTab('preview')}
                className={`flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                  tab === 'preview'
                    ? 'bg-indigo-500 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Eye size={12} /> Preview
              </button>
            </div>
          )}
        </div>

        {/* File Tabs */}
        {tab === 'code' && files.length > 0 && (
          <div className='flex border-b border-white/[0.07] overflow-x-auto no-scrollbar shrink-0 bg-[#0a0d13]'>
            {files.map((f, index) => {
              const isSelected = (files[activeFile] ? activeFile : 0) === index
              return (
                <button
                  key={`${f?.name}-${index}`}
                  type='button'
                  onClick={() => setActiveFile(index)}
                  className={`px-3.5 py-2.5 text-[12px] font-medium font-mono whitespace-nowrap transition-colors duration-150 border-r border-white/[0.05] relative cursor-pointer ${
                    isSelected
                      ? 'text-indigo-300 bg-white/[0.02]'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.02]'
                  }`}
                >
                  {f?.name}
                  {isSelected && (
                    <div className='absolute bottom-0 left-0 right-0 h-[2px] bg-indigo-500 rounded-t-full' />
                  )}
                </button>
              )
            })}
          </div>
        )}

        {/* Content Body */}
        <div className='flex-1 overflow-hidden'>
          {tab === 'preview' && canPreview ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              className='w-full h-full bg-white'
            >
              <iframe
                title='preview'
                srcDoc={previewDoc}
                sandbox='allow-scripts'
                className='w-full h-full bg-white border-0'
              />
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              className='w-full h-full'
            >
              <Editor
                theme='vs-dark'
                language={detectLanguage(file?.name)}
                value={file?.content}
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontSize: 13,
                  wordWrap: 'on',
                  automaticLayout: true,
                  scrollBeyondLastLine: false,
                  padding: { top: 16 },
                  lineNumbers: 'on',
                  renderLineHighlight: 'none',
                }}
              />
            </motion.div>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <button
        type='button'
        onClick={() => setMobileOpen(true)}
        className='lg:hidden fixed bottom-[152px] sm:bottom-32 right-4 z-30 flex items-center gap-2 px-3.5 py-2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-600 hover:brightness-110 text-white text-[12px] font-semibold shadow-lg shadow-indigo-950/60 border border-white/15 cursor-pointer transition-all duration-150'
      >
        <Code2 size={14} />
        View Code
      </button>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className='lg:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-xs'
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className='lg:hidden fixed inset-y-0 right-0 z-50 w-[92vw] max-w-[480px] border-l border-white/[0.08] overflow-hidden shadow-2xl'
            >
              {renderPanelContent(() => setMobileOpen(false))}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <motion.aside
        aria-label='Code artifact viewer'
        initial={{ width: 460 }}
        animate={{ width: collapsed ? 52 : 460 }}
        transition={{ duration: 0.25, ease: easeInOut }}
        className='hidden lg:flex h-dvh border-l border-white/[0.07] flex-col overflow-hidden shrink-0'
      >
        {renderPanelContent(null)}
      </motion.aside>
    </>
  )
}

export default Artifact
