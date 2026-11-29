import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AuthError, connect } from './api'
import { groupSessions, keepSelection, ONE_PANE, sessionOrder } from './layout'
import { useOverview } from './overview'
import { useWaitingAlerts, type AlertState } from './parts/alerts'
import { Palette } from './parts/palette'
import { SessionList } from './parts/SessionList'
import { Glyph, Icon, Loading, Mark, Message, NoSessions } from './parts/ui'
import { CrewPage } from './views/CrewPage'
import { Home } from './views/Home'
import { LanePage } from './views/LanePage'
import { ProjectPage } from './views/ProjectPage'
import { SessionPane } from './views/SessionPage'

type Route = { page: 'sessions'; id?: string } | { page: 'wall' } | { page: 'crew' } | { page: 'lane' } | { page: 'project'; id: string }

function readRoute(): Route {
  if (location.hash === '#/crew') return { page: 'crew' }
  if (location.hash === '#/lane') return { page: 'lane' }
  if (location.hash === '#/wall') return { page: 'wall' }
  const [, kind, id] = /^#\/(p|s)\/(.+)$/.exec(location.hash) ?? []
  if (kind === 'p' && id) return { page: 'project', id: decodeURIComponent(id) }
  if (kind === 's' && id) return { page: 'sessions', id }
  return { page: 'sessions' }
}

type Theme = 'system' | 'light' | 'dark'
const THEME_KEY = 'pitcrew.theme'
const NEXT_THEME: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' }
const THEME_WORD: Record<Theme, string> = { system: 'Auto', light: 'Light', dark: 'Dark' }

function savedTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY)
    return t === 'light' || t === 'dark' ? t : 'system'
  } catch {
    return 'system'
  }
}

