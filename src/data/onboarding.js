export const ONBOARDING_STORAGE_KEY = 'sb_onboarded_v3';

export const ONBOARDING_PAGES = [
  {
    topic: 'Scout an opponent', icon: '🔎', title: 'Start with what you have seen',
    body: 'Pick two or three offensive tendencies, then tap Build Game Plan. Add more as you learn how your opponent plays.',
    points: [
      'Scout run style, passing concepts, field targets, personnel, key threats, QB habits, and situations.',
      'Run / Pass Tendency describes the opponent. Moving it changes the weight of run and pass threats in your recommendations.',
      'Save Opponent Profile keeps that scout for your next matchup. Load it from Saved Opponents.',
    ],
  },
  {
    topic: 'Set up your plan', icon: '📋', title: 'Match the plan to this game',
    body: 'On Plan, set your Playbook, My Defensive User, and Game Objective at the top. They stay set while you play.',
    points: [
      'Your playbook narrows the available calls. Man playbooks favor man coverage.',
      'My Defensive User considers the position you control and your preferred style.',
      'Choose Balanced, No Quick TD, or Get a Stop. Use Get a Stop when even a field goal can beat you.',
    ],
  },
  {
    topic: 'Change the situation', icon: '⏱️', title: 'Keep up with the drive',
    body: 'The bar above the menu sets the down and distance: 1st to 4th or RZ for red zone, then Short, Mid, or Long. Your calls update right away.',
    points: [
      'Tap the selected down again to go back to any down.',
      'Offense is in shows the formation the plan expects. Tap it to pick what they lined up in. The looks you scouted come first.',
      'On 4th and short, the plan favors a heavy front and keeps a pressure call ready when one fits.',
    ],
  },
  {
    topic: 'Read the play art', icon: '🎨', title: 'See the call before you run it',
    body: 'Every call with art shows its play. Each line runs from a defender to his job, and the color tells you what the job is.',
    play: { formation: '4-2-5 Even', call: 'Cover 3 Sky' },
    points: [
      'X marks a corner or safety, a dot is a linebacker, and a square is a lineman. A dashed ring means man coverage.',
      'Tap a defender in the drawing to see his job. Try it above.',
      'On Plan, YOU marks a likely defender for the position you picked. Choose your actual player in the game.',
    ],
  },
  {
    topic: 'Read your calls', icon: '🎮', title: 'Find your call quickly',
    body: 'Your planned call mix shows up to four calls. Start with Foundation, then mix in the others so the offense can’t sit on one answer.',
    points: [
      'Tap a call to open it. Set lists the adjustments to make, Your job is what you do, and Watch for is the main weakness.',
      'Customize this play opens the call in Play Builder. Why this call, and its risks has the full explanation.',
      'The list below ranks every formation that fits. Tap Show all to see past the top ten.',
      'A score compares fits within the app. It is not a success percentage. Make the next call based on what the offense shows.',
    ],
  },
  {
    topic: 'Adjust and test calls', icon: '🧪', title: 'Make one useful adjustment',
    body: 'Tap Adjust at the top of Plan when you notice something new. Turn a tendency on or off and your calls update. For settings to use in the game, open a formation below the call mix and tap its Adjustments tab.',
    points: [
      'Read the tradeoff before making a change. An adjustment that helps against one route can open another.',
      'Test this call records what happened in your game: the setup, result, yards, and what beat it. It does not simulate a snap or automatically retrain recommendations.',
      'Keep notes on repeated results rather than changing your entire defense after one play.',
    ],
  },
  {
    topic: 'Macros: answer a problem', icon: '⚙️', title: 'Build your quick answers',
    body: 'Open Macros and choose the offensive problem. Each package shows the adjustments to make and the kind of call it works with.',
    points: [
      'Set these adjustments covers the setup. At the line covers changes that depend on the receivers in front of you.',
      'Keep up to 10 entries in your plan and copy the loadout for reference.',
      'Enter the settings yourself in CFB 27. The app does not send macros to your console or game.',
    ],
  },
  {
    topic: 'Play Builder: create a macro', icon: '✏️', title: 'Build your own play',
    body: 'Open Play Builder and choose Family → Formation. Start from a blank canvas, or tap Starting play and pick one from the drawings.',
    points: [
      'Tap a defender to pick his job from the panel at the bottom. The play redraws right away and stays in view.',
      'Before shows where you started and After shows your version. Show changes marks what is different.',
      'Reset returns to your starting play, or to the blank canvas. If you start over by accident, tap Bring back my last edits.',
      'Saved macros: Load opens the original formation. Apply here keeps your current formation and moves over the changes that match. Anything skipped is listed.',
      'The drawings show assignments and starting spots. They do not show timing or every in-game reaction.',
    ],
  },
  {
    topic: 'Play Builder: alignments and rushes', icon: '↔️', title: 'Make the picture match your setup',
    body: 'Open Zone drops, Defensive line, or Player alignment & show blitz beneath the field. These controls change the play art.',
    points: [
      'Zone drops lists the defenders each menu moves. Flats moves blue zones, Curl flats moves purple, Hooks moves yellow. Your drops and alignment stay on when you change the starting play.',
      'Set CB and safety alignment, or shift linebackers. Secondary Show Blitz brings safeties to 6 yards; it does not move your corners.',
      'Selecting a stunt or QB contain assigns the needed rushers. If both need the same defender, your latest choice takes priority. Unavailable stunts explain why.',
      'Assignments shows paths; Pre-snap shows alignment. The diagram illustrates the setup, not exact in-game movement.',
    ],
  },
  {
    topic: 'Match Responsibilities', icon: '🔁', title: 'Watch the coverage react',
    body: 'Match Responsibilities plays an animated example of a coverage check. Open it from Forms or from under the field in Play Builder.',
    points: [
      'Pick the coverage, the offensive look, and the routes. Then play, pause, or drag the timeline.',
      'Numbers track the original receivers. Solid links show who has a receiver; dashed links show a read or help.',
      'Try RB flat / #2 drag to see defenders trade receivers. Why & Tradeoff explains the limits.',
      'These are teaching examples, not exact in-game reactions.',
    ],
  },
  {
    topic: 'Teams, playbooks, and formations', icon: '🏈', title: 'Explore before you kick off',
    body: 'Use Teams, Compare, and Forms to prepare without rebuilding a scout from scratch.',
    points: [
      'Teams offers team profiles as a starting point. Change the scout when your actual opponent plays differently.',
      'Compare shows which formations two defensive playbooks share and what each adds.',
      'On Forms, pick a formation to see its alignment, personnel, strengths, and weaknesses. Compare overlays two starting alignments.',
      'Play Art shows every play in that formation. Tap one to enlarge it, then Customize this play to open it in Play Builder. Customize on the formation page starts from a blank canvas.',
    ],
  },
  {
    topic: 'Find my playbook', icon: '📚', title: 'Which playbook has these formations?',
    openFinder: true,
    body: 'Open Compare → Find my playbook. Browse by family, then choose Must have or Optional beside each formation.',
    points: [
      'Try Nickel Over, 3-3-5 Penny, and 3-3-5 3 High Penny. The checkbox fills when you choose either priority.',
      'Tap View matching playbooks. Books that meet every Must appear first. Closest alternatives list the required formations they are missing.',
      'Select two books and tap Compare 2 playbooks to see what each includes. Edit picks keeps your selections.',
    ],
  },
  {
    topic: 'Save, review, and share', icon: '💾', title: 'Keep what worked',
    body: 'Use the Call Sheet and Notes buttons on Plan to keep useful calls and game observations close at hand.',
    points: [
      'Call Sheet offers Save PDF, View PDF, and Edit call sheet without leaving your plan. Promote or exclude existing calls per situation, then Update PDF; the live plan stays unchanged. On iPhone, use Save to Files when the share sheet opens.',
      'Notes and Drive Log keep game observations. Share lets you send or copy your current recommendation summary.',
      'Export / Import backs up saved opponent profiles. Play Builder macros save separately on this device; profile exports do not include them.',
    ],
  },
  {
    topic: 'Phone setup and feedback', icon: '📱', title: 'Keep it handy on game day',
    body: 'Use your browser’s Add to Home Screen or Install option to open Scheme Builders like an app. The far-right navigation button switches light and dark mode.',
    points: [
      'Saved profiles, notes, call tests, and macros live in this browser on this device. They do not automatically sync to another device.',
      'In Play Builder, name your setup and tap Save macro. Report a bug opens an email to help@schemebuilders.com with the setup included—add what happened and a screenshot, then send it.',
      'Reopen this guide anytime from Guide on Scout. Use the topic picker to jump directly to a feature.',
    ],
  },
];
