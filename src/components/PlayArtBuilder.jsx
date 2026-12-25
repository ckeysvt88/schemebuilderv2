import { useEffect, useRef, useState } from 'react';
import { mountPlayArt } from './playArt/mountPlayArt.js';
import { decodePlay, loadDiagrams, toBuilderAssignments } from './playDiagram/diagram.js';
import './playArt/playArt.css';
import AdjustmentResponsibilities from './AdjustmentResponsibilities.jsx';

export default function PlayArtBuilder({ initialFormation, initialCall }) {
  const root = useRef(null);
  const started = useRef(null);
  const [responsibilities,setResponsibilities] = useState(null);
  useEffect(() => {
    const node = root.current;
    let live = true;
    node.innerHTML = '<div class="nm-stage"><div class="nm-app" data-layout="field"></div></div>';
    const builder = mountPlayArt(node, { initialFormation, onResponsibilities: setResponsibilities,
      confirmReplace: () => window.confirm('Replace your edits on this formation?') });
    loadDiagrams().then(data => {
      if (!live) return;
      builder.apps[0].setLibrary({
        plays: formation => Object.keys(data.DIAGRAMS[formation]?.plays || {}),
        assignments: (formation, call) => { const players = decodePlay(data, formation, call); return players && toBuilderAssignments(players, call); },
      });
      const key = `${initialFormation}::${initialCall}`;
      if (initialCall && started.current !== key) { started.current = key; builder.apps[0].startFrom(initialCall); }
    }, () => { /* The blank canvas still works without the play library. */ });
    return () => { live = false; builder.destroy(); };
  }, [initialFormation, initialCall]);
  return <><section id="sb-play-art" ref={root} hidden={responsibilities!==null} aria-label="Design Your Play Macro Builder - Beta" />{responsibilities!==null&&<AdjustmentResponsibilities initialFormation={responsibilities} onBack={()=>{setResponsibilities(null);requestAnimationFrame(()=>root.current?.querySelector('[data-action="responsibilities"]')?.focus());}}/>}</>;
}
