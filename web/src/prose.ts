/**
 * Reads the Markdown an agent writes into blocks the page can draw: paragraphs, headings, lists,
 * code, quotes and tables, with code, bold and links inside a line. It is deliberately modest.
 * Anything it does not know stays as the text it was, and nothing here ever becomes HTML: the page
 * builds elements from these blocks, so a session's text cannot inject markup.
 */

export type Inline = { t: 'text'; s: string } | { t: 'code'; s: string } | { t: 'strong'; c: Inline[] } | { t: 'em'; c: Inline[] } | { t: 'link'; s: string; href: string }

export interface ListItem {
  /** How far in it sits: 0 for the list itself, 1 for a list inside an item, up to 3. */
  depth: number
  /** "1." for a numbered item, as written; absent for a bullet. */
  n?: string
  c: Inline[]
}

export type Block =
  | { t: 'p'; c: Inline[] }
  | { t: 'h'; level: 1 | 2 | 3; c: Inline[] }
  | { t: 'code'; s: string; lang?: string }
  | { t: 'list'; items: ListItem[] }
  | { t: 'quote'; c: Inline[] }
  | { t: 'rule' }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] }

const FENCE = /^\s*(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/
const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/
const ITEM = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/
const QUOTE = /^\s*>\s?(.*)$/
const ROW = /^\s*\|.*\|\s*$/
const DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/

export function parseProse(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const out: Block[] = []
  let para: string[] = []
  const flush = () => {
    if (para.length) out.push({ t: 'p', c: inline(para.join('\n')) })
    para = []
  }

  let i = 0
  while (i < lines.length) {
    const line = lines[i]!

    const fence = FENCE.exec(line)
    if (fence) {
      flush()
      const mark = fence[1]!
      const body: string[] = []
      i++
      // A reply cut short may never close its fence: the rest is code.
      while (i < lines.length && !closes(lines[i]!, mark)) body.push(lines[i++]!)
      i++
      out.push({ t: 'code', s: body.join('\n'), ...(fence[2] ? { lang: fence[2] } : {}) })
      continue
    }
    if (!line.trim()) {
      flush()
      i++
      continue
    }
    const heading = HEADING.exec(line)
    if (heading) {
      flush()
      out.push({ t: 'h', level: Math.min(3, heading[1]!.length) as 1 | 2 | 3, c: inline(heading[2]!) })
      i++
      continue
    }
    if (RULE.test(line)) {
      flush()
      out.push({ t: 'rule' })
      i++
      continue
    }
    if (ROW.test(line) && DIVIDER.test(lines[i + 1] ?? '') && (lines[i + 1] ?? '').includes('-')) {
      flush()
      const head = cells(line)
      const rows: Inline[][][] = []
      i += 2
      while (i < lines.length && ROW.test(lines[i]!)) rows.push(cells(lines[i++]!))
      out.push({ t: 'table', head, rows })
      continue
    }
    if (ITEM.test(line)) {
      flush()
      const [items, next] = list(lines, i)
      out.push({ t: 'list', items })
      i = next
      continue
    }
    if (QUOTE.test(line)) {
      flush()
      const body: string[] = []
      while (i < lines.length && QUOTE.test(lines[i]!)) body.push(QUOTE.exec(lines[i++]!)![1]!)
      out.push({ t: 'quote', c: inline(body.join('\n')) })
      continue
    }
    para.push(line)
    i++
  }
  flush()
  return out
}

function closes(line: string, mark: string): boolean {
  const t = line.trim()
  return t.length >= mark.length && t === mark[0]!.repeat(t.length)
}

/** The items of a list starting at `from`, and the line after it. */
function list(lines: string[], from: number): [ListItem[], number] {
  const items: { depth: number; n?: string; text: string[] }[] = []
  const base = ITEM.exec(lines[from]!)![1]!.length
  let i = from
  while (i < lines.length) {
    const line = lines[i]!
    if (FENCE.test(line)) break
    const item = ITEM.exec(line)
    if (item) {
      const marker = item[2]!
      items.push({ depth: Math.max(0, Math.min(3, Math.floor((item[1]!.length - base) / 2))), ...(/\d/.test(marker) ? { n: marker } : {}), text: [item[3]!] })
      i++
      continue
    }
    if (!line.trim()) {
      // A blank line ends the list unless the list goes on after it.
      const next = lines[i + 1] ?? ''
      if (ITEM.test(next) || (/^\s{2,}\S/.test(next) && !FENCE.test(next))) {
        i++
        continue
      }
      break
    }
    // An indented line belongs to the item above it; anything else starts something new.
    if (!/^\s{2,}\S/.test(line)) break
    items[items.length - 1]!.text.push(line.trim())
    i++
  }
  return [items.map(({ text, ...rest }) => ({ ...rest, c: inline(text.join('\n')) })), i]
}

function cells(row: string): Inline[][] {
  const inner = row.trim().replace(/^\|/, '').replace(/\|$/, '')
  // A pipe inside `code` or written as \| is part of the cell.
  const parts: string[] = []
  let cell = ''
  let code = false
  for (let k = 0; k < inner.length; k++) {
    const ch = inner[k]!
    if (ch === '\\' && inner[k + 1] === '|') {
      cell += '|'
      k++
    } else if (ch === '`') {
      code = !code
      cell += ch
    } else if (ch === '|' && !code) {
      parts.push(cell)
      cell = ''
    } else cell += ch
  }
  parts.push(cell)
  return parts.map((p) => inline(p.trim()))
}

/*
 * `code` (any number of backticks), **bold**, [words](http link), or *emphasis*.
 * Bold must hug its words, so "2 ** 3" stays as it is. Emphasis is stricter still, because a lone
 * star is usually something else (a glob, a pointer, a product): it must start a word, hold words
 * and no star, and end one.
 */
const INLINE =
  /(`+)(?!`)([\s\S]*?[^`])\1(?!`)|\*\*(?=[^\s*])([\s\S]*?[^\s*])\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(^|[\s(\["'])\*(?=[A-Za-z0-9])([^*\n]*?[A-Za-z0-9.!?)])\*(?![A-Za-z0-9*])/g

export function inline(text: string): Inline[] {
  const out: Inline[] = []
  const say = (s: string) => {
    const prev = out[out.length - 1]
    if (prev?.t === 'text') prev.s += s
    else if (s) out.push({ t: 'text', s })
  }
  let last = 0
  for (const m of text.matchAll(INLINE)) {
    say(text.slice(last, m.index))
    if (m[1] !== undefined) out.push({ t: 'code', s: m[2]!.replace(/^ (.+) $/, '$1') })
    else if (m[3] !== undefined) out.push({ t: 'strong', c: inline(m[3]) })
    else if (m[4] !== undefined) out.push({ t: 'link', s: m[4], href: m[5]! })
    else {
      // The character before the star is in the match only to be checked; it goes back as text.
      say(m[6] ?? '')
      out.push({ t: 'em', c: inline(m[7]!) })
    }
    last = m.index + m[0].length
  }
  say(text.slice(last))
  return out
}

/**
 * The same words without their Markdown marks, for a one-line summary ("Finished: …") where
 * `code` and **bold** would only be noise.
 */
export function plain(text: string): string {
  return flat(inline(text)).replace(/(^|\s)#{1,6}\s+(?=\S)/g, '$1')
}

function flat(parts: Inline[]): string {
  return parts.map((p) => (p.t === 'strong' || p.t === 'em' ? flat(p.c) : p.s)).join('')
}
