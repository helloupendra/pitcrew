import { useEffect, useState } from 'react'
import type { PlanItem, SessionStatus } from '../../../src/core/types'
import { STATUS_WORD, tilde } from '../format'

/** The shape that goes with a status word: a solid dot (waiting), moving marks (working), a ring (your turn), a small dot (idle). */
export function Glyph({ status }: { status: SessionStatus }) {
  if (status === 'working') {
    return (
      <span className="g g-working" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    )
  }
  return <span className={`g g-${status}`} aria-hidden="true" />
}

/** A status is always a word; the shape only helps the eye. */
export function Status({ status }: { status: SessionStatus }) {
  return (
    <span className={`status status-${status}`}>
      <Glyph status={status} />
      {STATUS_WORD[status]}
    </span>
  )
}

/** The current time, ticking, so "12s ago" stays true without new data. */
export function useNow(everyMs = 5_000): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(t)
  }, [everyMs])
  return now
}

export function Plan({ items }: { items: PlanItem[] }) {
  return (
    <ol className="plan">
      {items.map((p, i) => (
        <li key={i} className={`plan-${p.status}`}>
          <span className="plan-m" aria-hidden="true" />
          <span>
            {p.text}
            {p.status === 'in_progress' ? <span className="sr"> (in progress)</span> : p.status === 'completed' ? <span className="sr"> (done)</span> : null}
          </span>
        </li>
      ))}
    </ol>
  )
}

export function Changes({ added, removed }: { added?: number; removed?: number }) {
  if (!added && !removed) return null
  return (
    <span className="chg">
      {added ? <span className="plus">+{added}</span> : null}
      {removed ? <span className="minus">−{removed}</span> : null}
    </span>
  )
}

/** "3 of 5" with one segment per plan step: how far through its own plan the agent is. */
export function PlanProgress({ items }: { items: PlanItem[] }) {
  const done = items.filter((p) => p.status === 'completed').length
  return (
    <span className="prog" title={items.find((p) => p.status === 'in_progress')?.text}>
      <span className="seg" aria-hidden="true">
        {items.map((p, i) => (
          <i key={i} className={p.status === 'completed' ? 'd' : p.status === 'in_progress' ? 'c' : undefined} />
        ))}
      </span>
      {done} of {items.length}
    </span>
  )
}

/** Seven small bars: sessions active on each of the last seven days, today last. */
export function Activity({ days, now }: { days: number[]; now: number }) {
  const max = Math.max(1, ...days)
  const label = (i: number) => {
    const d = new Date(now)
    d.setDate(d.getDate() - (days.length - 1 - i))
    const day = i === days.length - 1 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
    return `${day}: ${days[i]} ${days[i] === 1 ? 'session' : 'sessions'}`
  }
  return (
    <span className="act" role="img" aria-label={`Sessions per day, last 7 days: ${days.join(', ')}`}>
      {days.map((n, i) => (
        <i
          key={i}
          className={!n ? 'o' : i === days.length - 1 ? 't' : undefined}
          style={n ? { height: `${Math.max(22, (n / max) * 100)}%` } : undefined}
          title={label(i)}
        />
      ))}
    </span>
  )
}

/** A page that is still being asked for: the empty sheet, so the frame does not jump when it arrives. */
export function Loading({ text = 'Loading…' }: { text?: string }) {
  return (
    <div className="page">
      <p className="muted pad">{text}</p>
    </div>
  )
}

export function Message({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="message">
      <h2>{title}</h2>
      {children}
    </div>
  )
}

/** Nothing to show yet: where Pitcrew looked, and how to see something. */
export function NoSessions({ root }: { root: string }) {
  return (
    <div className="page">
      <Message title="No sessions yet">
        <p>
          Nothing found in <code>{tilde(root)}</code>. Start Claude Code in any project and its session shows up here by itself.
        </p>
        <p className="muted">
          Want to look around first? Run <code>npx pitcrew-cli --demo</code>.
        </p>
      </Message>
    </div>
  )
}

const ICONS = {
  /** Sessions: lines of a conversation. */
  sessions: <path d="M2.5 4h11M2.5 8h11M2.5 12h7" />,
  /** The pit wall: a row of screens. */
  wall: (
    <>
      <rect x="2" y="2.5" width="5" height="4.5" rx="1" />
      <rect x="9" y="2.5" width="5" height="4.5" rx="1" />
      <rect x="2" y="9" width="5" height="4.5" rx="1" />
      <rect x="9" y="9" width="5" height="4.5" rx="1" />
    </>
  ),
  /** The pit lane: boxes side by side. */
  lane: (
    <>
      <path d="M2 13.5V6l3-2.5L8 6v7.5" />
      <path d="M8 13.5V6l3-2.5L14 6v7.5" />
      <path d="M1.5 13.5h13" />
    </>
  ),
  /** The crew: two people. */
  crew: (
    <>
      <circle cx="6" cy="5.5" r="2.3" />
      <path d="M1.8 13.2c.4-2.4 2-3.7 4.2-3.7s3.8 1.3 4.2 3.7" />
      <path d="M10.6 3.5a2.3 2.3 0 0 1 0 4.2M12.2 9.9c1.1.6 1.8 1.7 2 3.3" />
    </>
  ),
  search: (
    <>
      <circle cx="7" cy="7" r="4.4" />
      <path d="m10.4 10.4 3.1 3.1" />
    </>
  ),
  bell: (
    <>
      <path d="M4 11V7.2a4 4 0 0 1 8 0V11l1.2 1.4H2.8z" />
      <path d="M6.6 14.2h2.8" />
    </>
  ),
  /** Half a disc: the theme switch. */
  theme: (
    <>
      <circle cx="8" cy="8" r="5.6" />
      <path d="M8 2.4a5.6 5.6 0 0 1 0 11.2z" fill="currentColor" stroke="none" />
    </>
  ),
  /** An eye: this page only watches. */
  watch: (
    <>
      <path d="M1.5 8S4 3.6 8 3.6 14.5 8 14.5 8 12 12.4 8 12.4 1.5 8 1.5 8z" />
      <circle cx="8" cy="8" r="1.9" />
    </>
  ),
  back: <path d="M9.5 3.5 5 8l4.5 4.5" />,
} as const

/** A small line drawing, 16 px, in the colour of the text around it. Always next to a word or an aria-label. */
export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="ic" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}

/** The small Pitcrew mark: two solid squares on a diagonal, two faint ones. */
export function Mark() {
  return (
    <svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
      <rect width="6" height="6" rx="1" />
      <rect x="8" y="8" width="6" height="6" rx="1" />
      <rect x="8" width="6" height="6" rx="1" opacity=".3" />
      <rect y="8" width="6" height="6" rx="1" opacity=".3" />
    </svg>
  )
}
