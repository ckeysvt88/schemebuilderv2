import { readActiveSession, writeActiveSession } from './data/activeSession.js';
import { normalizeOpponentProfile, parseProfileImport, readOpponentProfiles, writeOpponentProfiles } from './data/opponentProfile.js';
import { useState, useCallback, useEffect, useMemo, lazy, Suspense } from 'react';
import { recommend, buildRecommendationShareText } from './engine/recommendations.js';
import { scoreAll } from './engine/scoring.js';
import { groupTraits } from './data/traits.js';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { PERSONNEL_FAMILIES, getAvailableFamilies, getDefaultFamily } from './data/personnel.js';
import { DEFAULT_USER_PROFILE, normalizeUserProfile } from './data/userProfile.js';

import TeamsScreen from './components/TeamsScreen.jsx';
import ScoutScreen from './components/ScoutScreen.jsx';
import GamePlanScreen from './components/GamePlanScreen.jsx';
import CompareScreen from './components/CompareScreen.jsx';
import NotesScreen from './components/NotesScreen.jsx';
import BottomNav from './components/BottomNav.jsx';
import MacroBuilder from './components/MacroBuilder.jsx';
import FormationInfo from './components/FormationInfo.jsx';

const PlayArtBuilder = lazy(() => import('./components/PlayArtBuilder.jsx'));

