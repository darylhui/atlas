import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarCheck, Dumbbell, Flag, Plus, Trash2, Trophy } from 'lucide-react';
import { actions, useStore } from '../lib/store';
import type { BlockKind, DayKey, EventKind, EventPriority, ID, KeyEvent, PlanBlock, TrainingPlan } from '../lib/types';
import {
  activePlan,
  BLOCK_META,
  compliance,
  countdown,
  generateBlocks,
  makeBlock,
  MODELS,
  planActuals,
  planEnd,
  planWeekCount,
  plannedOn,
  planWeeks,
  PRIORITY,
  upcomingEvents,
  weekLayout,
  weeksUntil,
  type Model,
} from '../lib/analytics/periodization';
import { addDays, daysBetween, fmtDay, today, uid, weekStart } from '../lib/util';
import { Button, confirmDialog, Field, ListItem, Segmented, Select, Sheet, Stepper, TextInput, toast, Toggle } from './ui';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const KINDS = Object.keys(BLOCK_META) as BlockKind[];
const EVENT_KIND: Record<EventKind, string> = { competition: 'Competition', test: 'Testing day', camp: 'Camp or trip', other: 'Other' };

// ---------- Timeline ----------

/**
 * Weeks as columns: planned volume as bars, the blocks as labelled bands under them,
 * event flags above, and a line at today.
 */
export function PlanTimeline({ plan, events = [], onBlock, compact }: { plan: Pick<TrainingPlan, 'start' | 'blocks'>; events?: KeyEvent[]; onBlock?: (b: PlanBlock) => void; compact?: boolean }) {
  const weeks = planWeeks(plan);
  const n = weeks.length;
  const t = today();
  const end = planEnd(plan);
  const max = Math.max(100, ...weeks.map((w) => w.volume));
  const pos = (d: DayKey) => (daysBetween(plan.start, d) / (n * 7)) * 100;
  const inPlan = events.filter((e) => e.date >= plan.start && e.date <= end);
  let col = 1;
  return (
    <div className={`timeline${compact ? ' compact' : ''}`} role="img" aria-label={`${n}-week plan: ${plan.blocks.map((b) => `${b.name} ${b.weeks} weeks`).join(', ')}`}>
      <div className="tl-flags">
        {inPlan.map((e) => (
          <span key={e.id} className={`tl-flag p-${e.priority}`} style={{ left: `${pos(e.date)}%`, transform: `translateX(${pos(e.date) > 75 ? -100 : pos(e.date) < 25 ? 0 : -50}%)` }} title={`${e.name} · ${fmtDay(e.date)}`}>
            <Flag size={12} aria-hidden /> {compact || e.priority !== 'A' ? e.priority : `${e.priority} · ${e.name}`}
          </span>
        ))}
      </div>
      <div className="tl-grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {weeks.map((w) => (
          <span
            key={w.index}
            className={`tl-bar${w.deload ? ' deload' : ''}`}
            style={{ gridColumn: w.index + 1, height: `${(w.volume / max) * 100}%`, background: BLOCK_META[w.block.kind].color }}
            title={`Week ${w.index + 1} · ${fmtDay(w.start)} · ${w.block.name} · volume ${w.volume}% · RPE ${w.rpe}${w.deload ? ' · deload' : ''}`}
          />
        ))}
        {plan.blocks.map((b) => {
          const start = col;
          col += b.weeks;
          const label = (
            <>
              <b>{compact || b.weeks < 2 ? BLOCK_META[b.kind].short : b.name}</b>
              {!compact && <span>{b.weeks} wk</span>}
            </>
          );
          const style = { gridColumn: `${start} / span ${b.weeks}`, '--c': BLOCK_META[b.kind].color } as React.CSSProperties;
          return onBlock ? (
            <button key={b.id} className="tl-block" style={style} onClick={() => onBlock(b)} aria-label={`Edit ${b.name}`}>
              {label}
            </button>
          ) : (
            <span key={b.id} className="tl-block" style={style}>
              {label}
            </span>
          );
        })}
      </div>
      {t >= plan.start && t <= end && <span className="tl-today" style={{ left: `${pos(t)}%` }} aria-hidden />}
      {!compact && (
        <div className="tl-axis">
          <span>{fmtDay(plan.start)}</span>
          <span>{fmtDay(end)}</span>
        </div>
      )}
    </div>
  );
}

