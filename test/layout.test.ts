import { describe, expect, it } from 'vitest'
import type { SessionStatus, SessionSummary } from '../src/core/types.js'
import { agoShort } from '../web/src/format.js'
import { conversationScroller, groupSessions, nearEnd, sessionOrder, stepSelection } from '../web/src/layout.js'

const session = (id: string, status: SessionStatus): SessionSummary => ({ id, projectId: 'p', title: id, status, now: '', lastAt: '2026-01-01T00:00:00Z', sizeBytes: 0 })

describe('the session list', () => {
  const live = [session('w1', 'working'), session('q1', 'waiting'), session('y1', 'your-turn'), session('q2', 'waiting')]
  const earlier = [session('i1', 'idle'), session('i2', 'idle')]

  it('groups sessions most urgent first, whatever order they arrive in', () => {
    const groups = groupSessions({ live, earlier })
    expect(groups.map((g) => [g.label, g.sessions.map((s) => s.id)])).toEqual([
      ['Waiting for you', ['q1', 'q2']],
      ['Working', ['w1']],
      ['Your turn', ['y1']],
      ['Earlier', ['i1', 'i2']],
    ])
    expect(sessionOrder(groups)).toEqual(['q1', 'q2', 'w1', 'y1', 'i1', 'i2'])
  })

  it('leaves out a group with nothing in it, and is empty before the overview arrives', () => {
    expect(groupSessions({ live: [session('w1', 'working')], earlier: [] }).map((g) => g.status)).toEqual(['working'])
    expect(groupSessions(undefined)).toEqual([])
  })

  it('moves an earlier session that Pitcrew started running into its live group', () => {
    const groups = groupSessions({ live: [], earlier: [session('i1', 'idle'), session('i2', 'waiting')] })
    expect(groups.map((g) => [g.status, g.sessions.map((s) => s.id)])).toEqual([
      ['waiting', ['i2']],
      ['idle', ['i1']],
    ])
  })

  it('moves with j and k, and stops at both ends', () => {
    const order = ['a', 'b', 'c']
    expect(stepSelection(order, 'a', 1)).toBe('b')
    expect(stepSelection(order, 'b', -1)).toBe('a')
    expect(stepSelection(order, 'c', 1)).toBeUndefined()
    expect(stepSelection(order, 'a', -1)).toBeUndefined()
  })

  it('starts at the top when nothing in the list is selected', () => {
    expect(stepSelection(['a', 'b'], undefined, 1)).toBe('a')
    expect(stepSelection(['a', 'b'], undefined, -1)).toBe('a')
    expect(stepSelection(['a', 'b'], 'gone', 1)).toBe('a')
    expect(stepSelection([], undefined, 1)).toBeUndefined()
  })

  it('says how old a session is in a few characters', () => {
    const now = Date.parse('2026-03-10T12:00:00Z')
    const before = (ms: number) => new Date(now - ms).toISOString()
    expect(agoShort(before(3_000), now)).toBe('now')
    expect(agoShort(before(40_000), now)).toBe('40s')
    expect(agoShort(before(2 * 60_000), now)).toBe('2m')
    expect(agoShort(before(3 * 3_600_000), now)).toBe('3h')
    expect(agoShort(before(2 * 86_400_000), now)).toBe('2d')
    expect(agoShort(before(30 * 86_400_000), now)).toMatch(/Feb/)
    expect(agoShort(undefined, now)).toBe('')
  })
})

describe('what scrolls', () => {
  it('scrolls nothing until the conversation pane exists: never the page in its place', () => {
    // The page was once the fallback here. With a long session list that pushed every pane out of the window.
    expect(conversationScroller(null, () => true, 'page')).toBeUndefined()
    expect(conversationScroller(undefined, () => false, 'page')).toBeUndefined()
  })

  it('scrolls the pane on a wide screen and the page on a phone', () => {
    expect(conversationScroller('pane', () => true, 'page')).toBe('pane')
    expect(conversationScroller('pane', () => false, 'page')).toBe('page')
  })

  it('follows new steps only when the reader is near the end', () => {
    expect(nearEnd({ scrollHeight: 2000, scrollTop: 1300, clientHeight: 600 }, 160)).toBe(true)
    expect(nearEnd({ scrollHeight: 2000, scrollTop: 900, clientHeight: 600 }, 160)).toBe(false)
    expect(nearEnd({ scrollHeight: 500, scrollTop: 0, clientHeight: 600 }, 160)).toBe(true)
  })
})
