import type { TestDef } from '../types';

type Row = [id: string, name: string, unit: TestDef['unit'], better: TestDef['better'], category: TestDef['category'], how: string];

const rows: Row[] = [
  ['cmj', 'Countermovement jump', 'cm', 'higher', 'power', 'Hands on hips, best of 3 on a jump mat or app.'],
  ['squat-jump', 'Squat jump', 'cm', 'higher', 'power', 'Pause 2 s at 90° knee bend, no countermovement. Best of 3.'],
  ['broad-jump', 'Standing broad jump', 'cm', 'higher', 'power', 'Two-foot take-off and landing, measure to the heel. Best of 3.'],
  ['mbt-chest', 'Medicine ball chest throw (3 kg)', 'cm', 'higher', 'power', 'Seated against a wall. Best of 3.'],
  ['sprint-10', '10 m sprint', 's', 'lower', 'speed', 'Standing start, timing gates if possible. Best of 3.'],
  ['sprint-20', '20 m sprint', 's', 'lower', 'speed', 'Standing start. Best of 3.'],
  ['sprint-40', '40 m sprint', 's', 'lower', 'speed', 'Standing start. Best of 2.'],
  ['pro-agility', '5-10-5 pro agility', 's', 'lower', 'speed', 'Start in the middle, touch each line. Best of 2 each way.'],
  ['yoyo-ir1', 'Yo-Yo intermittent recovery 1', 'm', 'higher', 'endurance', 'Total distance covered.'],
  ['beep', 'Multi-stage fitness (beep) test', 'level', 'higher', 'endurance', 'Last level fully completed, e.g. 10.5.'],
  ['run-2400', '2.4 km run', 's', 'lower', 'endurance', 'Flat course or track. Enter the time in seconds.'],
  ['row-2000', '2,000 m row', 's', 'lower', 'endurance', 'Concept2, damper 4–6. Enter the time in seconds.'],
  ['vo2max', 'VO₂max (estimated)', 'ml/kg/min', 'higher', 'endurance', 'From a lab test, watch or field-test formula.'],
  ['ftp', 'Cycling FTP', 'W', 'higher', 'endurance', '20-minute test × 0.95, or a ramp test.'],
  ['rhr', 'Resting heart rate', 'bpm', 'lower', 'endurance', 'First thing in the morning, lying down.'],
  ['1rm-squat', 'Back squat 1RM', 'kg', 'higher', 'strength', 'Tested or estimated from a heavy set.'],
  ['1rm-bench', 'Bench press 1RM', 'kg', 'higher', 'strength', 'Tested or estimated from a heavy set.'],
  ['1rm-deadlift', 'Deadlift 1RM', 'kg', 'higher', 'strength', 'Tested or estimated from a heavy set.'],
  ['imtp', 'Isometric mid-thigh pull', 'kg', 'higher', 'strength', 'Peak force on a force plate, in kg.'],
  ['grip', 'Grip strength (best hand)', 'kg', 'higher', 'strength', 'Hand dynamometer, best of 3.'],
  ['pushups', 'Max push-ups', 'reps', 'higher', 'strength', 'Chest to fist height, no rest at the top.'],
  ['pullups', 'Max pull-ups', 'reps', 'higher', 'strength', 'Dead hang to chin over bar.'],
  ['sit-reach', 'Sit and reach', 'cm', 'higher', 'mobility', 'Distance past the toes, best of 3.'],
  ['ankle-dorsi', 'Knee-to-wall (ankle)', 'cm', 'higher', 'mobility', 'Toe distance from the wall, worse side.'],
  ['body-fat', 'Body fat', '%', 'lower', 'other', 'Same method and time of day each time.'],
];

export const TEST_DEFS: TestDef[] = rows.map(([id, name, unit, better, category, how]) => ({ id, name, unit, better, category, how }));

export const TEST_CATEGORY: Record<TestDef['category'], string> = {
  power: 'Power',
  speed: 'Speed & agility',
  endurance: 'Endurance',
  strength: 'Strength',
  mobility: 'Mobility',
  other: 'Other',
};
