import { useState } from 'react';
import { PLAYS } from '../../data/plays.js';
import SetupDialog from '../SetupDialog.jsx';
import PlayDiagram, { PlayThumb } from './PlayDiagram.jsx';
import useDiagrams from './useDiagrams.js';

const TYPES = [['ALL', 'All'], ['MAN', 'Man'], ['ZONE', 'Zone'], ['MATCH', 'Match'], ['BLITZ', 'Blitz']];
const typeName = badge => TYPES.find(([id]) => id === badge)?.[1] || badge;

// Filterable wall of play diagrams. onPick gets the play and the list on screen.
export function PlayGrid({ formation, selected, diagrammedOnly = false, onPick }) {
  const data = useDiagrams();
  const [type, setType] = useState('ALL');
  const drawn = data?.DIAGRAMS?.[formation]?.plays || {};
  const plays = (PLAYS[formation] || []).filter(p => !diagrammedOnly || drawn[p.n]);
  if (!plays.length) return null;
  const shown = plays.filter(p => type === 'ALL' || p.badge === type);
  return <section aria-label={`Plays in ${formation}`}>
    <div className="pb-filters" role="group" aria-label="Filter plays by type">
      {TYPES.map(([id, label]) => { const n = id === 'ALL' ? plays.length : plays.filter(p => p.badge === id).length;
        return n > 0 && <button key={id} type="button" aria-pressed={type === id} onClick={() => setType(id)}>{label} {n}</button>; })}
    </div>
    <div className="pb-grid">
      {shown.map(play => <button type="button" className="pb-play" key={play.n} aria-current={selected === play.n || undefined} onClick={() => onPick(play.n, shown.map(p => p.n))}>
        <PlayThumb data={data} formation={formation} call={play.n} />
        <strong>{play.n}</strong><span className="pb-type">{typeName(play.badge)}</span>
      </button>)}
    </div>
  </section>;
}

export default function PlayBrowser({ formation, onCustomize }) {
  const data = useDiagrams();
  const [open, setOpen] = useState(null);
  const at = open ? open.list.indexOf(open.call) : -1;
  const go = step => setOpen({ ...open, call: open.list[at + step] });
  const badge = open && PLAYS[formation].find(p => p.n === open.call)?.badge;
  return <>
    <PlayGrid formation={formation} onPick={(call, list) => setOpen({ call, list })} />
    {open && <SetupDialog wide title={open.call} description={`${formation} · ${typeName(badge)}`} closeLabel="Close" onClose={() => setOpen(null)}>
      <PlayDiagram key={open.call} formation={formation} call={open.call} tall />
      <div className="pb-actions">
        <button type="button" className="pb-step" disabled={at <= 0} aria-label="Previous play" onClick={() => go(-1)}>‹</button>
        {onCustomize && data?.DIAGRAMS?.[formation]?.plays[open.call] && <button type="button" className="pb-primary" onClick={() => onCustomize(formation, open.call)}>Customize this play</button>}
        <button type="button" className="pb-step" disabled={at >= open.list.length - 1} aria-label="Next play" onClick={() => go(1)}>›</button>
      </div>
    </SetupDialog>}
  </>;
}
