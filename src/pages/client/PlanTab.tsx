import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarRange, Flag } from 'lucide-react';
import { useStore } from '../../lib/store';
import type { Client, KeyEvent } from '../../lib/types';
import { activePlan, planEnd } from '../../lib/analytics/periodization';
import { fmtDay, today } from '../../lib/util';
import { EventRow, EventSheet, NewPlanSheet, PlanNow, PlanTimeline } from '../../components/plan';
import { Button, Empty, ListItem, Section } from '../../components/ui';

export default function PlanTab({ client }: { client: Client }) {
  const data = useStore((s) => s.data);
  const nav = useNavigate();
  const [creating, setCreating] = useState(false);
  const [event, setEvent] = useState<KeyEvent | 'new'>();
  const t = today();
  const plan = activePlan(data.plans, client.id, t);
  const others = data.plans.filter((p) => p.clientId === client.id && p.id !== plan?.id).sort((a, b) => b.start.localeCompare(a.start));
  const events = data.events.filter((e) => e.clientId === client.id).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="stack-lg">
      {plan ? (
        <>
          <PlanNow plan={plan} />
          <Section title={plan.name} action={<button className="section-link" onClick={() => nav(`/plans/${plan.id}`)}>Open plan</button>}>
            <div className="card">
              <PlanTimeline plan={plan} events={events} onBlock={() => nav(`/plans/${plan.id}`)} />
            </div>
          </Section>
        </>
      ) : (
        <div className="card">
          <Empty icon={<CalendarRange />} title="No training plan" action={<Button variant="primary" onClick={() => setCreating(true)}>Create a plan</Button>}>
            Plan blocks of training towards {client.isSelf ? 'your' : `${client.name.split(' ')[0]}’s`} next event, then track sessions and load against it.
          </Empty>
        </div>
      )}

      <div className="cols">
        <Section title="Key events" action={<button className="section-link" onClick={() => setEvent('new')}>Add event</button>}>
          <div className="card flush">
            {events.map((e) => (
              <EventRow key={e.id} e={e} onClick={() => setEvent(e)} />
            ))}
            {!events.length && <Empty icon={<Flag />} title="No events yet">Add a competition, testing day or trip to plan towards.</Empty>}
          </div>
        </Section>
        <Section title="Plans" action={plan ? <button className="section-link" onClick={() => setCreating(true)}>New plan</button> : undefined}>
          <div className="card flush">
            {[plan, ...others].filter((p): p is NonNullable<typeof p> => !!p).map((p) => (
              <ListItem key={p.id} title={p.name} subtitle={`${fmtDay(p.start)} – ${fmtDay(planEnd(p))}${p.status === 'archived' ? ' · archived' : planEnd(p) < t ? ' · finished' : p.start > t ? ' · upcoming' : ' · current'}`} onClick={() => nav(`/plans/${p.id}`)} />
            ))}
            {!plan && !others.length && <div className="list-item small faint">Plans you create show here.</div>}
          </div>
        </Section>
      </div>

      {creating && <NewPlanSheet clientId={client.id} onClose={() => setCreating(false)} />}
      {event && <EventSheet event={event === 'new' ? undefined : event} clientId={client.id} onClose={() => setEvent(undefined)} />}
    </div>
  );
}
