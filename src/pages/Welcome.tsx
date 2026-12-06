import { useState } from 'react';
import { ArrowRight, HardDrive } from 'lucide-react';
import { FinishPicker } from '../components/DisplaySettings';
import { Logo } from '../components/Layout';
import { Button, Field, Segmented, Select, TextInput, toast } from '../components/ui';
import { CURRENCIES } from './Settings';
import { actions, useStore } from '../lib/store';
import { buildDemoData } from '../lib/seed/demo';
import type { Units } from '../lib/types';
// Photo by Victor Freitas, Unsplash (photo-1517836357463-d25dfeac3438).
import deadlift from '../assets/deadlift.webp';

export default function Welcome() {
  const [step, setStep] = useState<'intro' | 'setup'>('intro');
  const [name, setName] = useState('');
  const [business, setBusiness] = useState('');
  const defaults = useStore((s) => s.data.settings);
  const [units, setUnits] = useState<Units>(defaults.units);
  const [currency, setCurrency] = useState(defaults.currency);
  const persistent = useStore((s) => s.persistent);

  function switchStep(next: typeof step) {
    setStep(next);
    window.scrollTo(0, 0);
  }

  function loadDemo() {
    actions().replaceAll(buildDemoData());
    toast('Demo studio loaded');
  }

  function start() {
    actions().updateSettings({ trainerName: name.trim(), businessName: business.trim() || 'My Studio', units, currency, onboarded: true });
  }

  return (
    <div className="studio-cover">
      <header className="cover-masthead">
        <div className="masthead-inner">
          <div className="brand-lockup"><Logo size={26} /><span>Training journal</span></div>
          <FinishPicker />
        </div>
      </header>
      <main className="cover-content">
        {step === 'intro' ? (
          <>
            <section className="journal-cover">
              <img src={deadlift} alt="An athlete taking hold of a loaded barbell" fetchPriority="high" />
              <div className="cover-title">
                <h1>Setbook</h1>
                <p>A coach’s log for sessions, lifts<br />and client progress.</p>
              </div>
            </section>
            <div className="entry-options">
              <button onClick={() => switchStep('setup')}>
                <span><strong>Create a studio</strong><small>Start with your own clients and schedule.</small></span>
                <ArrowRight size={22} aria-hidden />
              </button>
              <button onClick={loadDemo}>
                <span><strong>Open demo studio</strong><small>Explore five clients and their training history.</small></span>
                <ArrowRight size={22} aria-hidden />
              </button>
            </div>
          </>
        ) : (
          <section className="studio-setup">
            <h1>Set up your studio</h1>
            <form className="stack" onSubmit={(e) => { e.preventDefault(); start(); }}>
              <Field label="Your name"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Coach Alex" autoComplete="name" /></Field>
              <Field label="Business name"><TextInput value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="e.g. Peak Performance PT" autoComplete="organization" /></Field>
              <fieldset className="studio-units">
                <legend className="label">Units</legend>
                <Segmented value={units} onChange={setUnits} options={[{ value: 'metric', label: 'Metric (kg, cm)' }, { value: 'imperial', label: 'Imperial (lb, in)' }]} />
              </fieldset>
              <Field label="Currency" hint="Used for packages and revenue">
                <Select value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
              </Field>
              <div className="cover-actions">
                <Button type="submit" variant="primary">Create studio <ArrowRight size={16} /></Button>
                <Button type="button" variant="ghost" onClick={() => switchStep('intro')}>Back</Button>
              </div>
            </form>
          </section>
        )}
        <p className="storage-note"><HardDrive size={15} aria-hidden />{persistent ? 'Records are saved on this device.' : 'Temporary storage. Changes will be lost when you close this page.'}</p>
      </main>
    </div>
  );
}