export default function App() {
  const [restored] = useState(() => {
    try { return readActiveSession(sessionStorage); } catch { return readActiveSession(null); }
  });
  // ── Navigation ──────────────────────────────────────────────────────────────
  const [step, setStep] = useState(restored.step);
  const [playArtStart, setPlayArtStart] = useState(null);

  // ── Theme ────────────────────────────────────────────────────────────────────
  const [isDark, setIsDark] = useState(() => {
    try { return localStorage.getItem('sb_theme') === 'dark'; } catch { return false; }
  });

  const onToggle = useCallback(() => {
    setIsDark(prev => {
      const next = !prev;
      try { localStorage.setItem('sb_theme', next ? 'dark' : 'light'); } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // ── Scout state ─────────────────────────────────────────────────────────────
  const [sel, setSel]         = useState(restored.sel);
  const [runPass, setRunPass] = useState(restored.runPass);

  // ── Game plan state ──────────────────────────────────────────────────────────
  const [activeP, setActiveP]           = useState(restored.activeP);
  const [selFm, setSelFm]               = useState(restored.selFm);
  const [mainTab, setMainTab]           = useState(restored.mainTab);
  const [quickAdjOpen, setQuickAdjOpen] = useState(false);
  const [shareToast, setShareToast]     = useState(null);
  const [gameObjective, setGameObjective] = useState(restored.gameObjective);
  const [setupSelections, setSetupSelections] = useState(() => {
    try {
      return { book: localStorage.getItem('cfb26_myBook') !== null, user: localStorage.getItem('sb_user_profile_changed') === 'true', objective: restored.objectiveSelected };
    } catch { return { book: false, user: false, objective: restored.objectiveSelected }; }
  });
  const chooseGameObjective = value => {
    setGameObjective(value);
    setSetupSelections(current => ({ ...current, objective: true }));
  };

  const [situDown, setSituDown] = useState(restored.situDown);
  const [situDist, setSituDist] = useState(restored.situDist);

  // ── Human defensive profile ─────────────────────────────────────────────────
  const [userProfile, setUserProfileState] = useState(() => {
    try {
      const saved = localStorage.getItem('sb_user_profile');
      return normalizeUserProfile(saved ? JSON.parse(saved) : DEFAULT_USER_PROFILE);
    } catch { return { ...DEFAULT_USER_PROFILE }; }
  });

  // ── Playbook ─────────────────────────────────────────────────────────────────
  const [myBook, setMyBook] = useState(() => {
    try { return localStorage.getItem("cfb26_myBook") || "All"; } catch(e) { return "All"; }
  });

  // ── Opponent profiles ─────────────────────────────────────────────────────────
  const [profiles, setProfiles] = useState(() => {
    try { return readOpponentProfiles(localStorage); } catch { return {}; }
  });
  const [modal, setModal]       = useState(false);
  const [saveName, setSaveName] = useState("");
  const [importMsg, setImportMsg] = useState(null);
  const [notesInitProfile, setNotesInitProfile] = useState(null);

  // ── Compare state ─────────────────────────────────────────────────────────────
  const [compareA, setCompareA] = useState("3-3-5 Tite");
  const [compareB, setCompareB] = useState("4-3 Multiple");

  // ── Selected team (Team Picker → Plan) ────────────────────────────────────────
  const [selectedTeam, setSelectedTeam] = useState(restored.selectedTeam);

  useEffect(() => {
    try { writeActiveSession(sessionStorage, { step, sel, runPass, activeP, selFm, mainTab, situDown, situDist, gameObjective, selectedTeam, objectiveSelected: setupSelections.objective }); }
    catch { /* Session restoration is optional when storage is blocked. */ }
  }, [step, sel, runPass, activeP, selFm, mainTab, situDown, situDist, gameObjective, selectedTeam, setupSelections.objective]);

  // ── Derived ──────────────────────────────────────────────────────────────────
  const flat = useMemo(() => Object.values(sel).flat(), [sel]);
  const personnelSel = sel.personnel || [];
  const availableFamilies = getAvailableFamilies(flat, selectedTeam?.id);
  const activeFamily = PERSONNEL_FAMILIES[activeP] ? activeP : (availableFamilies[0] || null);
  const familyId = mainTab === 'personnel' ? activeFamily : null;
  const scored = useMemo(() => scoreAll(flat, myBook, runPass), [flat, myBook, runPass]);
  const recommendationInput = useMemo(() => ({ traits: flat, book: myBook, runPass, familyId, down: situDown, distance: situDist, userProfile, gameObjective }),
    [flat, myBook, runPass, familyId, situDown, situDist, userProfile, gameObjective]);
  const recommendation = useMemo(() => recommend(recommendationInput), [recommendationInput]);

  // ── Navigation — cleans up plan-specific UI when leaving plan/notes ───────────
  const [startInFinder, setStartInFinder] = useState(false);
  const navigate = useCallback((newStep, openFinder = false) => {
    setStartInFinder(newStep === "compare" && openFinder === true);
    setPlayArtStart(null);
    if (newStep !== "plan" && newStep !== "notes") {
      setSelFm(null);
      setQuickAdjOpen(false);
    }
    setStep(newStep);
  }, []);

  const customizePlay = (formation, call) => { navigate("playart"); setPlayArtStart({ formation, call, blank: !call }); };

  // ── Helpers ───────────────────────────────────────────────────────────────────
  const saveProfiles = (updater) => {
    setProfiles(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try { writeOpponentProfiles(localStorage, next); } catch { /* Keep unsaved profiles available for export. */ }
      return next;
    });
  };

  const changeBook = (book) => {
    setSetupSelections(current => ({ ...current, book: true }));
    setMyBook(book);
    try { localStorage.setItem("cfb26_myBook", book); } catch(e) {}
    setSelFm(null);
  };

  const setUserProfile = (updater) => {
    const next = normalizeUserProfile(typeof updater === 'function' ? updater(userProfile) : updater);
    if (next.position === userProfile.position && next.callStyle === userProfile.callStyle) return;
    setSetupSelections(current => ({ ...current, user: true }));
    setUserProfileState(next);
    try {
      localStorage.setItem('sb_user_profile', JSON.stringify(next));
      localStorage.setItem('sb_user_profile_changed', 'true');
    } catch { /* storage may be unavailable */ }
  };


  const loadProfile = useCallback((profileTags) => {
    const saved = normalizeOpponentProfile(profileTags);
    setSel(saved.traits);
    setRunPass(saved.runPass);
    setSelFm(null);
    setActiveP(null);
    setSelectedTeam(null);
    setSituDown("base"); setSituDist(""); setGameObjective("balanced"); setSetupSelections(current => ({ ...current, objective: false }));
  }, []);

  const toggle = useCallback((g, t) =>
    setSel(p => { const c = p[g] || []; return { ...p, [g]: c.includes(t) ? c.filter(x => x !== t) : [...c, t] }; }), []);

  const build = () => {
    // Default to the first available personnel family (applies expert bias immediately)
    // rather than a raw personnel tag which bypasses family-level guidance
    const fams = getAvailableFamilies(flat);
    setActiveP(fams[0] || (personnelSel.length ? personnelSel[0] : "p11"));
    setSelFm(null);
    setMainTab("personnel");
    setSelectedTeam(null);
    setSituDown("base"); setSituDist(""); setGameObjective("balanced"); setSetupSelections(current => ({ ...current, objective: false }));
    navigate("plan");
    document.getElementById('root')?.scrollTo(0, 0);
  };

  const handleShare = async () => {
    const text = buildRecommendationShareText(recommendation, flat);
    try {
      if (navigator.share) { await navigator.share({ title: 'CFB 27 DC Game Plan', text }); setShareToast('shared'); }
      else { await navigator.clipboard.writeText(text); setShareToast('copied'); }
    } catch(e) {
      try { await navigator.clipboard.writeText(text); setShareToast('copied'); } catch(e2) {}
    }
    setTimeout(() => setShareToast(null), 2500);
  };

  const exportProfiles = () => {
    if (!Object.keys(profiles).length) return;
    const blob = new Blob([JSON.stringify({ version: 2, profiles }, null, 2)], { type: "application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = "cfb27-dc-profiles.json"; a.click();
    URL.revokeObjectURL(url);
  };

  const importProfiles = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const { profiles: incoming, error } = parseProfileImport(ev.target.result);
      if (error) setImportMsg('✗ ' + error);
      else {
        const replaced = Object.keys(incoming).filter(name => Object.hasOwn(profiles, name));
        if (replaced.length && !window.confirm(`Replace ${replaced.length === 1 ? `your saved "${replaced[0]}"` : `${replaced.length} saved opponents`} with the imported version?`)) {
          setImportMsg('Import canceled. Nothing changed.');
        } else {
          saveProfiles(p => ({ ...p, ...incoming }));
          const count = Object.keys(incoming).length;
          setImportMsg(`✓ ${count} opponent${count === 1 ? '' : 's'} imported`);
        }
      }
      setTimeout(() => setImportMsg(null), 3000);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const sharedProps = {
    sel, setSel, flat, personnelSel,
    runPass, setRunPass,
    myBook, changeBook,
    scored, recommendation, recommendationInput,
    activeP: activeFamily, setActiveP,
    selFm, setSelFm,
    mainTab, setMainTab,
    quickAdjOpen, setQuickAdjOpen,
    shareToast, handleShare,
    modal, setModal,
    saveName, setSaveName,
    profiles, saveProfiles, loadProfile,
    importMsg, exportProfiles, importProfiles,
    toggle, build,
    compareA, setCompareA,
    compareB, setCompareB,
    situDown, setSituDown, situDist, setSituDist, gameObjective, setGameObjective: chooseGameObjective, setupSelections,
    setStep: navigate, customizePlay,
    navigateToNotes: (profileName) => { setNotesInitProfile(profileName); navigate("notes"); },
    selectedTeam,
    userProfile, setUserProfile,
  };

  return (
    <>
      <ErrorBoundary resetKey={step}>
      {step === "teams"   && <TeamsScreen   key="teams"   onBack={() => navigate("scout")} onBuildFromTeam={(team) => {
        setSel(groupTraits(team.traits)); // Keep the user's own playbook: it does not depend on the opponent.
        setRunPass(4); // Team presets describe available concepts, not measured frequency.
        setActiveP(getDefaultFamily(team.traits, team.id));
        setSelFm(null); setMainTab("personnel");
        setSelectedTeam(team);
        setSituDown("base"); setSituDist(""); setGameObjective("balanced"); setSetupSelections(current => ({ ...current, objective: false }));
        navigate("plan");
        document.getElementById('root')?.scrollTo(0, 0);
      }} />}
      {step === "scout"   && <ScoutScreen key="scout" {...sharedProps} onOpenPlaybookFinder={() => navigate("compare", true)} />}
      {step === "plan"    && <GamePlanScreen key="plan"    {...sharedProps} />}
      {step === "compare" && <CompareScreen  key="compare" startInFinder={startInFinder} compareA={compareA} setCompareA={setCompareA} compareB={compareB} setCompareB={setCompareB} setStep={navigate} />}
      {step === "macros"  && <MacroBuilder key="macros" />}
      {step === "playart" && <Suspense fallback={<div style={{ padding: 24, color: "var(--color-text-2)" }}>Loading Play Builder…</div>}><PlayArtBuilder initialFormation={playArtStart?.formation} initialCall={playArtStart?.call} blank={playArtStart?.blank} /></Suspense>}
      {step === "info"    && <FormationInfo key="info" onCustomize={customizePlay} />}
      {step === "notes"   && <NotesScreen    key={"notes" + (notesInitProfile || "")}   profiles={profiles} setStep={navigate} initProfile={notesInitProfile} handleShare={handleShare} shareToast={shareToast} />}
      </ErrorBoundary>

      <BottomNav step={step} setStep={navigate} hasPlan={scored.length > 0} isDark={isDark} onToggle={onToggle} />
    </>
  );
}
