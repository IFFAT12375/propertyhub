import { Fragment } from 'react'
import { Link } from 'react-router-dom'

// Renders the small subset of Markdown the assistant uses (bold, bullets,
// internal /properties links) without injecting raw HTML.
function renderInline(text, keyPrefix) {
  const parts = text.split(/(\*\*[^*]+\*\*|\/properties\/[a-f\d]{24})/gi)
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={key}>{part.slice(2, -2)}</strong>
    if (/^\/properties\/[a-f\d]{24}$/i.test(part)) return <Link key={key} to={part}>View listing</Link>
    return <Fragment key={key}>{part}</Fragment>
  })
}

export default function FormattedReply({ text }) {
  const blocks = []
  let list = null
  text.split('\n').forEach((rawLine, index) => {
    const line = rawLine.trimEnd()
    const bullet = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/)
    if (bullet) {
      const nested = /^\s{2,}/.test(line)
      if (!list) {
        list = []
        blocks.push({ type: 'list', items: list })
      }
      list.push({ text: bullet[1], nested, key: index })
      return
    }
    list = null
    if (line.trim()) blocks.push({ type: 'paragraph', text: line.replace(/^#+\s*/, ''), key: index })
  })

  return blocks.map((block, index) => block.type === 'list'
    ? (
        <ul key={`list-${index}`}>
          {block.items.map((item) => (
            <li key={item.key} className={item.nested ? 'assistant__nested' : undefined}>
              {renderInline(item.text, item.key)}
            </li>
          ))}
        </ul>
      )
    : <p key={block.key}>{renderInline(block.text, block.key)}</p>)
}
