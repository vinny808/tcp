# TCP MedRec

Offline discharge medication reconciliation aid for pharmacists. Decision support only; it does not replace clinical judgment, the chart, or product labeling.

Open https://tcpmeds.com/ in Safari, tap Share > Add to Home Screen, then open the icon once while online. After that it works offline.

Nothing typed or scanned is saved or sent anywhere; everything runs on the device. Use de-identified lists only.

## Files

- `medrec-b.html`: the app (Signal layout).
- `rules.js`: the rule engine. Drug dictionary, list parsing, PTA / hospital / discharge comparison, `analyze()`, guideline rules, and the note and message text. No page code runs here at load time.
- `cheatsheets.html`: SNF and CHF quick references.
- `medrec-d.html`, `medrec-a.html`, `medrec-c.html`, `medrec.html`, `index.html`: redirects to Signal, kept so old bookmarks and home-screen icons still work. Original B was retired in v80.
- `sw.js`: offline cache. Bump `CACHE` whenever any cached file changes.

## Pasting from Epic

`readEpicPaste()` in `rules.js` reads text copied from Epic before parsing:
the AVS "Your Medication List" (START / CHANGE / CONTINUE / STOP sections, "Commonly known as", "(X mg total)" doses),
Med Rec / Prior to Admission tables (tab-separated, with Not Taking / Taking Differently),
and inpatient order lists ("25 mg, Oral, 2 times daily"). STOP-section medicines are set aside, prescriber names,
pharmacy blocks, and timestamps are dropped, and Epic's spelled-out numbers ("2 (two) times a day") are normalized.
Samples live in `tests/epic/`; add a real de-identified paste there with its expected result whenever a format breaks.
The **Copy as a test case** button under any paste box copies the paste (identifiers removed) and how each line was read, ready to turn into a new sample.

## Allergy and dose checks

`applyV88Allergy()` matches any drug in the allergy list against the drug table (brands too), reads plural class names ("NSAIDs", "beta blockers"), and checks known cross-reactivity: aspirin and nonselective NSAIDs, phenanthrene opioids, dopamine-blocking antiemetics, ceftazidime and aztreonam, aromatic anticonvulsants, and penicillin with carbapenems (information only). Intolerances (nausea, GI upset, cough) are moderate, not high.
`MAX_DOSE` in `rules.js` holds daily ceilings for about 80 drugs, with lower ceilings by age and CrCl; ranges such as "1-2 tablets every 4 hours" count the larger number.

## Saved work, keys, and printing

The current patient is kept in this browser for 24 hours, so a closed tab picks up where it left off; **New patient** clears it.
Keys: Alt+1–4 jump to Patient, Lists, Review, Note; Ctrl/Cmd+Enter adds a paste; J/K, R, N, D, U, Z in Review; ? lists them.
The Note step opens with an at-a-glance summary (new, changed, not on the discharge list, interventions) and a **Print note** button.
Tools → Rule review lists rules dismissed at least half the time; a dot on Tools appears when that list has not been opened for 30 days.

## Themes and layout

Tools → Color theme: Calm (navy and teal, the default), Dark, Follow this device, or Signal (black and blue). The choice is shared with the cheat sheets. On wide screens Review has three panes: the patient (labs, allergies, progress, Before discharge), the medicine queue, and the decision. The cheat sheets have a grouped sidebar, threshold tiles, and a drug lookup card built from `rules.js` (maximum dose, kidney note, Beers plan, QT, MME or steroid factor, allergy cross-reactivity).

## Version

`APP_VERSION` and `APP_RELEASED` at the top of the v91 block in `rules.js` set the version shown on the site (top bar, Tools, and page footers). Bump both, and the `CACHE` name in `sw.js`, with every release. When online, the time shown is when the running copy of `rules.js` was published.

## Cheat sheets

`cheatsheets.html` has 13 sections. Allergy cross-reactivity, maximum doses, Beers plans, MME and steroid factors, and short-course antibiotic durations are built from `rules.js` (`cheatsheetData()`), so they always match the flags. Each card in Med Rec links to its section (`cheatsheetLink()`), with the drug pre-searched. Sections fold on phones and each one prints on its own.

## Training mode

Load a TCP 4.0 training case or a realistic patient, go to Review, and choose "Practice this case". The app hides
its flags; the learner marks problems by TCP category per medicine, then "Check my answers" scores them against
the case's answer key (`expect` in the example).

## Tests

```
node tests/run-tests.js
```

- `tests/practice-cases.json`: the eight TCP 4.0 practice cases (plus a workflow case). Each lists rules that must fire and rules that must not.
- `tests/epic/`: Epic paste samples and `expected.json`.
- `.github/workflows/tests.yml`: runs the tests on every pull request; a green check means safe to merge.
- `tests/examples-snapshot.json`: the rules each built-in example raises. If you change a rule on purpose, run `node tests/run-tests.js --update` and review the diff before committing.
