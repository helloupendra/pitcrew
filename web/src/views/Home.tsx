import type { ActivityItem, Project, SessionStatus, SessionSummary } from '../../../src/core/types'
import { ago, clockParts, plural, tilde } from '../format'
import { useOverview } from '../overview'
import { plain } from '../prose'
import { Activity, Changes, Glyph, Loading, NoSessions, PlanProgress, Status, useNow } from '../parts/ui'

/** The pit wall: the counts, what is live, every project, and what just happened across all of them. */
export function Home({ onError }: { onError: (e: unknown) => void }) {
  const data = useOverview(onError)
  const now = useNow()

  if (!data) return <Loading text="Looking for sessions…" />

  if (!data.projects.length) return <NoSessions root={data.root} />

  const names = new Map(data.projects.map((p) => [p.id, p.name]))
  const { counts } = data
  return (
    <div className="page home">
      <div className="page-in">
        <header className="head">
          <h1>Pit wall</h1>
          <p>Every Claude Code session on this machine, by project. Live ones first.</p>
        </header>
        <dl className="counts">
          <Count label="Waiting for you" value={counts.waiting} status="waiting" mark="w" />
          <Count label="Working" value={counts.working} status="working" />
          <Count label="Your turn" value={counts.yourTurn} status="your-turn" />
          <Count label="Projects this week" value={counts.activeProjects} />
        </dl>

        <div className="wall">
          <div>
            <h2 className="section">
              Live now
              {data.live.length ? <span>{data.live.length}</span> : null}
            </h2>
            {data.live.length ? (
              <ul className="rows">
                {data.live.map((s) => (
                  <LiveRow key={s.id} s={s} project={names.get(s.projectId) ?? ''} now={now} />
                ))}
              </ul>
            ) : (
              <p className="empty">No agent is working right now. Sessions show up here the moment they start.</p>
            )}

            <h2 className="section">
              Projects
              <span>{data.projects.length}</span>
            </h2>
            <ul className="rows">
              {data.projects.map((p) => (
                <ProjectRow key={p.id} p={p} now={now} />
              ))}
            </ul>
          </div>

          <section>
            <h2 className="section">Activity, all projects</h2>
            <Feed items={data.recent} now={now} />
          </section>
        </div>
      </div>
    </div>
  )
}

function Count({ label, value, status, mark }: { label: string; value: number; status?: SessionStatus; mark?: string }) {
  return (
    <div className={!value ? 'z' : mark}>
      <dt>
        {status ? <Glyph status={status} /> : null}
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  )
}

function LiveRow({ s, project, now }: { s: SessionSummary; project: string; now: number }) {
  return (
    <li>
      <a className={`lr lr-${s.status}`} href={`#/s/${s.id}`}>
        <span className="lr-st">
          <Status status={s.status} />
          <span className="lr-w">{ago(s.lastAt, now)}</span>
        </span>
        <span className="lr-m">
          <span className="nm">{s.title}</span>
          <span className="sub">
            {project} · {plain(s.now)}
          </span>
        </span>
        <span className="lr-p">{s.plan?.length ? <PlanProgress items={s.plan} /> : null}</span>
        <span className="lr-c">
          <Changes added={s.linesAdded} removed={s.linesRemoved} />
        </span>
      </a>
    </li>
  )
}

function ProjectRow({ p, now }: { p: Project; now: number }) {
  const dirty = p.uncommitted === undefined ? undefined : p.uncommitted ? plural(p.uncommitted, 'uncommitted file') : 'nothing uncommitted'
  return (
    <li>
      <a className="pr" href={`#/p/${encodeURIComponent(p.id)}`}>
        <span className="pr-n">
          <span className="nm">{p.name}</span>
          <code>{tilde(p.path)}</code>
        </span>
        <span className="pr-b">
          {p.branch ? <code>{p.branch}</code> : null}
          {dirty ? <span>{dirty}</span> : null}
        </span>
        <Activity days={p.activity} now={now} />
        <span className="pr-s">
          {p.waiting ? <Status status="waiting" /> : p.working ? <Status status="working" /> : <span>{plural(p.sessions, 'session')}</span>}
          <span className="muted">{ago(p.lastAt, now)}</span>
        </span>
      </a>
    </li>
  )
}

const FEED_WORD: Partial<Record<ActivityItem['kind'], string>> = { you: 'You', agent: 'Agent', note: '' }

function Feed({ items, now }: { items: ActivityItem[]; now: number }) {
  if (!items.length) return <p className="empty">Nothing yet.</p>
  return (
    <ol className="feed">
      {items.map((a, i) => (
        <li key={`${a.sessionId}:${a.at}:${i}`}>
          <a href={`#/s/${a.sessionId}`} title={`${a.session} · ${ago(a.at, now)}`}>
            <time className="fw" dateTime={a.at}>
              {clockParts(a.at).date || clockParts(a.at).hm}
            </time>
            <span className="fm">{a.project}</span>
            <span className="ft">
              {FEED_WORD[a.kind] ? <b>{FEED_WORD[a.kind]}: </b> : null}
              {plain(a.title)}
              {a.failed ? (
                <>
                  {' · '}
                  <span className="flag flag-failed">failed</span>
                </>
              ) : null}
            </span>
          </a>
        </li>
      ))}
    </ol>
  )
}