// ---------- Where the athlete is in their plan ----------

export function PlanNow({ plan, readOnly }: { plan: TrainingPlan; readOnly?: boolean }) {
  const data = useStore((s) => s.data);
  const nav = useNavigate();
  const t = today();
  const today_ = plannedOn(plan, t);
  const tpl = today_?.templateId ? data.templates.find((x) => x.id === today_.templateId) : undefined;
  const doneToday = data.sessions.some((s) => s.clientId === plan.clientId && s.date === t && s.status === 'completed');
  const weeks = useMemo(() => planActuals(plan, data), [plan, data]);
  const rate = compliance(weeks);
  const cur = weeks.find((w) => w.current);
  const event = data.events.find((e) => e.id === plan.eventId) ?? upcomingEvents(data.events, t, plan.clientId)[0];
  const total = planWeekCount(plan);
  const start = () => {
    const id = actions().startSession(plan.clientId, { templateId: tpl?.id, planId: plan.id });
    nav(`/workout/${id}`);
  };
  const before = t < plan.start;
  return (
    <div className="card plan-now">
      <div className="row-between">
        <div className="eyebrow">{before ? `Starts ${fmtDay(plan.start)}` : cur ? `Week ${cur.index + 1} of ${total}` : 'Plan finished'}</div>
        {rate != null && <span className="small muted tabular">{Math.round(rate * 100)}% of sessions done</span>}
      </div>
      <div className="hero-title">
        {cur ? (
          <>
            <span className="kind-dot" style={{ background: BLOCK_META[cur.block.kind].color }} aria-hidden /> {cur.block.name}
            {cur.deload ? ' · deload week' : ` · week ${cur.weekInBlock} of ${cur.block.weeks}`}
          </>
        ) : (
          plan.name
        )}
      </div>
      {cur && (
        <div className="small muted mt-1">
          {cur.sessions} session{cur.sessions === 1 ? '' : 's'} · target RPE {cur.rpe} · volume {cur.volume}%{cur.block.focus ? ` · ${cur.block.focus}` : ''}
          {' · '}
          {cur.done} done
        </div>
      )}
      <div className="plan-now-row">
        <div className="grow">
          <div className="label" style={{ paddingLeft: 0 }}>
            Today
          </div>
          <div className="bold">{doneToday ? 'Done ✓' : tpl ? tpl.name : today_ ? 'Rest or recovery' : '—'}</div>
        </div>
        {event && (
          <div className="grow">
            <div className="label" style={{ paddingLeft: 0 }}>
              {event.priority} event
            </div>
            <div className="bold truncate">
              {event.name} · {countdown(event.date, t).toLowerCase()}
            </div>
          </div>
        )}
        {!readOnly && tpl && !doneToday && (
          <Button variant="primary" onClick={start}>
            <Dumbbell size={18} aria-hidden /> Start
          </Button>
        )}
      </div>
    </div>
  );
}

// ---------- Events ----------

