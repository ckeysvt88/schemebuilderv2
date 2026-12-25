import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { mountPlayArt } from './playArt/mountPlayArt.js';
import { decodePlay, loadDiagrams, playSummary, startingSpots, toBuilderAssignments } from './playDiagram/diagram.js';
import { PlayGrid } from './playDiagram/PlayBrowser.jsx';
import SetupDialog from './SetupDialog.jsx';
import './playArt/playArt.css';
import AdjustmentResponsibilities from './AdjustmentResponsibilities.jsx';

const libraryOf = data => ({
  start: (formation, call) => startingSpots(data, formation, call),
  assignments: (formation, call) => { const players = decodePlay(data, formation, call); return players && toBuilderAssignments(players, call); },
});

// initialCall opens that play. blank opens an empty canvas of initialFormation.
export default function PlayArtBuilder({ initialFormation, initialCall, blank = false }) {
  const root = useRef(null);
  const app = useRef(null);
  const started = useRef(false);
  const [data, setData] = useState(null);
  const [start, setStart] = useState(null);
  const [picking, setPicking] = useState(false);
  const [responsibilities,setResponsibilities] = useState(null);
  useEffect(() => {
    const node = root.current;
    let live = true, builder = null;
    // The canvas still works from the stored alignments without the library.
    loadDiagrams().catch(() => null).then(loaded => {
      if (!live) return;
      node.innerHTML = '<div class="nm-stage"><div class="nm-app" data-layout="field"></div></div>';
      builder = mountPlayArt(node, { initialFormation, onResponsibilities: setResponsibilities, onStart: setStart, library: loaded && libraryOf(loaded) });
      app.current = builder.apps[0];
      setData(loaded);
      if (!started.current && (initialCall || blank)) app.current.startFrom(initialCall || '');
      started.current = true;
    });
    return () => { live = false; app.current = null; builder?.destroy(); };
  }, [initialFormation, initialCall, blank]);

  const plays = start && data ? Object.keys(data.DIAGRAMS[start.formation]?.plays || {}) : [];
  const players = start?.play ? decodePlay(data, start.formation, start.play) : null;
  const pick = call => { app.current?.startFrom(call); setPicking(false); };
  return <>
    <section id="sb-play-art" ref={root} hidden={responsibilities!==null} aria-label="Design Your Play Macro Builder - Beta" />
    {start?.slot && plays.length > 0 && createPortal(<button type="button" className="nm-start" onClick={() => setPicking(true)}>
      <span><small>Starting play</small><strong>{start.play || 'Blank canvas'}</strong>
        <em>{players ? playSummary(players) : `Draw your own, or start from one of ${plays.length} plays`}</em></span>
      <b>{start.play ? 'Change' : 'Choose a play'}</b>
    </button>, start.slot)}
    {picking && <SetupDialog wide title={start.formation} description="Pick a play to start from. You can change any defender after." closeLabel="Close" onClose={() => setPicking(false)}>
      <button type="button" className="pb-blank" onClick={() => pick('')}>Blank canvas</button>
      <PlayGrid formation={start.formation} selected={start.play} diagrammedOnly onPick={pick} />
    </SetupDialog>}
    {responsibilities!==null&&<AdjustmentResponsibilities initialFormation={responsibilities} onBack={()=>{setResponsibilities(null);requestAnimationFrame(()=>root.current?.querySelector('[data-action="responsibilities"]')?.focus());}}/>}
  </>;
}
