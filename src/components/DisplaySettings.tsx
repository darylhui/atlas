import { ChevronDown } from 'lucide-react';
import { DEFAULTS, TEXT_SIZES, useDisplay, type ThemePref } from '../lib/display';
import { Card, Section, Toggle } from './ui';

export function FinishPicker() {
  const theme = useDisplay((s) => s.theme);
  const set = useDisplay((s) => s.set);
  return (
    <label className="finish-picker">
      <span>Finish</span>
      <span className="finish-control">
        <select value={theme} onChange={(e) => set({ theme: e.target.value as ThemePref })}>
          <option value="dark">Graphite</option>
          <option value="steel">Brushed steel</option>
          <option value="light">Newsprint</option>
          <option value="system">Match system</option>
        </select>
        <ChevronDown size={14} aria-hidden />
      </span>
    </label>
  );
}

export function DisplaySettings() {
  const d = useDisplay();
  const idx = Math.max(0, TEXT_SIZES.findIndex((t) => t.value === d.textScale));
  const size = TEXT_SIZES[idx] ?? TEXT_SIZES[1];
  const isDefault = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]).every((k) => d[k] === DEFAULTS[k]);

  return (
    <Section
      title="Display & text size"
      action={
        !isDefault ? (
          <button className="section-link" onClick={() => d.set(DEFAULTS)}>
            Reset
          </button>
        ) : undefined
      }
    >
      <div className="stack">
        <Card>
          <FinishPicker />
        </Card>

        <Card>
          <div className="row-between">
            <div className="card-title">Text size</div>
            <span className="small muted">{size.label}</span>
          </div>
          <div className="row mt-2" style={{ gap: 12 }}>
            <span aria-hidden style={{ fontSize: 13, fontWeight: 600 }}>
              A
            </span>
            <input
              className="range grow"
              type="range"
              min={0}
              max={TEXT_SIZES.length - 1}
              step={1}
              value={idx}
              aria-label="Text size"
              aria-valuetext={size.label}
              onChange={(e) => d.set({ textScale: TEXT_SIZES[Number(e.target.value)].value })}
            />
            <span aria-hidden style={{ fontSize: 22, fontWeight: 600 }}>
              A
            </span>
          </div>
          <div className="text-size-preview mt-2">
            <div className="card-title">Back Squat · 3 × 8</div>
            <div className="small muted">Last time 100 kg × 8.</div>
          </div>
        </Card>

        <div className="card flush">
          <div className="list-item">
            <div className="grow">
              <div className="bold">Liquid Glass</div>
              <div className="small faint">Floating, translucent tab bar, buttons and sheets. Off gives the solid, hairline look.</div>
            </div>
            <Toggle on={d.glass} onChange={(v) => d.set({ glass: v })} label="Liquid Glass" />
          </div>
          <div className="list-item">
            <div className="grow">
              <div className="bold">Bold text</div>
              <div className="small faint">Heavier type everywhere for easier reading</div>
            </div>
            <Toggle on={d.boldText} onChange={(v) => d.set({ boldText: v })} label="Bold text" />
          </div>
          <div className="list-item">
            <div className="grow">
              <div className="bold">Reduce transparency</div>
              <div className="small faint">Solid backgrounds instead of glass on bars, buttons and sheets</div>
            </div>
            <Toggle on={d.reduceTransparency} onChange={(v) => d.set({ reduceTransparency: v })} label="Reduce transparency" />
          </div>
        </div>
      </div>
    </Section>
  );
}