export function EventSheet({ event, clientId, onClose }: { event?: KeyEvent; clientId?: ID; onClose: () => void }) {
  const clients = useStore((s) => s.data.clients.filter((c) => c.status !== 'archived'));
  const [e, setE] = useState<KeyEvent>(event ?? { id: uid(), clientId: clientId ?? clients[0]?.id ?? '', name: '', date: addDays(today(), 56), priority: 'A', kind: 'competition' });
  const save = () => {
    if (!e.name.trim() || !e.clientId) return toast('Add a name and athlete');
    actions().upsert('events', { ...e, name: e.name.trim(), notes: e.notes?.trim() || undefined, result: e.result?.trim() || undefined });
    toast(event ? 'Event updated' : 'Event added');
    onClose();
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={event ? 'Key event' : 'New key event'}
      footer={
        <>
          {event && (
            <Button
              variant="danger"
              aria-label="Delete event"
              onClick={async () => {
                if (!(await confirmDialog({ title: `Delete ${event.name}?`, confirm: 'Delete', danger: true }))) return;
                actions().remove('events', event.id);
                onClose();
              }}
            >
              <Trash2 size={18} aria-hidden />
            </Button>
          )}
          <Button variant="primary" block onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="stack">
        {!clientId && !event && (
          <Field label="Athlete">
            <Select value={e.clientId} onChange={(v) => setE({ ...e, clientId: v })} options={clients.map((c) => ({ value: c.id, label: c.isSelf ? `${c.name} (you)` : c.name }))} />
          </Field>
        )}
        <Field label="Name">
          <TextInput value={e.name} onChange={(x) => setE({ ...e, name: x.target.value })} placeholder="e.g. State championships" autoFocus={!event} />
        </Field>
        <div className="grid-2">
          <Field label="Date">
            <input className="input" type="date" value={e.date} onChange={(x) => x.target.value && setE({ ...e, date: x.target.value })} />
          </Field>
          <Field label="Type">
            <Select value={e.kind} onChange={(v) => setE({ ...e, kind: v })} options={(Object.keys(EVENT_KIND) as EventKind[]).map((k) => ({ value: k, label: EVENT_KIND[k] }))} />
          </Field>
        </div>
        <Field label="Priority" hint={PRIORITY[e.priority].about}>
          <Segmented<EventPriority> value={e.priority} onChange={(v) => setE({ ...e, priority: v })} options={(['A', 'B', 'C'] as const).map((p) => ({ value: p, label: PRIORITY[p].label }))} />
        </Field>
        <Field label="Notes">
          <TextInput value={e.notes ?? ''} onChange={(x) => setE({ ...e, notes: x.target.value })} placeholder="Venue, weigh-in time, what matters most" />
        </Field>
        {e.date <= today() && (
          <Field label="Result">
            <TextInput value={e.result ?? ''} onChange={(x) => setE({ ...e, result: x.target.value })} placeholder="e.g. 2nd place, 410 kg total" />
          </Field>
        )}
      </div>
    </Sheet>
  );
}

export function EventRow({ e, showClient, onClick }: { e: KeyEvent; showClient?: boolean; onClick: () => void }) {
  const client = useStore((s) => s.data.clients.find((c) => c.id === e.clientId));
  const t = today();
  return (
    <ListItem
      icon={<span className={`priority p-${e.priority}`}>{e.priority}</span>}
      title={e.name}
      subtitle={[showClient ? client?.name : null, fmtDay(e.date, { weekday: true }), EVENT_KIND[e.kind], e.result].filter(Boolean).join(' · ')}
      right={<span className="small muted nowrap">{e.date >= t ? countdown(e.date, t) : e.result ? <Trophy size={16} aria-label="Result logged" /> : 'Past'}</span>}
      onClick={onClick}
    />
  );
}

// ---------- New plan ----------

export function NewPlanSheet({ clientId, onClose }: { clientId?: ID; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const nav = useNavigate();
  const clients = data.clients.filter((c) => c.status !== 'archived');
  const [cid, setCid] = useState(clientId ?? clients[0]?.id ?? '');
  const events = upcomingEvents(data.events, today(), cid);
  const firstA = events.find((e) => e.priority === 'A') ?? events[0];
  const [endBy, setEndBy] = useState<'event' | 'weeks'>(firstA ? 'event' : 'weeks');
  const [eventId, setEventId] = useState(firstA?.id ?? '');
  const [newEvent, setNewEvent] = useState({ name: '', date: addDays(today(), 84) });
  const [start, setStart] = useState(weekStart(today()));
  const [weeks, setWeeks] = useState(12);
  const [model, setModel] = useState<Model>('block');
  const [perWeek, setPerWeek] = useState(3);
  const [tpls, setTpls] = useState<ID[]>(data.templates.slice(0, 2).map((t) => t.id));
  const [goal, setGoal] = useState('');

  const chosen = events.find((e) => e.id === eventId);
  const endDate = endBy === 'event' ? (eventId === 'new' ? newEvent.date : chosen?.date) : undefined;
  const nWeeks = endDate ? weeksUntil(start, endDate) : weeks;
  const tooShort = endDate != null && endDate < start;
  const days = weekLayout(perWeek, tpls);
  const blocks = useMemo(() => generateBlocks(model, nWeeks, days), [model, nWeeks, days.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const preview = { start: weekStart(start), blocks };
  const client = clients.find((c) => c.id === cid);
  const name = (endBy === 'event' ? (eventId === 'new' ? newEvent.name : chosen?.name) : '') || '';

  const create = () => {
    if (!cid) return toast('Add an athlete first');
    if (tooShort) return toast('The event is before the start date');
    let evId = endBy === 'event' ? eventId : undefined;
    if (evId === 'new') {
      if (!newEvent.name.trim()) return toast('Name the event');
      evId = uid();
      actions().upsert('events', { id: evId, clientId: cid, name: newEvent.name.trim(), date: newEvent.date, priority: 'A', kind: 'competition' });
    }
    const plan: TrainingPlan = { id: uid(), clientId: cid, name: name ? `${name} prep` : `${nWeeks}-week plan`, goal: goal.trim() || undefined, start: weekStart(start), eventId: evId || undefined, blocks, status: 'active', createdAt: new Date().toISOString() };
    actions().upsert('plans', plan);
    toast('Plan created');
    onClose();
    nav(`/plans/${plan.id}`);
  };

  return (
    <Sheet open wide onClose={onClose} title="New training plan" footer={<Button variant="primary" block onClick={create} disabled={!cid || tooShort}>Create {nWeeks}-week plan</Button>}>
      <div className="stack">
        {!clientId && (
          <Field label="Athlete">
            <Select value={cid} onChange={(v) => { setCid(v); setEventId(''); }} options={clients.map((c) => ({ value: c.id, label: c.isSelf ? `${c.name} (you)` : c.name }))} />
          </Field>
        )}
        <div className="grid-2">
          <Field label="Starts the week of">
            <input className="input" type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
          </Field>
          <Field label="Ends">
            <Segmented value={endBy} onChange={setEndBy} options={[{ value: 'event', label: 'At an event' }, { value: 'weeks', label: 'After weeks' }]} />
          </Field>
        </div>
        {endBy === 'event' ? (
          <>
            <Field label="Peak for">
              <Select
                value={eventId || ''}
                onChange={setEventId}
                options={[{ value: '', label: 'Choose an event…' }, ...events.map((e) => ({ value: e.id, label: `${e.priority} · ${e.name} · ${fmtDay(e.date)}` })), { value: 'new', label: '+ New event' }]}
              />
            </Field>
            {eventId === 'new' && (
              <div className="grid-2">
                <Field label="Event name">
                  <TextInput value={newEvent.name} onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })} placeholder={client?.isSelf ? 'e.g. Half marathon' : 'e.g. Netball trials'} />
                </Field>
                <Field label="Event date">
                  <input className="input" type="date" value={newEvent.date} onChange={(e) => e.target.value && setNewEvent({ ...newEvent, date: e.target.value })} />
                </Field>
              </div>
            )}
          </>
        ) : (
          <div className="row-between">
            <span className="bold">Length</span>
            <Stepper value={weeks} onChange={setWeeks} min={1} max={52} format={(v) => `${v} wk`} />
          </div>
        )}
        <Field label="Model" hint={MODELS[model].about}>
          <Segmented<Model> value={model} onChange={setModel} options={(Object.keys(MODELS) as Model[]).map((m) => ({ value: m, label: MODELS[m].label }))} />
        </Field>
        <div className="row-between">
          <span className="bold">Sessions per week</span>
          <Stepper value={perWeek} onChange={setPerWeek} min={1} max={6} />
        </div>
        <div>
          <div className="label">Templates to rotate (edit days per block later)</div>
          <div className="chips wrap-chips mt-1">
            {data.templates.map((t) => {
              const on = tpls.includes(t.id);
              return (
                <button key={t.id} className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setTpls(on ? tpls.filter((x) => x !== t.id) : [...tpls, t.id])}>
                  {t.name}
                </button>
              );
            })}
          </div>
        </div>
        <Field label="Goal">
          <TextInput value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="e.g. +5 cm jump, sub-20 5k, 150 kg squat" />
        </Field>
        <div>
          <div className="label">Preview</div>
          {tooShort ? <p className="small muted mt-1">The event is before the start date.</p> : <PlanTimeline plan={preview} events={endDate ? [{ id: 'x', clientId: cid, name: name || 'Event', date: endDate, priority: 'A', kind: 'competition' }] : []} />}
        </div>
      </div>
    </Sheet>
  );
}

