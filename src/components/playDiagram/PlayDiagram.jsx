import { useId, useState } from 'react';
import { JOBS, decodePlay, jobText, playSummary, userDefender, zoneRadius } from './diagram.js';
import useDiagrams from './useDiagrams.js';
import './playDiagram.css';

function Field({ clip, k }) {
  return <g aria-hidden="true">
    <rect width="1000" height={450 * k} fill="var(--pd-turf)" />
    <g clipPath={`url(#${clip})`}>
      {[0, 2, 4].map(i => <rect key={i} y={(i * 80 - 14) * k} width="1000" height={80 * k} fill="var(--pd-stripe)" />)}
      {[66, 146, 226, 306].map(y => <line key={y} x1="0" x2="1000" y1={y * k} y2={y * k} stroke="var(--pd-line)" strokeWidth="2" />)}
      {[330, 670].map(x => Array.from({ length: 20 }, (_, i) => <line key={`${x}-${i}`} x1={x - 7} x2={x + 7} y1={(2 + i * 16) * k} y2={(2 + i * 16) * k} stroke="var(--pd-line)" strokeWidth="2" />))}
      <line x1="0" x2="1000" y1={390 * k} y2={390 * k} stroke="var(--pd-los)" strokeWidth="4" />
    </g>
  </g>;
}

function Marker({ player, active, you }) {
  const { x, y, id } = player, color = active || you ? 'var(--pd-you)' : '#fff';
  if (/^(DT|NT|REDG|LEDG|RRE|RLE|RE$|LE$)/.test(id)) return <rect x={x - 11} y={y - 11} width="22" height="22" rx="3" fill={color} />;
  if (/^(CB|SLCB|FS|SS)/.test(id)) return <path d={`M${x - 10} ${y - 10}L${x + 10} ${y + 10}M${x + 10} ${y - 10}L${x - 10} ${y + 10}`} stroke={color} strokeWidth="7" strokeLinecap="round" />;
  return <circle cx={x} cy={y} r="12" fill={color} />;
}

// Put the label on a free side: away from his own line and the next defender.
function youLabel(p, players) {
  const crowded = dir => players.some(o => o.id !== p.id && Math.abs(o.y - p.y) < 45 && (o.x - p.x) * dir > 0 && (o.x - p.x) * dir < 130);
  const away = p.ex > p.x ? -1 : 1;
  const dir = [away, -away].find(d => !crowded(d) && p.x + d * 110 > 0 && p.x + d * 110 < 1000);
  return dir ? { x: p.x + dir * 34, y: p.y + 11, textAnchor: dir > 0 ? 'start' : 'end' } : { x: p.x, y: p.y + (p.ey < p.y ? 56 : -34), textAnchor: 'middle' };
}

// tall stretches the depth of the field, not the symbols, for the pop-out.
function Art({ players: source, full, tall, selected, onSelect, you, label }) {
  const k = tall ? 1.7 : 1;
  const players = tall ? source.map(p => ({ ...p, y: p.y * k, ey: p.ey * k })) : source;
  const uid = useId().replace(/:/g, '');
  const zones = players.filter(p => !['rush', 'contain', 'man', 'spy'].includes(p.job));
  const dim = p => selected && selected !== p.id ? .28 : 1;
  return <svg className="pd-art" viewBox={`0 0 1000 ${450 * k}`} role={full ? 'group' : 'img'} aria-label={label}>
    <defs>
      <clipPath id={`${uid}c`}><rect width="1000" height={450 * k} /></clipPath>
      {['rush', 'contain'].map(job => <marker key={job} id={`${uid}${job}`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill={JOBS[job].color} /></marker>)}
    </defs>
    <Field clip={`${uid}c`} k={k} />
    {zones.map(p => { const [rx, ry] = zoneRadius(p); return <ellipse key={p.id} cx={p.ex} cy={p.ey} rx={rx} ry={ry * (k > 1 ? 1.25 : 1)} fill={JOBS[p.job].color} fillOpacity=".3" stroke={JOBS[p.job].color} strokeOpacity=".75" strokeWidth="3" opacity={dim(p)} />; })}
    {players.map(p => p.job === 'spy' ? <circle key={p.id} cx={p.x} cy={p.y} r="32" fill={JOBS.spy.color} fillOpacity=".32" stroke={JOBS.spy.color} strokeWidth="3" opacity={dim(p)} />
      : p.job === 'man' ? <circle key={p.id} cx={p.x} cy={p.y} r="23" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeDasharray="8 7" opacity={dim(p)} />
        : <line key={p.id} x1={p.x} y1={p.y} x2={p.ex} y2={p.ey} stroke={JOBS[p.job].color} strokeWidth={full ? 8 : 10} strokeLinecap="round" opacity={dim(p)}
          markerEnd={['rush', 'contain'].includes(p.job) ? `url(#${uid}${p.job})` : undefined} />)}
    {players.map(p => <g key={p.id} opacity={dim(p)}><Marker player={p} active={selected === p.id} you={full && you === p.id} /></g>)}
    {full && you && players.filter(p => p.id === you).map(p => <g key="you">
      <circle cx={p.x} cy={p.y} r="24" fill="none" stroke="var(--pd-you)" strokeWidth="5" />
      <text {...youLabel(p, players)} className="pd-you-label">YOU</text>
    </g>)}
    {full && players.map(p => <rect key={p.id} className="pd-hit" x={p.x - 34} y={p.y - 40} width="68" height="80" rx="12" role="button" tabIndex="0"
      aria-label={`${p.id}: ${jobText(p)}`} aria-pressed={selected === p.id} onClick={() => onSelect(p.id)}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(p.id); } }} />)}
  </svg>;
}

// Small art for tiles and lists. Renders nothing when a play has no diagram.
export function PlayThumb({ data, formation, call }) {
  const players = data ? decodePlay(data, formation, call) : null;
  if (data === null) return <span className="pd-thumb pd-wait" aria-hidden="true" />;
  if (!players) return null;
  return <span className="pd-thumb" aria-hidden="true"><Art players={players} /></span>;
}

export default function PlayDiagram({ formation, call, position, showKey = true, tall = false }) {
  const data = useDiagrams();
  const [selected, setSelected] = useState(null);
  const players = data ? decodePlay(data, formation, call) : null;
  if (data === null) return <div className="pd-full pd-wait" aria-hidden="true" />;
  if (!players) return <p className="pd-missing">{data === false ? 'The diagram couldn’t load. Check your connection.' : 'No diagram for this play yet.'}</p>;
  const you = position ? userDefender(players, position) : null;
  const shown = players.find(p => p.id === (selected || you));
  const jobs = [...new Set(players.map(p => p.job))];
  return <figure className="pd-full">
    <Art players={players} full tall={tall} selected={selected} you={you} onSelect={id => setSelected(current => current === id ? null : id)} label={`${call} from ${formation}. ${playSummary(players)}. Tap a defender for his job.`} />
    <figcaption>
      <p className="pd-read" aria-live="polite">{shown ? <><strong>{shown.id === you && !selected ? `You · ${shown.id}` : shown.id}</strong> {jobText(shown)}</> : 'Tap a defender to see his job.'}</p>
      <p className="pd-count">{playSummary(players)}</p>
      {showKey && <ul className="pd-key" aria-label="Color key">{jobs.map(job => <li key={job}><i style={{ background: job === 'man' ? 'none' : JOBS[job].color, border: job === 'man' ? '1.5px dashed currentColor' : 0 }} />{JOBS[job].name}</li>)}</ul>}
    </figcaption>
  </figure>;
}
