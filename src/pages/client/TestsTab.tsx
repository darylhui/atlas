import { useMemo, useState } from 'react';
import { Gauge, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { actions, useStore } from '../../lib/store';
import type { Client, TestDef, TestResult, TestUnit } from '../../lib/types';
import { testSummaries, testValue, type TestSummary } from '../../lib/analytics/periodization';
import { TEST_CATEGORY } from '../../lib/seed/tests';
import { fmtDay, fmtNum, fromDisplayWeight, round, today, toDisplayWeight, uid, weightUnit } from '../../lib/util';
import { ChartCard, LineChart, Sparkline } from '../../components/charts';
import { Button, confirmDialog, Empty, Field, ListItem, NumberInput, Segmented, Select, Sheet, TextInput, toast } from '../../components/ui';

function Change({ pct, label }: { pct?: number; label: string }) {
  if (pct == null || Math.abs(pct) < 0.05) return <span className="faint">{label}: no change</span>;
  const good = pct > 0;
  return (
    <span className={good ? 'delta-good' : 'delta-bad'}>
      {good ? <TrendingUp size={13} aria-hidden /> : <TrendingDown size={13} aria-hidden />} {good ? 'better' : 'worse'} {fmtNum(Math.abs(pct))}% {label}
    </span>
  );
}

export default function TestsTab({ client }: { client: Client }) {
  const data = useStore((s) => s.data);
  const units = data.settings.units;
  const [logging, setLogging] = useState<string | true>();
  const [open, setOpen] = useState<string>();
  const sums = useMemo(() => testSummaries(data.testDefs, data.testResults, client.id), [data.testDefs, data.testResults, client.id]);
  const sel = sums.find((s) => s.def.id === open);
  const improving = sums.filter((s) => (s.sinceFirst ?? 0) > 0.05).length;

  return (
    <div className="stack-lg">
      <div className="row-between">
        <p className="small muted grow">
          {sums.length ? `${sums.length} tests tracked · ${improving} improved since first test` : 'Jumps, sprints, aerobic tests and strength benchmarks, tracked over time.'}
        </p>
        <Button variant="primary" onClick={() => setLogging(true)}>
          <Plus size={18} aria-hidden /> Log test
        </Button>
      </div>

      {sums.length ? (
        <div className="test-grid">
          {sums.map((s) => (
            <button key={s.def.id} className="card card-press" onClick={() => setOpen(s.def.id)}>
              <div className="row-between">
                <span className="eyebrow">{TEST_CATEGORY[s.def.category]}</span>
                <span className="xs faint">{fmtDay(s.latest.date)}</span>
              </div>
              <div className="bold mt-1">{s.def.name}</div>
              <div className="row-between mt-1">
                <span className="stat-value" style={{ marginTop: 0 }}>
                  {testValue(s.latest.value, s.def, units)}
                </span>
                {s.results.length > 1 && <Sparkline values={s.results.map((r) => (s.def.better === 'higher' ? r.value : -r.value))} />}
              </div>
              <div className="xs mt-1">
                <Change pct={s.sinceFirst} label={`since ${fmtDay(s.results[0].date)}`} />
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty icon={<Gauge />} title="No tests logged">
            Test every 4–6 weeks, usually at the end of a deload week, so results compare fairly.
          </Empty>
        </div>
      )}

      {sel && <TestDetailSheet s={sel} onClose={() => setOpen(undefined)} onLog={() => setLogging(sel.def.id)} />}
      {logging && <LogTestSheet clientId={client.id} testId={logging === true ? undefined : logging} onClose={() => setLogging(undefined)} />}
    </div>
  );
}

function TestDetailSheet({ s, onClose, onLog }: { s: TestSummary; onClose: () => void; onLog: () => void }) {
  const units = useStore((x) => x.data.settings.units);
  const kg = s.def.unit === 'kg';
  const show = (v: number) => (kg ? toDisplayWeight(v, units) : v);
  return (
    <Sheet open wide onClose={onClose} title={s.def.name} footer={<Button variant="primary" block onClick={onLog}><Plus size={18} aria-hidden /> Log result</Button>}>
      <div className="stack">
        <div className="grid-3">
          <div className="stat">
            <div className="stat-label">Latest</div>
            <div className="stat-value">{testValue(s.latest.value, s.def, units)}</div>
          </div>
          <div className="stat">
            <div className="stat-label">Best</div>
            <div className="stat-value">{testValue(s.best, s.def, units)}</div>
          </div>
          <div className="stat">
            <div className="stat-label">Tests</div>
            <div className="stat-value">{s.results.length}</div>
          </div>
        </div>
        <div className="small">
          <Change pct={s.sincePrev} label="vs last test" /> · <Change pct={s.sinceFirst} label="since first" />
        </div>
        {s.results.length > 1 && (
          <ChartCard
            title="History"
            subtitle={s.def.better === 'lower' ? 'Lower is better' : 'Higher is better'}
            table={{ columns: ['Date', 'Result', 'Notes'], rows: [...s.results].reverse().map((r) => [fmtDay(r.date, { year: true }), testValue(r.value, s.def, units), r.notes ?? '']) }}
          >
            <LineChart ariaLabel={`${s.def.name} over time`} series={[{ name: s.def.name, color: 'var(--series-1)', points: s.results.map((r) => ({ x: r.date, y: round(show(r.value), 2) })) }]} yFormat={(v) => fmtNum(v, s.def.unit === 's' ? 2 : 1)} tipFormat={(v) => `${v} ${kg ? weightUnit(units) : s.def.unit}`} />
          </ChartCard>
        )}
        {s.def.how && <p className="small muted">How: {s.def.how}</p>}
        <div className="card flush">
          {[...s.results].reverse().map((r) => (
            <ListItem
              key={r.id}
              title={testValue(r.value, s.def, units)}
              subtitle={[fmtDay(r.date, { weekday: true, year: true }), r.notes].filter(Boolean).join(' · ')}
              chevron={false}
              right={
                <button
                  className="icon-btn plain"
                  aria-label={`Delete result from ${fmtDay(r.date)}`}
                  onClick={async () => {
                    if (await confirmDialog({ title: 'Delete this result?', confirm: 'Delete', danger: true })) actions().remove('testResults', r.id);
                  }}
                >
                  <Trash2 size={16} aria-hidden />
                </button>
              }
            />
          ))}
        </div>
      </div>
    </Sheet>
  );
}

const UNITS: TestUnit[] = ['cm', 'm', 's', 'kg', 'reps', 'level', 'bpm', 'ml/kg/min', 'W', '%'];

function LogTestSheet({ clientId, testId, onClose }: { clientId: string; testId?: string; onClose: () => void }) {
  const defs = useStore((s) => s.data.testDefs);
  const units = useStore((s) => s.data.settings.units);
  const [id, setId] = useState(testId ?? defs[0]?.id ?? '');
  const [date, setDate] = useState(today());
  const [value, setValue] = useState<number>();
  const [mins, setMins] = useState<number>();
  const [notes, setNotes] = useState('');
  const [custom, setCustom] = useState<TestDef>();
  const def = defs.find((d) => d.id === id);
  const long = def?.unit === 's' && (id === 'run-2400' || id === 'row-2000' || (mins ?? 0) > 0);

  const save = () => {
    if (!def || value == null) return toast('Enter a result');
    const raw = long ? (mins ?? 0) * 60 + value : value;
    const result: TestResult = { id: uid(), clientId, testId: def.id, date, value: def.unit === 'kg' ? fromDisplayWeight(raw, units) : raw, notes: notes.trim() || undefined };
    actions().upsert('testResults', result);
    toast('Result saved');
    onClose();
  };

  if (custom)
    return (
      <Sheet
        open
        onClose={() => setCustom(undefined)}
        title="New test"
        footer={
          <Button
            variant="primary"
            block
            onClick={() => {
              if (!custom.name.trim()) return toast('Name the test');
              actions().upsert('testDefs', { ...custom, name: custom.name.trim() });
              setId(custom.id);
              setCustom(undefined);
            }}
          >
            Add test
          </Button>
        }
      >
        <div className="stack">
          <Field label="Name">
            <TextInput value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="e.g. 30 m flying sprint" autoFocus />
          </Field>
          <div className="grid-2">
            <Field label="Unit">
              <Select value={custom.unit} onChange={(v) => setCustom({ ...custom, unit: v })} options={UNITS.map((u) => ({ value: u, label: u }))} />
            </Field>
            <Field label="Type">
              <Select value={custom.category} onChange={(v) => setCustom({ ...custom, category: v })} options={(Object.keys(TEST_CATEGORY) as TestDef['category'][]).map((c) => ({ value: c, label: TEST_CATEGORY[c] }))} />
            </Field>
          </div>
          <Field label="Better result">
            <Segmented value={custom.better} onChange={(v) => setCustom({ ...custom, better: v })} options={[{ value: 'higher', label: 'Higher' }, { value: 'lower', label: 'Lower' }]} />
          </Field>
          <Field label="How to test">
            <TextInput value={custom.how ?? ''} onChange={(e) => setCustom({ ...custom, how: e.target.value || undefined })} />
          </Field>
        </div>
      </Sheet>
    );

  return (
    <Sheet open onClose={onClose} title="Log a test" footer={<Button variant="primary" block onClick={save}>Save result</Button>}>
      <div className="stack">
        <Field label="Test" hint={def?.how}>
          <Select
            value={id}
            onChange={setId}
            options={(Object.keys(TEST_CATEGORY) as TestDef['category'][]).flatMap((c) => defs.filter((d) => d.category === c).map((d) => ({ value: d.id, label: `${TEST_CATEGORY[c]} · ${d.name}` })))}
          />
        </Field>
        <button className="section-link" style={{ alignSelf: 'flex-start' }} onClick={() => setCustom({ id: uid(), name: '', unit: 'cm', better: 'higher', category: 'other', custom: true })}>
          + Create your own test
        </button>
        <div className="grid-2">
          <Field label="Date">
            <input className="input" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </Field>
          {long ? (
            <Field label="Time">
              <div className="row" style={{ gap: 6 }}>
                <NumberInput value={mins} onChange={setMins} decimal={false} suffix="min" />
                <NumberInput value={value} onChange={setValue} suffix="s" />
              </div>
            </Field>
          ) : (
            <Field label="Result">
              <NumberInput value={value} onChange={setValue} suffix={def?.unit === 'kg' ? weightUnit(units) : def?.unit} />
            </Field>
          )}
        </div>
        <Field label="Notes">
          <TextInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Surface, footwear, how they felt" />
        </Field>
      </div>
    </Sheet>
  );
}
