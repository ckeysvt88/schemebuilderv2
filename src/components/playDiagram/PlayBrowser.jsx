import { useState } from 'react';
import { PLAYS } from '../../data/plays.js';
import PlayDiagram, { PlayThumb } from './PlayDiagram.jsx';
import useDiagrams from './useDiagrams.js';

const TYPES = [['ALL', 'All'], ['MAN', 'Man'], ['ZONE', 'Zone'], ['MATCH', 'Match'], ['BLITZ', 'Blitz']];
const typeName = badge => TYPES.find(([id]) => id === badge)?.[1] || badge;

export default function PlayBrowser({ formation, onCustomize }) {
  const data = useDiagrams();
  const [type, setType] = useState('ALL');
  const [open, setOpen] = useState(null);
  const plays = PLAYS[formation] || [];
  if (!plays.length) return null;
  const shown = plays.filter(p => type === 'ALL' || p.badge === type);
  return <section aria-label={`Every play in ${formation}`}>
    <div className="pb-filters" role="group" aria-label="Filter plays by type">
      {TYPES.map(([id, label]) => { const n = id === 'ALL' ? plays.length : plays.filter(p => p.badge === id).length;
        return n > 0 && <button key={id} type="button" aria-pressed={type === id} onClick={() => { setType(id); setOpen(null); }}>{label} {n}</button>; })}
    </div>
    <div className="pb-grid">
      {shown.map(play => open === play.n
        ? <div className="pb-open" key={play.n} ref={el => el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}>
          <h4>{play.n}</h4>
          <PlayDiagram formation={formation} call={play.n} />
          <div className="pb-actions">
            <button type="button" onClick={() => setOpen(null)}>Close</button>
            {onCustomize && data?.DIAGRAMS?.[formation]?.plays[play.n] && <button type="button" className="pb-primary" onClick={() => onCustomize(formation, play.n)}>Customize this play</button>}
          </div>
        </div>
        : <button type="button" className="pb-play" key={play.n} onClick={() => setOpen(play.n)}>
          <PlayThumb data={data} formation={formation} call={play.n} />
          <strong>{play.n}</strong><span className="pb-type">{typeName(play.badge)}</span>
        </button>)}
    </div>
  </section>;
}
