// Pure helpers for the generated play diagrams. The data module is large, so
// components load it on demand; everything here works on the loaded object.
let loading = null;
export function loadDiagrams() {
  loading ??= import('../../data/playDiagrams.js').catch(error => { loading = null; throw error; });
  return loading;
}

const TOKEN = /^(z|r|c|s|m)(\d+)?(?:@(\d+),(\d+))?$/;
export function decodePlay(data, formation, call) {
  const entry = data?.DIAGRAMS?.[formation], source = entry?.plays?.[call];
  if (!source) return null;
  return source.split(' ').map((token, i) => {
    const [, kind, number, mx, my] = TOKEN.exec(token);
    const [id, bx, by] = entry.p[i];
    const x = mx ? Number(mx) : bx, y = my ? Number(my) : by;
    if (kind === 'z') { const [job, ex, ey] = data.ZONES[Number(number)]; return { id, x, y, job, ex, ey }; }
    if (kind === 'r' || kind === 'c') return { id, x, y, job: kind === 'r' ? 'rush' : 'contain', ex: Number(number), ey: 428 };
    return { id, x, y, job: kind === 's' ? 'spy' : 'man', ex: x, ey: y };
  });
}

// Where each defender lines up, and his landmark when a play is chosen.
export function startingSpots(data, formation, call) {
  const players = call ? decodePlay(data, formation, call) : data?.DIAGRAMS?.[formation]?.p.map(([id, x, y]) => ({ id, x, y }));
  return players ? Object.fromEntries(players.map(p => [p.id, p])) : null;
}

export function deepShape(x) {
  if (Math.abs(x - 236) < 12 || Math.abs(x - 765) < 12) return 'half';
  if ([155, 500, 844].some(center => Math.abs(x - center) < 10)) return 'third';
  return 'quarter';
}
export function zoneRadius({ job, ex }) {
  if (job === 'deep') return { half: [220, 58], third: [146, 46], quarter: [118, 44] }[deepShape(ex)];
  return [104, 40];
}

export const JOBS = {
  deep: { name: 'Deep zone', color: '#3f7ff0' },
  curl: { name: 'Curl-flat zone', color: '#a565ee' },
  quarterFlat: { name: 'Quarter flat, match', color: '#cfa8f5' },
  flat: { name: 'Flat zone', color: '#4cc3d2' },
  hook: { name: 'Hook zone', color: '#e3e38a' },
  middle: { name: 'Middle read', color: '#a9c95a' },
  spy: { name: 'QB spy', color: '#f0a04b' },
  rush: { name: 'Rush', color: '#ff5b4d' },
  contain: { name: 'Contain rush', color: '#ff7fd0' },
  man: { name: 'Man coverage', color: '#ffffff' },
};
const side = x => x < 420 ? 'left ' : x > 580 ? 'right ' : '';
export function jobText(player) {
  if (player.job === 'deep') return `Deep ${side(player.ex)}${deepShape(player.ex)}`;
  if (player.job === 'hook') return `${side(player.ex) ? side(player.ex)[0].toUpperCase() + side(player.ex).slice(1) : 'Middle '}hook zone`;
  if (player.job === 'middle') return 'Middle read: carry the deep middle';
  return JOBS[player.job].name;
}
export function playSummary(players) {
  const n = job => players.filter(p => p.job === job).length;
  const rush = n('rush') + n('contain'), deep = n('deep'), man = n('man'), spy = n('spy');
  const under = players.length - rush - deep - man - spy;
  return [`${rush} rush`, deep ? `${deep} deep` : 'No deep help', under && `${under} under`, man && `${man} man`, spy && `${spy} spy`].filter(Boolean).join(' · ');
}

// The user's likely defender for a saved position. A preference, not a claim
// about who the game selects.
export function userDefender(players, position) {
  const pick = tests => { for (const test of tests) { const hit = players.find(p => test.test(p.id) && !(position !== 'line' && ['rush', 'contain'].includes(p.job))); if (hit) return hit.id; } return null; };
  if (position === 'safety') return pick([/^FS/, /^SS/]);
  if (position === 'slot') return pick([/^SLCB/, /^CB/]);
  if (position === 'line') return pick([/^(REDG|RRE|RE$)/, /^DT/, /^NT/]);
  return pick([/^MIKE/, /^SLB/, /^(WILL|SAM)/, /^SS/]);
}

// Convert to the macro builder's own job names so any play can be edited there.
export function toBuilderAssignments(players, call = '') {
  const area = x => x < 420 ? 'left' : x > 580 ? 'right' : 'middle';
  const hardFlat = /hard flat/i.test(call), quarters = players.filter(p => p.job === 'quarterFlat').length > 0;
  return Object.fromEntries(players.map(p => {
    let job = p.job, where = area(p.ex);
    if (job === 'deep') { job = deepShape(p.ex); if (job === 'quarter') where = p.ex < 250 ? 'left' : p.ex < 500 ? 'middle' : p.ex < 750 ? 'innerRight' : 'right'; }
    else if (job === 'quarterFlat') job = 'quarterflat';
    else if (job === 'flat') job = hardFlat ? 'hard' : 'cloud';
    else if (job === 'hook' && quarters && where === 'middle') job = 'rec3';
    else if (job === 'rush') job = /^(DT|NT|REDG|LEDG|RRE|RLE|RE$|LE$)/.test(p.id) ? 'standardRush' : 'rush';
    if (['spy', 'man', 'rush', 'contain', 'standardRush'].includes(job)) where = p.x < 500 ? 'left' : 'right';
    return [p.id, { job, area: where, shade: 'default' }];
  }));
}
