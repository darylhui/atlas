import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Archive, CalendarRange, Flag, Pencil, Trash2 } from 'lucide-react';
import { actions, useStore } from '../lib/store';
import type { KeyEvent, PlanBlock } from '../lib/types';
import { avgSessionMin, BLOCK_META, compliance, planActuals, planEnd, planWeekCount, SESSION_MIN } from '../lib/analytics/periodization';
import { compact, fmtDay, today, weekStart } from '../lib/util';
import { BlockSheet, DOW, EventRow, EventSheet, NewBlockButton, PlanNow, PlanTimeline } from '../components/plan';
import { ChartCard, Legend, LineChart } from '../components/charts';
import { Avatar, Button, confirmDialog, Empty, Field, IconButton, Page, Section, Select, Sheet, Stat, TextInput, toast } from '../components/ui';

export default function PlanDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const data = useStore((s) => s.data);
  const plan = data.plans.find((p) => p.id === id);
  const [block, setBlock] = useState<PlanBlock | 'new'>();
  const [event, setEvent] = useState<KeyEvent | 'new'>();
  const [editing, setEditing] = useState(false);
  const t = today();
  const weeks = useMemo(() => (plan ? planActuals(plan, data, t) : []), [plan, data, t]);

  if (!plan)
    return (
      <Page title="Plan" back="/plans" compact>
        <Empty icon={<CalendarRange />} title="Plan not found" />
      </Page>
    );

  const client = data.clients.find((c) => c.id === plan.clientId);
  const events = data.events.filter((e) => e.clientId === plan.clientId).sort((a, b) => a.date.localeCompare(b.date));
  const inPlan = events.filter((e) => e.date >= plan.start && e.date <= planEnd(plan));
  const rate = compliance(weeks);
  const done = weeks.filter((w) => w.past || w.current);
  const tplName = new Map(data.templates.map((x) => [x.id, x.name]));
  const avgMin = avgSessionMin(data, plan.clientId);
  const planned = weeks.reduce((n, w) => n + w.sessions, 0);

  return (
    <Page
      title={plan.name}
      subtitle={`${client?.name ?? ''} · ${fmtDay(plan.start)} – ${fmtDay(planEnd(plan))}`}
      back="/plans"
      compact
      actions={
        <IconButton label="Edit plan details" onClick={() => setEditing(true)}>
          <Pencil size={18} />
        </IconButton>
      }
    >
      {plan.goal && <p className="muted">Goal: {plan.goal}</p>}
      <PlanNow plan={plan} />

      <Section title="Timeline" action={<NewBlockButton onClick={() => setBlock('new')} />}>
        <div className="card">
          <PlanTimeline plan={plan} events={inPlan} onBlock={setBlock} />
          <div className="mt-2">
            <Legend kind="rect" items={[...new Set(plan.blocks.map((b) => b.kind))].map((k) => ({ name: BLOCK_META[k].label, color: BLOCK_META[k].color }))} />
          </div>
          <p className="xs faint mt-1">Bars show planned volume per week. Tap a block to change it.</p>
        </div>
      </Section>

      <div className="grid-4">
        <Stat label="Length" value={planWeekCount(plan)} unit="weeks" />
        <Stat label="Planned sessions" value={planned} />
        <Stat label="Done so far" value={done.reduce((n, w) => n + w.done, 0)} />
        <Stat label="Compliance" value={rate != null ? `${Math.round(rate * 100)}%` : '–'} delta={<span className="faint">finished weeks</span>} />
      </div>

      {done.length > 0 && (
        <ChartCard
          title="Weekly load, planned and done"
          subtitle={`Session RPE × minutes (AU). Planned load assumes ${SESSION_MIN}-minute sessions${avgMin ? `; this athlete averages ${avgMin}` : ''}.`}
          legend={<Legend items={[{ name: 'Planned', color: 'var(--text-3)' }, { name: 'Done', color: 'var(--series-1)' }]} />}
          table={{ columns: ['Week', 'Block', 'Planned', 'Done', 'Sessions'], rows: done.map((w) => [`${w.index + 1} · ${fmtDay(w.start)}`, w.block.name, w.load, w.actualLoad, `${w.done}/${w.sessions}`]) }}
        >
          <LineChart
            ariaLabel="Weekly training load, planned and done"
            zeroBased
            yFormat={compact}
            series={[
              { name: 'Planned', color: 'var(--text-3)', points: weeks.map((w) => ({ x: w.start, y: w.load })) },
              { name: 'Done', color: 'var(--series-1)', points: done.map((w) => ({ x: w.start, y: w.actualLoad })) },
            ]}
          />
        </ChartCard>
      )}

      <Section title="Blocks">
        <div className="block-list">
          {plan.blocks.map((b, i) => {
            const first = weeks.find((w) => w.block.id === b.id);
            return (
              <button key={b.id} className="card card-press block-card" style={{ '--c': BLOCK_META[b.kind].color } as React.CSSProperties} onClick={() => setBlock(b)}>
                <div className="row-between">
                  <span className="eyebrow">
                    {i + 1} · {BLOCK_META[b.kind].label}
                  </span>
                  <span className="xs faint">{first ? `${fmtDay(first.start)} · ${b.weeks} wk` : `${b.weeks} wk`}</span>
                </div>
                <div className="card-title mt-1">{b.name}</div>
                <div className="small muted">
                  Volume {b.volume}%{b.build ? ' building' : ''} · RPE {b.rpe}
                  {b.deloadLast ? ' · deload last week' : ''}
                  {b.focus ? ` · ${b.focus}` : ''}
                </div>
                <div className="week-chips mt-2">
                  {b.days.map((d, di) => (
                    <span key={di} className={d ? 'on' : ''} title={`${DOW[di]}: ${d ? tplName.get(d) ?? 'Session' : 'Rest'}`}>
                      <b>{DOW[di][0]}</b>
                      {d ? (tplName.get(d) ?? 'Session').split(' ').map((w) => w[0]).join('').slice(0, 3) : '·'}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Key events" action={<button className="section-link" onClick={() => setEvent('new')}>Add event</button>}>
        <div className="card flush">
          {events.map((e) => (
            <EventRow key={e.id} e={e} onClick={() => setEvent(e)} />
          ))}
          {!events.length && <Empty icon={<Flag />} title="No events">Add the competitions and testing days this plan builds towards.</Empty>}
        </div>
      </Section>

      <div className="row wrap">
        {client && (
          <Button onClick={() => nav(`/clients/${client.id}?tab=tests`)}>
            <Avatar name={client.name} color={client.color} size={24} /> {client.isSelf ? 'Your tests' : `${client.name.split(' ')[0]}’s tests`}
          </Button>
        )}
        <Button
          onClick={() => {
            actions().patch('plans', plan.id, { status: plan.status === 'active' ? 'archived' : 'active' });
            toast(plan.status === 'active' ? 'Plan archived' : 'Plan restored');
          }}
        >
          <Archive size={18} aria-hidden /> {plan.status === 'active' ? 'Archive plan' : 'Restore plan'}
        </Button>
        <Button
          variant="danger"
          onClick={async () => {
            if (!(await confirmDialog({ title: `Delete ${plan.name}?`, body: 'Logged sessions stay. Key events stay too.', confirm: 'Delete', danger: true }))) return;
            actions().remove('plans', plan.id);
            nav('/plans', { replace: true });
          }}
        >
          <Trash2 size={18} aria-hidden /> Delete plan
        </Button>
      </div>

      {block && <BlockSheet plan={plan} block={block === 'new' ? undefined : block} onClose={() => setBlock(undefined)} />}
      {event && <EventSheet event={event === 'new' ? undefined : event} clientId={plan.clientId} onClose={() => setEvent(undefined)} />}
      {editing && <PlanDetailsSheet planId={plan.id} onClose={() => setEditing(false)} />}
    </Page>
  );
}

function PlanDetailsSheet({ planId, onClose }: { planId: string; onClose: () => void }) {
  const plan = useStore((s) => s.data.plans.find((p) => p.id === planId))!;
  const events = useStore((s) => s.data.events.filter((e) => e.clientId === plan.clientId));
  const [p, setP] = useState(plan);
  return (
    <Sheet
      open
      onClose={onClose}
      title="Plan details"
      footer={
        <Button
          variant="primary"
          block
          onClick={() => {
            actions().upsert('plans', { ...p, name: p.name.trim() || plan.name, start: weekStart(p.start), goal: p.goal?.trim() || undefined });
            onClose();
          }}
        >
          Save
        </Button>
      }
    >
      <div className="stack">
        <Field label="Name">
          <TextInput value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
        </Field>
        <Field label="Goal">
          <TextInput value={p.goal ?? ''} onChange={(e) => setP({ ...p, goal: e.target.value })} />
        </Field>
        <Field label="Starts the week of" hint="Moving the start moves every block with it.">
          <input className="input" type="date" value={p.start} onChange={(e) => e.target.value && setP({ ...p, start: e.target.value })} />
        </Field>
        <Field label="Peaks for">
          <Select value={p.eventId ?? ''} onChange={(v) => setP({ ...p, eventId: v || undefined })} options={[{ value: '', label: 'No event' }, ...events.map((e) => ({ value: e.id, label: `${e.priority} · ${e.name} · ${fmtDay(e.date)}` }))]} />
        </Field>
      </div>
    </Sheet>
  );
}
