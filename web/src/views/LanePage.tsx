import type { SessionSummary } from '../../../src/core/types'
import { ago } from '../format'
import { useOverview } from '../overview'
import { plain } from '../prose'
import { Loading, PlanProgress, Status, useNow } from '../parts/ui'

/** The pit lane: every agent that is out right now, each in its own box. */
export function LanePage({ onError }: { onError: (e: unknown) => void }) {
  const data = useOverview(onError)
  const now = useNow()

  if (!data) return <Loading />
  const names = new Map(data.projects.map((p) => [p.id, p.name]))

  return (
    <div className="page">
      <div className="page-in">
        <header className="head">
          <h1>Pit lane</h1>
          <p>Every agent out right now, one box each. Moving bars mean it is working; an amber light means it waits for you.</p>
        </header>
        {data.live.length ? (
          <ol className="lane">
            {data.live.map((s, i) => (
              <PitBox key={s.id} s={s} box={i + 1} project={names.get(s.projectId) ?? ''} now={now} />
            ))}
          </ol>
        ) : (
          <p className="empty">The pit lane is quiet: no agent is out right now.</p>
        )}
      </div>
    </div>
  )
}

function PitBox({ s, box, project, now }: { s: SessionSummary; box: number; project: string; now: number }) {
  return (
    <li className={`box box-${s.status}`}>
      <span className="box-h">
        <span className="box-n">Box {String(box).padStart(2, '0')}</span>
        <span className="box-p">{project}</span>
      </span>
      <span className="box-st">
        <Status status={s.status} />
      </span>
      <a className="box-t" href={`#/s/${s.id}`}>
        {s.title}
      </a>
      <span className="box-s">{plain(s.now)}</span>
      <span className="box-f">
        {s.plan?.length ? <PlanProgress items={s.plan} /> : <span />}
        <span>{ago(s.lastAt, now)}</span>
      </span>
    </li>
  )
}
