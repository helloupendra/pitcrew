import type { Overview, SessionStatus, SessionSummary } from '../../src/core/types'

/**
 * The page's layout rules that are plain logic, kept apart from React and the DOM so they can be
 * tested: how the session list is grouped and ordered, how j / k move through it, and which
 * element scrolls a conversation.
 */

/** Below this width the page is one pane: the list, then the session with a back link. */
export const ONE_PANE = '(max-width: 759px)'

/** The list's groups, most urgent first; idle sessions are "Earlier". */
export const GROUPS: readonly (readonly [SessionStatus, string])[] = [
  ['waiting', 'Waiting for you'],
  ['working', 'Working'],
  ['your-turn', 'Your turn'],
  ['idle', 'Earlier'],
]

export interface SessionGroup {
  status: SessionStatus
  label: string
  sessions: SessionSummary[]
}

/** Every session the overview knows, in the list's groups; a group with nothing in it is left out. */
export function groupSessions(data: Pick<Overview, 'live' | 'earlier'> | undefined): SessionGroup[] {
  if (!data) return []
  // A session Pitcrew starts running moves from "earlier" to a live status, so the group comes from the status.
  const all = [...data.live, ...data.earlier]
  return GROUPS.map(([status, label]) => ({ status, label, sessions: all.filter((s) => s.status === status) })).filter((g) => g.sessions.length)
}

/** Session ids in the order the list shows them: what j / k walk through, and the first is the most urgent. */
export function sessionOrder(groups: SessionGroup[]): string[] {
  return groups.flatMap((g) => g.sessions.map((s) => s.id))
}

/**
 * The session shown when the address names none (a wide screen always shows one): the one already
 * shown while it is still listed, else the most urgent. So a session that starts waiting somewhere
 * else does not take the pane away from the one you are reading, or from the message you are typing.
 */
export function keepSelection(shown: string | undefined, order: string[]): string | undefined {
  return shown !== undefined && order.includes(shown) ? shown : order[0]
}

/**
 * The session j (+1) or k (−1) moves to. It stops at both ends, and with nothing selected (or a
 * session that is not in the list) it starts at the top. Undefined means: stay where you are.
 */
export function stepSelection(order: string[], selected: string | undefined, delta: 1 | -1): string | undefined {
  if (!order.length) return undefined
  const at = selected === undefined ? -1 : order.indexOf(selected)
  const next = at < 0 ? order[0] : order[Math.min(order.length - 1, Math.max(0, at + delta))]
  return next === selected ? undefined : next
}

/**
 * Which element scrolls a conversation: its own pane on a wide screen, the page on a phone.
 * Before the pane exists there is nothing to scroll. It must never fall back to the page then:
 * on a wide screen the page does not scroll, and moving it pushes every pane out of the window.
 */
export function conversationScroller<T>(pane: T | null | undefined, paneScrolls: (pane: T) => boolean, page: T): T | undefined {
  if (!pane) return undefined
  return paneScrolls(pane) ? pane : page
}

/** True when a scroller is within `slack` pixels of its end, so new steps should keep it at the latest. */
export function nearEnd(box: { scrollHeight: number; scrollTop: number; clientHeight: number }, slack: number): boolean {
  return box.scrollHeight - (box.scrollTop + box.clientHeight) < slack
}
