const DOWNS = [['1', '1st'], ['2', '2nd'], ['3', '3rd'], ['4', '4th'], ['rz', 'Red zone', 'RZ']];
const DISTANCES = [['short', 'Short'], ['mid', 'Mid'], ['long', 'Long']];

// Stays above the bottom nav so the next situation is one or two taps away and
// the calls never move. A new down keeps the last distance; first down starts long.
export default function SituationBar({ down, distance, onChange }) {
  const numbered = ['1', '2', '3', '4'].includes(String(down));
  const chooseDown = id => {
    if (id === String(down)) onChange('base', '');
    else if (id === 'rz') onChange('rz', '');
    else onChange(id, id === '1' ? 'long' : distance || 'mid');
  };
  return <div className="situation-bar" role="group" aria-label="Down and distance">
    <div className="situation-bar__row">
      {DOWNS.map(([id, label, short]) => <button key={id} type="button" aria-label={short ? label : `${label} down`} aria-pressed={id === String(down)} onClick={() => chooseDown(id)}>{short || label}</button>)}
      <span className="situation-bar__divider" aria-hidden="true" />
      {DISTANCES.map(([id, label]) => <button key={id} type="button" disabled={!numbered} aria-pressed={numbered && distance === id} onClick={() => onChange(String(down), id)}>{label}</button>)}
    </div>
  </div>;
}
