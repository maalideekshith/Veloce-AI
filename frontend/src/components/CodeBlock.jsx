import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'

function CodeBlock({ language, value }) {
  return (
    <SyntaxHighlighter
      language={language}
      style={oneDark}
      wrapLongLines
      showLineNumbers
      customStyle={{
        margin: 0,
        padding: '16px',
        background: '#0b0e14',
        fontSize: '13px',
        lineHeight: '1.6',
        fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      }}
      lineNumberStyle={{
        color: '#475569',
        minWidth: '2.25em',
        paddingRight: '1em',
        userSelect: 'none',
      }}
    >
      {value}
    </SyntaxHighlighter>
  )
}

export default CodeBlock
