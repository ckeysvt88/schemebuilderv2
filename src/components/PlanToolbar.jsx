import { useId, useRef, useState } from 'react';

function LookOptions({ options, value, onPick }) {
  return options.map(option => <button key={option.id} type="button" aria-pressed={option.id === value} onClick={() => onPick(option.id)}>
    <strong>{option.label}</strong>
    {option.personnel && <span className="plan-toolbar__composition">{option.personnel}</span>}
  </button>);
}

// The offense's current look. Scouted looks come first; every other look stays
// available because an opponent can always show something new.
export default function PlanToolbar({ options, otherOptions = [], value, fallbackLabel, onChange }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const trigger = useRef(null);
  const selected = [...options, ...otherOptions].find(option => option.id === value);
  const close = () => { trigger.current?.focus({ preventScroll: true }); setOpen(false); };
  const pick = id => { onChange(id); close(); };
  return <section className="plan-toolbar" data-expanded={open} aria-label="Offensive formation" onKeyDown={event => {
    if (open && event.key === 'Escape') { event.preventDefault(); close(); }
  }}>
    <button ref={trigger} type="button" className="plan-toolbar__trigger" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(current => !current)}>
      <span className="plan-toolbar__label">Offense is in</span>
      <strong className="plan-toolbar__value">{selected?.label || fallbackLabel || 'Choose look'}</strong>
      <span className="plan-toolbar__composition">{selected?.personnel || ''}</span>
      <span aria-hidden="true" className="plan-toolbar__chevron">⌄</span>
    </button>
    {/* Stays mounted so choosing a look animates closed. Hidden options cannot take focus. */}
    <div id={panelId} className="plan-toolbar__reveal" data-open={open} aria-hidden={!open} inert={!open}>
      <div className="plan-toolbar__clip">
        <div className="plan-toolbar__options" role="group" aria-label="Scouted looks"><LookOptions options={options} value={value} onPick={pick} /></div>
        {otherOptions.length > 0 && <>
          <p className="plan-toolbar__heading">Other looks</p>
          <div className="plan-toolbar__options" role="group" aria-label="Other looks"><LookOptions options={otherOptions} value={value} onPick={pick} /></div>
        </>}
      </div>
    </div>
  </section>;
}
