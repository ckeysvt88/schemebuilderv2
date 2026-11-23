import { useEffect, useRef, useState } from 'react';
import { FDB } from '../data/formations.js';
import { TEAMS } from '../data/teams.js';
import { familyOf, FORMATION_FAMILIES } from './playArt/catalog.js';
import { findPlaybooks } from '../utils/playbookFinder.js';
import CompareSchoolList from './CompareSchoolList.jsx';
import './formationTools.css';

const names = Object.keys(FDB).sort((a, b) => a.localeCompare(b));
const groups = FORMATION_FAMILIES.map(family => [family, names.filter(name => familyOf(name) === family)]);
const stages = ['Pick formations', 'View matches', 'Compare playbooks'];

export default function PlaybookFinder({ wanted, setWanted, priorities, setPriorities, onBack, onCompare }) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState([]);
  const [limit, setLimit] = useState(3);
  const [school, setSchool] = useState(null);
  const [undo, setUndo] = useState(null);
  const [openFamilies, setOpenFamilies] = useState([]);
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
    document.getElementById('root')?.scrollTo(0, 0);
  }, [step]);

  const results = findPlaybooks(wanted, FDB, undefined, priorities);
  const exact = results.filter(book => book.qualifies);
  const closest = results.filter(book => !book.qualifies);
  const pair = selected.map(name => results.find(book => book.name === name)).filter(Boolean);
  const must = wanted.filter(name => priorities[name] !== 'nice').length;
  const nice = wanted.length - must;

  function update(next, prefs) {
    setUndo({ wanted, priorities });
    setWanted(next);
    setPriorities(prefs);
    setSelected([]);
    setLimit(3);
  }

  function setPriority(name, priority) {
    const prefs = { ...priorities };
    if (!priority) {
      delete prefs[name];
      update(wanted.filter(pick => pick !== name), prefs);
    } else {
      prefs[name] = priority;
      update(wanted.includes(name) ? wanted : [...wanted, name], prefs);
    }
  }

  function renderBook(book) {
    const checked = selected.includes(book.name);
    return <article className="ft-result pf-result" key={book.name}>
      <label className="pf-book">
        <input type="checkbox" checked={checked} disabled={!checked && selected.length === 2}
          onChange={() => setSelected(current => checked ? current.filter(name => name !== book.name) : [...current, book.name])} />
        <span><strong>{book.name}</strong><small>{book.count} of {wanted.length} picked · {must ? `${book.requiredCount} of ${must} Must` : 'Optional picks only'}{nice > 0 && must > 0 ? ` · ${book.preferredCount} of ${nice} Optional` : ''}</small></span>
      </label>
      {book.requiredMissing.length > 0 && <p className="ft-sub"><strong>Missing Must:</strong> {book.requiredMissing.join(', ')}</p>}
      <div className="ft-result-actions"><button onClick={() => onCompare(book.name)}>Open in Compare</button><button onClick={() => setSchool(book.name)}>View schools</button></div>
    </article>;
  }

  return <div className="ft-page pf-page screen-enter">
    <header className="ft-header app-page-header"><div className="ft-brand">Scheme Builders · Find My Playbook</div>
      <div className="ft-heading"><h1 ref={heading} tabIndex={-1}>{stages[step]}</h1><button onClick={() => step ? setStep(step - 1) : onBack()}>← Back</button></div>
      <p className="ft-sub">Step {step + 1} of 3</p>
    </header>
    <main className="ft-body">
      {step === 0 && <>
        <p className="ft-sub">Open a family and pick the formations you want. Choose Must have or Optional for each formation.</p>
        <div className="ft-row pf-summary"><strong>{must} Must · {nice} Optional</strong><button disabled={!wanted.length} onClick={() => update([], {})}>Clear picks</button>
          {undo && <button onClick={() => { setWanted(undo.wanted); setPriorities(undo.priorities); setUndo(null); }}>Undo</button>}</div>
        {groups.map(([family, formations]) => formations.length > 0 && <details className="ft-details pf-family" key={family}
          open={openFamilies.includes(family)} onToggle={event => {
            const open = event.currentTarget.open;
            setOpenFamilies(current => current.includes(family) === open ? current : open ? [...current, family] : current.filter(item => item !== family));
          }}>
          <summary>{family}<span>{formations.filter(name => wanted.includes(name)).length} picked</span></summary>
          <div className="ft-details-body">{formations.map(name => {
            const priority = wanted.includes(name) ? priorities[name] || 'must' : null;
            return <div className="pf-formation" key={name}>
              <span className="pf-indicator" role="img" aria-label={priority ? 'Picked' : 'Not picked'} data-picked={Boolean(priority)}>{priority ? '✓' : ''}</span>
              <span>{name}</span>
              <div className="pf-priority-options" role="group" aria-label={name}>
                {[['must', 'Must have'], ['nice', 'Optional']].map(([value, label]) =>
                  <button key={value} aria-pressed={priority === value} onClick={() => setPriority(name, priority === value ? null : value)}>{label}</button>)}
              </div>
            </div>;
          })}</div>
        </details>)}
        <div className="pf-footer"><button className="ft-primary" disabled={!wanted.length} onClick={() => setStep(1)}>View matching playbooks · {wanted.length} picked</button></div>
      </>}
      {step === 1 && <>
        <div className="ft-row pf-summary"><strong>{must} Must · {nice} Optional</strong><button onClick={() => setStep(0)}>Edit picks</button></div>
        <p className="ft-sub">{results.length ? 'Select two playbooks to compare your picked formations side by side.' : 'No playbook in the catalog contains any of these picks. Edit your picks to try another combination.'}</p>
        {exact.length > 0 && <section className="ft-results"><h2>{must ? 'Meets every Must' : 'Matches your optional picks'}</h2>{exact.slice(0, limit).map(renderBook)}</section>}
        {closest.length > 0 && <section className="ft-results"><h2>Closest alternatives</h2><p className="ft-sub">{exact.length ? 'These books are missing at least one Must.' : 'No playbook has every Must. Here are the closest matches.'}</p>{closest.slice(0, limit).map(renderBook)}</section>}
        {(exact.length > limit || closest.length > limit) && <button className="ft-more" onClick={() => setLimit(current => current + 3)}>Show more playbooks</button>}
        <div className="pf-footer"><button className="ft-primary" disabled={pair.length !== 2} onClick={() => setStep(2)}>Compare 2 playbooks · {pair.length}/2 selected</button></div>
      </>}
      {step === 2 && <>
        <div className="ft-row pf-summary"><strong>{wanted.length} picked formations</strong><button onClick={() => setStep(0)}>Edit picks</button></div>
        <table className="pf-grid">
          <caption>Selected formations in each playbook</caption>
          <thead><tr><th scope="col">Formation</th>{pair.map(book => <th scope="col" key={book.name}>{book.name}</th>)}</tr></thead>
          <tbody>{wanted.map(name => <tr key={name}><th scope="row">{name}<small>{priorities[name] === 'nice' ? 'Optional' : 'Must have'}</small></th>
            {pair.map(book => { const present = book.matched.includes(name); return <td key={book.name} className={present ? 'pf-present' : ''}><span aria-hidden="true">{present ? '✓' : '—'}</span><small>{present ? 'Included' : 'Missing'}</small></td>; })}</tr>)}</tbody>
          <tfoot><tr><th scope="row">Total included</th>{pair.map(book => <td key={book.name}>{book.count} of {wanted.length}</td>)}</tr></tfoot>
        </table>
        <button className="ft-more" onClick={() => setStep(1)}>Back to matches</button>
      </>}
    </main>
    {school && <CompareSchoolList book={school} schools={TEAMS.filter(team => team.defPlaybook === school).sort((a, b) => a.name.localeCompare(b.name))} onClose={() => setSchool(null)} />}
  </div>;
}
