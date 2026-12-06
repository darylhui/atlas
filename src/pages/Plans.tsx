import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarRange, Flag, Plus, UserRound } from 'lucide-react';
import { useStore } from '../lib/store';
import type { KeyEvent } from '../lib/types';
import { activePlan, BLOCK_META, compliance, planActuals, planEnd, planWeekCount, upcomingEvents } from '../lib/analytics/periodization';
import { fmtDay, today } from '../lib/util';
import { EventRow, EventSheet, NewPlanSheet, PlanTimeline } from '../components/plan';
import { Avatar, Button, Empty, IconButton, Page, Section } from '../components/ui';

export default function Plans() {
  const data = useStore((s) => s.data);
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [event, setEvent] = useState<KeyEvent | 'new'>();
  const creating = params.get('new') === '1';
  const t = today();
  const plans = data.plans.filter((p) => p.status === 'active').sort((a, b) => a.start.localeCompare(b.start));
  const events = upcomingEvents(data.events, t);
  const past = data.events.filter((e) => e.date < t).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const self = data.clients.find((c) => c.isSelf);
  const unplanned = data.clients.filter((c) => c.status === 'active' && !activePlan(data.plans, c.id));

  return (
    <Page
      title="Plans"
      subtitle={`${plans.length} active plan${plans.length === 1 ? '' : 's'} · ${events.length} upcoming event${events.length === 1 ? '' : 's'}`}
      actions={
        <IconButton label="New plan" className="accent" onClick={() => setParams({ new: '1' }, { replace: true })}>
          <Plus size={20} />
        </IconButton>
      }
    >
      <Section title="Training plans" action={<button className="section-link" onClick={() => setParams({ new: '1' }, { replace: true })}>New plan</button>}>
        <div className="plan-list">
          {plans.map((p) => {
            const c = data.clients.find((x) => x.id === p.clientId);
            const weeks = planActuals(p, data, t);
            const cur = weeks.find((w) => w.current);
            const rate = compliance(weeks);
            return (
              <button key={p.id} className="card card-press" onClick={() => nav(`/plans/${p.id}`)}>
                <div className="row" style={{ gap: 12 }}>
                  {c && <Avatar name={c.name} color={c.color} size={40} />}
                  <div className="grow">
                    <div className="card-title truncate">{p.name}</div>
                    <div className="small faint truncate">
                      {c?.name}
                      {c?.isSelf ? ' (you)' : ''} · {cur ? `${cur.block.name}, week ${cur.index + 1} of ${planWeekCount(p)}` : t < p.start ? `starts ${fmtDay(p.start)}` : `ended ${fmtDay(planEnd(p))}`}
                    </div>
                  </div>
                  {rate != null && <span className={`pill ${rate >= 0.8 ? 'good' : rate >= 0.6 ? 'warning' : 'critical'}`}>{Math.round(rate * 100)}%</span>}
                </div>
                <div className="mt-2">
                  <PlanTimeline plan={p} events={data.events.filter((e) => e.clientId === p.clientId)} compact />
                </div>
                {cur && (
                  <div className="xs faint mt-1">
                    <span className="kind-dot" style={{ background: BLOCK_META[cur.block.kind].color }} aria-hidden /> {cur.sessions} planned · {cur.done} done this week · RPE {cur.rpe}
                  </div>
                )}
              </button>
            );
          })}
        </div>
        {!plans.length && (
          <div className="card">
            <Empty icon={<CalendarRange />} title="No plans yet" action={<Button variant="primary" onClick={() => setParams({ new: '1' }, { replace: true })}>Create a plan</Button>}>
              Build towards an event with blocks of training: accumulation, transmutation, then a taper.
            </Empty>
          </div>
        )}
        {unplanned.length > 0 && plans.length > 0 && (
          <p className="small faint mt-2">No plan yet: {unplanned.map((c) => c.name.split(' ')[0]).join(', ')}.</p>
        )}
      </Section>

      <div className="cols">
        <Section title="Key events" action={<button className="section-link" onClick={() => setEvent('new')}>Add event</button>}>
          <div className="card flush">
            {events.map((e) => (
              <EventRow key={e.id} e={e} showClient onClick={() => setEvent(e)} />
            ))}
            {!events.length && <Empty icon={<Flag />} title="No upcoming events">Competitions, testing days and trips the training builds towards.</Empty>}
          </div>
        </Section>
        {past.length > 0 && (
          <Section title="Recent results">
            <div className="card flush">
              {past.map((e) => (
                <EventRow key={e.id} e={e} showClient onClick={() => setEvent(e)} />
              ))}
            </div>
          </Section>
        )}
      </div>

      {!self && (
        <div className="card row" style={{ gap: 12 }}>
          <span className="icon-tile">
            <UserRound size={18} aria-hidden />
          </span>
          <div className="grow">
            <div className="bold">Plan your own training</div>
            <div className="small muted">Add yourself as an athlete to plan, log and analyse your own sessions.</div>
          </div>
          <Button size="sm" onClick={() => nav('/clients/new?self=1')}>
            Add me
          </Button>
        </div>
      )}

      {creating && <NewPlanSheet onClose={() => setParams({}, { replace: true })} />}
      {event && <EventSheet event={event === 'new' ? undefined : event} onClose={() => setEvent(undefined)} />}
    </Page>
  );
}
