import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote, Calculator, CalendarDays, CalendarRange, ClipboardList, MapPin, UserRound, MonitorSmartphone, Settings, Share, Smartphone, Timer } from 'lucide-react';
import { useData, useSettings } from '../lib/store';
import { Logo } from '../components/Layout';
import { ClientPicker } from '../components/sheets';
import { Card, ListItem, Page, Section, Sheet } from '../components/ui';
import { fs } from '../lib/display';

export default function More() {
  const nav = useNavigate();
  const settings = useSettings();
  const self = useData((d) => d.clients.find((c) => c.isSelf));
  const [pick, setPick] = useState(false);
  const [install, setInstall] = useState(false);
  const standalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone);

  const icon = (I: typeof Settings) => (
    <div className="icon-tile sm">
      <I size={19} aria-hidden />
    </div>
  );

  return (
    <Page title="More" measure>
      <Card>
        <div className="row">
          <Logo size={44} />
          <div>
            <div className="bold" style={{ fontSize: fs(17) }}>
              {settings.businessName || 'Setbook'}
            </div>
            <div className="small faint">{settings.trainerName || 'Personal trainer'}</div>
          </div>
        </div>
      </Card>
      <Section title="Coaching">
      <div className="card flush">
        <ListItem icon={icon(CalendarDays)} title="Schedule" subtitle="PT sessions and group classes by week" onClick={() => nav('/schedule')} />
        <ListItem icon={icon(Timer)} title="Classes" subtitle="Studio timetable, lesson programmes, class timer" onClick={() => nav('/classes')} />
        <ListItem icon={icon(ClipboardList)} title="Library" subtitle="PT templates, class lessons & exercises" onClick={() => nav('/library')} />
        <ListItem icon={icon(CalendarRange)} title="Plans & events" subtitle="Periodized plans, key events, compliance" onClick={() => nav('/plans')} />
        {self ? <ListItem icon={icon(UserRound)} title="My training" subtitle="Your own plan, sessions and tests" onClick={() => nav(`/clients/${self.id}?tab=plan`)} /> : <ListItem icon={icon(UserRound)} title="Track your own training" subtitle="Add yourself as an athlete" onClick={() => nav('/clients/new?self=1')} />}
        <ListItem icon={icon(MapPin)} title="Locations" subtitle="Gyms and their machines" onClick={() => nav('/locations')} />
        <ListItem icon={icon(MonitorSmartphone)} title="Client view" subtitle="Hand your device to a client" onClick={() => setPick(true)} />
        <ListItem icon={icon(Calculator)} title="Coach tools" subtitle="1RM, plates, interval timer, RPE chart" onClick={() => nav('/tools')} />
      </div>
      </Section>
      <Section title="Manage">
      <div className="card flush">
        <ListItem icon={icon(Banknote)} title="Business" subtitle="Revenue, renewals, attendance" onClick={() => nav('/business')} />
        <ListItem icon={icon(Settings)} title="Settings & backup" subtitle="Display, text size, units, PIN, backup" onClick={() => nav('/settings')} />
        {!standalone && !__SINGLE_FILE__ && <ListItem icon={icon(Smartphone)} title="Install on iPhone / iPad" subtitle="Full-screen app from your Home Screen" onClick={() => setInstall(true)} />}
      </div>
      </Section>

      <ClientPicker open={pick} onClose={() => setPick(false)} title="Open client view for…" onPick={(c) => nav(`/client-mode/${c.id}`)} />
      <Sheet open={install} onClose={() => setInstall(false)} title="Add Setbook to your Home Screen">
        <ol className="stack" style={{ paddingLeft: 20, margin: 0 }}>
          <li>
            Open this page in <b>Safari</b>.
          </li>
          <li>
            Tap the <b>Share</b> button <Share size={16} style={{ verticalAlign: '-3px' }} /> in the toolbar.
          </li>
          <li>
            Choose <b>Add to Home Screen</b>, then <b>Add</b>.
          </li>
          <li>Launch Setbook from the new icon — it opens full screen, works offline, and keeps your data on the device.</li>
        </ol>
        <p className="small faint mt-2">Tip: export a backup from Settings regularly, since data lives on this device only.</p>
      </Sheet>
    </Page>
  );
}