/** The tab's icon: the Pitcrew mark, with an amber light in place of one square while an agent waits for you. */
function tabIcon(waiting: boolean): string {
  const corner = waiting ? '<circle cx="12" cy="4" r="4" fill="#e8a013"/>' : '<rect x="9" width="7" height="7" rx="1.5" opacity=".3"/>'
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">' +
    '<style>rect{fill:#15171c}@media(prefers-color-scheme:dark){rect{fill:#e9eaed}}</style>' +
    '<rect width="7" height="7" rx="1.5"/><rect x="9" y="9" width="7" height="7" rx="1.5"/><rect y="9" width="7" height="7" rx="1.5" opacity=".3"/>' +
    corner +
    '</svg>'
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** The ⌘K palette listens for this, so any button can open it. */
const openPalette = () => window.dispatchEvent(new Event('pitcrew:palette'))

function useOnePane(): boolean {
  const [one, setOne] = useState(() => window.matchMedia(ONE_PANE).matches)
  useEffect(() => {
    const m = window.matchMedia(ONE_PANE)
    const on = () => setOne(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return one
}

/**
 * The frame every page sits in. On a wide screen: a side column with the pages and every session
 * (waiting for you first), and the chosen page or session beside it, each pane scrolling by itself
 * while the window never does. On a phone: one pane at a time, with the pages as tabs at the bottom.
 */
export function App() {
  const [route, setRoute] = useState<Route>(readRoute)
  const [connected, setConnected] = useState(true)
  const [authFailed, setAuthFailed] = useState(false)
  const [problem, setProblem] = useState<string>()
  const [theme, setTheme] = useState<Theme>(savedTheme)
  const alerts = useWaitingAlerts()
  const onePane = useOnePane()
  /** The session picked for you when the address names none; kept until you go somewhere. */
  const picked = useRef<string>()

  const onError = useCallback((e: unknown) => {
    if (e instanceof AuthError) setAuthFailed(true)
    else setProblem(e instanceof Error ? e.message : String(e))
  }, [])
  const overview = useOverview(onError)
  const waiting = overview?.counts.waiting ?? 0
  const groups = useMemo(() => groupSessions(overview), [overview])
  const order = useMemo(() => sessionOrder(groups), [groups])

  useEffect(() => {
    const onHash = () => {
      picked.current = undefined
      setRoute(readRoute())
      setProblem(undefined)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // A new page starts at its top (on a phone the page itself scrolls); a session then goes to its latest step.
  const place = route.page === 'project' || route.page === 'sessions' ? `${route.page}:${route.id ?? ''}` : route.page
  useLayoutEffect(() => {
    window.scrollTo({ top: 0 })
  }, [place])

  useEffect(() => connect(setConnected), [])

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') delete root.dataset.theme
    else root.dataset.theme = theme
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // the choice lasts for this page only
    }
  }, [theme])

  // The tab says how many agents wait for you, so it shows while you work in another window.
  useEffect(() => {
    document.title = waiting ? `(${waiting}) Pitcrew` : 'Pitcrew'
    document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute('href', tabIcon(waiting > 0))
  }, [waiting])

  if (authFailed) {
    return (
      <div className="gate">
        <p className="brand">
          <Mark />
          <span>Pitcrew</span>
        </p>
        <Message title="Open the link from your terminal">
          <p>
            Pitcrew prints a link with a key in it each time it starts. Only that link opens this page, so nothing else on the
            web can read your sessions.
          </p>
        </Message>
      </div>
    )
  }

  const onSessions = route.page === 'sessions'
  // A wide screen always shows a session: the one in the address, else the most urgent when you arrived.
  let selected: string | undefined
  if (onSessions) {
    if (route.id) selected = route.id
    else if (!onePane) selected = picked.current = keepSelection(picked.current, order)
  }
  const mode = selected ? 'is-sess' : onSessions && onePane && order.length ? 'is-list' : 'is-page'

  let body
  if (route.page === 'project') body = <ProjectPage id={route.id} onError={onError} />
  else if (route.page === 'wall') body = <Home onError={onError} />
  else if (route.page === 'crew') body = <CrewPage onError={onError} />
  else if (route.page === 'lane') body = <LanePage onError={onError} />
  else if (selected) body = <SessionPane key={selected} id={selected} onError={onError} />
  else if (!overview) body = <Loading text="Looking for sessions…" />
  else if (!order.length) body = <NoSessions root={overview.root} />

  const brand = (
    <a className="brand" href="#/" aria-label="Pitcrew: sessions">
      <Mark />
      <span>Pitcrew</span>
    </a>
  )
  const live = (
    <span className={`live${connected ? '' : ' off'}`} title={connected ? 'Live: changes show up as they happen' : 'Reconnecting…'}>
      <i aria-hidden="true" />
      <span>{connected ? 'Live' : 'Reconnecting…'}</span>
    </span>
  )
  const search = (
    <button type="button" className="kbtn" onClick={openPalette} aria-label="Go to or run (Command K)">
      <Icon name="search" />
      <span>Go to or run…</span>
      <kbd>⌘K</kbd>
    </button>
  )
  const controls = (
    <>
      {alerts.state !== 'unsupported' && (
        <button
          type="button"
          className="tbtn"
          aria-pressed={alerts.state === 'on'}
          aria-label={ALERT_WORD[alerts.state]}
          onClick={alerts.toggle}
          title={alerts.state === 'blocked' ? 'Notifications are blocked for this page in your browser settings' : 'A desktop notification when an agent waits for you'}
        >
          <Icon name="bell" />
          <span>{ALERT_WORD[alerts.state]}</span>
        </button>
      )}
      <button type="button" className="tbtn" onClick={() => setTheme(NEXT_THEME[theme])} title="Theme: auto (your system), light or dark" aria-label={`Theme: ${THEME_WORD[theme]}`}>
        <Icon name="theme" />
        <span>{THEME_WORD[theme]}</span>
      </button>
    </>
  )
  const current = (page: Route['page']) => (route.page === page ? 'page' : undefined)

  return (
    <div className={`app ${mode}`}>
      <header className="mtop">
        {brand}
        {live}
        <span className="grow" />
        {search}
        {controls}
      </header>

      <aside className="side">
        <div className="side-top">
          <div className="brand-row">
            {brand}
            {live}
          </div>
          {search}
          <nav className="nav" aria-label="Pages">
            <a href="#/wall" aria-current={current('wall') ?? current('project')}>
              <Icon name="wall" />
              Pit wall
            </a>
            <a href="#/lane" aria-current={current('lane')}>
              <Icon name="lane" />
              Pit lane
              {overview?.live.length ? <span className="nav-n">{overview.live.length} out</span> : null}
            </a>
            <a href="#/crew" aria-current={current('crew')}>
              <Icon name="crew" />
              Crew
            </a>
          </nav>
        </div>
        <SessionList data={overview} groups={groups} order={order} selected={selected} />
        <div className="side-foot">
          <p className="keys" aria-label="Keyboard">
            <span>
              <kbd>j</kbd>
              <kbd>k</kbd> move
            </span>
            <span>
              <kbd>a</kbd> allow
            </span>
            <span>
              <kbd>d</kbd> deny
            </span>
          </p>
          <div className="controls">{controls}</div>
        </div>
      </aside>

      <main className="main">
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        {body}
      </main>

      <nav className="tabs" aria-label="Pages">
        <a href="#/" aria-current={current('sessions')}>
          <Icon name="sessions" />
          <span>Sessions</span>
          {waiting ? (
            <span className="nb">
              <Glyph status="waiting" />
              <span className="nb-n">{waiting}</span>
              <span className="sr"> waiting for you</span>
            </span>
          ) : null}
        </a>
        <a href="#/wall" aria-current={current('wall') ?? current('project')}>
          <Icon name="wall" />
          <span>Pit wall</span>
        </a>
        <a href="#/lane" aria-current={current('lane')}>
          <Icon name="lane" />
          <span>Pit lane</span>
        </a>
        <a href="#/crew" aria-current={current('crew')}>
          <Icon name="crew" />
          <span>Crew</span>
        </a>
      </nav>
      <Palette />
    </div>
  )
}

const ALERT_WORD: Record<AlertState, string> = { on: 'Alerts on', off: 'Alerts off', blocked: 'Alerts blocked', unsupported: 'Alerts' }