// ---------- Editing a block ----------

export function BlockSheet({ plan, block, onClose }: { plan: TrainingPlan; block?: PlanBlock; onClose: () => void }) {
  const templates = useStore((s) => s.data.templates);
  const prev = plan.blocks[plan.blocks.length - 1];
  const [b, setB] = useState<PlanBlock>(block ?? makeBlock('accumulation', 3, prev?.days ?? weekLayout(3, templates.slice(0, 2).map((t) => t.id))));
  const i = plan.blocks.findIndex((x) => x.id === b.id);
  const save = (blocks: PlanBlock[]) => {
    actions().patch('plans', plan.id, { blocks });
    onClose();
  };
  const move = (d: -1 | 1) => {
    const bs = plan.blocks.map((x) => (x.id === b.id ? b : x));
    [bs[i], bs[i + d]] = [bs[i + d], bs[i]];
    save(bs);
  };
  const setKind = (kind: BlockKind) => {
    const m = BLOCK_META[kind];
    const named = Object.values(BLOCK_META).some((x) => b.name.startsWith(x.label)) || !b.name;
    setB({ ...b, kind, volume: m.volume, rpe: m.rpe, name: named ? m.label : b.name });
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={block ? b.name || 'Block' : 'New block'}
      footer={
        <>
          {block && plan.blocks.length > 1 && (
            <Button variant="danger" aria-label="Delete block" onClick={() => save(plan.blocks.filter((x) => x.id !== b.id))}>
              <Trash2 size={18} aria-hidden />
            </Button>
          )}
          <Button variant="primary" block onClick={() => save(block ? plan.blocks.map((x) => (x.id === b.id ? b : x)) : [...plan.blocks, b])}>
            {block ? 'Save block' : 'Add block'}
          </Button>
        </>
      }
    >
      <div className="stack">
        <p className="small muted">{BLOCK_META[b.kind].about}</p>
        <div className="grid-2">
          <Field label="Type">
            <Select value={b.kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: BLOCK_META[k].label }))} />
          </Field>
          <Field label="Name">
            <TextInput value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} />
          </Field>
        </div>
        <Field label="Focus">
          <TextInput value={b.focus ?? ''} onChange={(e) => setB({ ...b, focus: e.target.value || undefined })} placeholder="e.g. Hypertrophy and aerobic base" />
        </Field>
        <div className="plan-steppers">
          <div className="row-between">
            <span className="bold">Weeks</span>
            <Stepper value={b.weeks} onChange={(v) => setB({ ...b, weeks: v })} min={1} max={16} />
          </div>
          <div className="row-between">
            <span className="bold">Volume</span>
            <Stepper value={b.volume} onChange={(v) => setB({ ...b, volume: v })} step={5} min={20} max={160} format={(v) => `${v}%`} />
          </div>
          <div className="row-between">
            <span className="bold">Target RPE</span>
            <Stepper value={b.rpe} onChange={(v) => setB({ ...b, rpe: v })} step={0.5} min={1} max={10} />
          </div>
        </div>
        <div className="card flush">
          <div className="list-item">
            <div className="grow">
              <div className="bold">Build each week</div>
              <div className="small faint">About +5% volume per week</div>
            </div>
            <Toggle on={b.build} onChange={(v) => setB({ ...b, build: v })} label="Build each week" />
          </div>
          <div className="list-item">
            <div className="grow">
              <div className="bold">Deload the last week</div>
              <div className="small faint">60% volume, RPE 2 lower</div>
            </div>
            <Toggle on={b.deloadLast} onChange={(v) => setB({ ...b, deloadLast: v })} label="Deload the last week" />
          </div>
        </div>
        <div>
          <div className="label">Week layout</div>
          <div className="week-layout mt-1">
            {DOW.map((d, di) => (
              <label key={d} className="field">
                <span className="xs muted">{d}</span>
                <select
                  className="select"
                  value={b.days[di] ?? ''}
                  onChange={(e) => setB({ ...b, days: b.days.map((x, j) => (j === di ? e.target.value || null : x)) })}
                >
                  <option value="">Rest</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
        <Field label="Notes">
          <TextInput value={b.notes ?? ''} onChange={(e) => setB({ ...b, notes: e.target.value || undefined })} placeholder="Key lifts, % of 1RM, conditioning targets" />
        </Field>
        {block && plan.blocks.length > 1 && (
          <div className="row">
            <Button size="sm" disabled={i <= 0} onClick={() => move(-1)}>
              <ArrowLeft size={16} aria-hidden /> Earlier
            </Button>
            <Button size="sm" disabled={i >= plan.blocks.length - 1} onClick={() => move(1)}>
              Later <ArrowRight size={16} aria-hidden />
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

// ---------- Planned sessions across all athletes ----------

export function usePlannedToday() {
  const data = useStore((s) => s.data);
  const t = today();
  return useMemo(
    () =>
      data.clients
        .filter((c) => c.status === 'active')
        .flatMap((c) => {
          const plan = activePlan(data.plans, c.id, t);
          const day = plan && plannedOn(plan, t);
          if (!plan || !day?.templateId) return [];
          const tpl = data.templates.find((x) => x.id === day.templateId);
          const done = data.sessions.some((s) => s.clientId === c.id && s.date === t && s.status === 'completed');
          return [{ client: c, plan, day, tpl, done }];
        }),
    [data, t],
  );
}

export function PlannedTodayRows() {
  const nav = useNavigate();
  const rows = usePlannedToday();
  return (
    <>
      {rows.map(({ client, plan, day, tpl, done }) => (
        <div key={client.id} className="list-item">
          <span className="status-bar" style={{ background: BLOCK_META[day.week.block.kind].color }} aria-hidden />
          <button className="grow" style={{ textAlign: 'left' }} onClick={() => nav(`/plans/${plan.id}`)}>
            <div className="bold truncate">
              {client.name.split(' ')[0]}
              {client.isSelf ? ' (you)' : ''} · {tpl?.name ?? 'Session'}
            </div>
            <div className="small muted truncate">
              {day.week.block.name} wk {day.week.weekInBlock}
              {day.week.deload ? ' · deload' : ''} · RPE {day.week.rpe}
            </div>
          </button>
          {done ? (
            <span className="pill good">
              <CalendarCheck size={14} aria-hidden /> Done
            </span>
          ) : (
            <button
              className="row-action"
              onClick={() => {
                const id = actions().startSession(client.id, { templateId: tpl?.id, planId: plan.id });
                nav(`/workout/${id}`);
              }}
            >
              Start
            </button>
          )}
        </div>
      ))}
    </>
  );
}

export function NewBlockButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="tl-add" onClick={onClick}>
      <Plus size={16} aria-hidden /> Add block
    </button>
  );
}

export { DOW, EVENT_KIND };
