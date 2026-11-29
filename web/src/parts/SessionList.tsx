import { useEffect, useMemo, useRef } from 'react'
import type { Overview, SessionSummary } from '../../../src/core/types'
import { ago, agoShort, STATUS_WORD } from '../format'
import { stepSelection, type SessionGroup } from '../layout'
import { plain } from '../prose'
import { Glyph, useNow } from './ui'

interface Props {
  data: Overview | undefined
  groups: SessionGroup[]
  /** Session ids as listed, top to bottom. */
  order: string[]
  selected: string | undefined
}

/**
 * Every session, most urgent first: waiting for you, working, your turn, then earlier ones.
 * j / k move through it from any page, a / d answer the permission card on screen, and / opens
 * the palette.
 */
export function SessionList({ data, groups, order, selected }: Props) {
  const now = useNow()
  const list = useRef<HTMLElement>(null)
  const names = useMemo(() => new Map((data?.projects ?? []).map((p) => [p.id, p.name])), [data])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.pal-bg')) return
      if (t?.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key === 'j' || e.key === 'k') {
        const next = stepSelection(order, selected, e.key === 'j' ? 1 : -1)
        if (!order.length) return
        e.preventDefault()
        if (next) location.hash = `#/s/${next}`
      } else if (e.key === 'a' || e.key === 'd') {
        // Only the card on screen, and only on a key press: nothing is ever answered by itself.
        const button = document.querySelector<HTMLButtonElement>(`.foot .ask [data-answer="${e.key === 'a' ? 'allow' : 'deny'}"]`)
        if (!button || button.disabled) return
        e.preventDefault()
        button.click()
      } else if (e.key === '/') {
        e.preventDefault()
        window.dispatchEvent(new Event('pitcrew:palette'))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [order, selected])

  // Keep the selected session in view in the list as j / k move through it.
  useEffect(() => {
    list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <nav className="list" ref={list} aria-label="Sessions">
      {!data ? <p className="list-e">Looking for sessions…</p> : !groups.length ? <p className="list-e">No sessions yet.</p> : null}
      {groups.map((g) => (
        <section className={`grp grp-${g.status}`} key={g.status}>
          <h3>
            {g.label}
            <span>{g.sessions.length}</span>
          </h3>
          <ul>
            {g.sessions.map((s) => (
              <Item key={s.id} s={s} project={names.get(s.projectId) ?? ''} now={now} current={s.id === selected} />
            ))}
          </ul>
        </section>
      ))}
    </nav>
  )
}

function Item({ s, project, now, current }: { s: SessionSummary; project: string; now: number; current: boolean }) {
  return (
    <li>
      <a className={`it it-${s.status}`} href={`#/s/${s.id}`} aria-current={current ? 'true' : undefined}>
        <Glyph status={s.status} />
        <span className="it-t">{s.title}</span>
        <span className="it-w" title={ago(s.lastAt, now)}>
          {agoShort(s.lastAt, now)}
        </span>
        <span className="it-s">
          {project ? <b>{project}</b> : null}
          {project ? ' · ' : ''}
          {plain(s.now)}
        </span>
        <span className="sr">{STATUS_WORD[s.status]}</span>
      </a>
    </li>
  )
}
