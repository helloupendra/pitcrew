import { memo, useMemo } from 'react'
import { parseProse, type Block, type Inline } from '../prose'

/**
 * An agent's words, with its Markdown drawn: headings, lists, code, tables. Elements only, never
 * HTML from the text, and a link opens only when it is a plain http(s) address.
 */
export const Prose = memo(function Prose({ text }: { text: string }) {
  const blocks = useMemo(() => parseProse(text), [text])
  return <div className="prose">{blocks.map(block)}</div>
})

function block(b: Block, key: number) {
  switch (b.t) {
    case 'p':
      return <p key={key}>{spans(b.c)}</p>
    case 'h': {
      const Tag = (['h3', 'h4', 'h5'] as const)[b.level - 1]!
      return (
        <Tag key={key} className={`ph ph-${b.level}`}>
          {spans(b.c)}
        </Tag>
      )
    }
    case 'code':
      return (
        <pre key={key} className="code">
          {b.s}
        </pre>
      )
    case 'list':
      return (
        <ul key={key} className="pl">
          {b.items.map((item, i) => (
            <li key={i} className={`pl-${item.depth}`}>
              <span className="pl-m" aria-hidden={item.n ? undefined : 'true'}>
                {item.n ?? '•'}
              </span>
              <span>{spans(item.c)}</span>
            </li>
          ))}
        </ul>
      )
    case 'quote':
      return <blockquote key={key}>{spans(b.c)}</blockquote>
    case 'rule':
      return <hr key={key} />
    case 'table':
      return (
        <div key={key} className="ptw">
          <table>
            <thead>
              <tr>
                {b.head.map((c, i) => (
                  <th key={i}>{spans(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((c, i) => (
                    <td key={i}>{spans(c)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
  }
}

function spans(parts: Inline[]): React.ReactNode {
  return parts.map((p, i) => {
    if (p.t === 'code') return <code key={i}>{p.s}</code>
    if (p.t === 'strong') return <strong key={i}>{spans(p.c)}</strong>
    if (p.t === 'em') return <em key={i}>{spans(p.c)}</em>
    if (p.t === 'link') {
      return (
        <a key={i} href={p.href} target="_blank" rel="noreferrer noopener">
          {p.s}
        </a>
      )
    }
    return p.s
  })
}
