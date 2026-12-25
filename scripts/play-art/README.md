# Play art reader

These scripts turned the play-call screenshots into `src/data/playDiagrams.js`.
You only need them to add or re-read plays. The app never runs them.

1. Put the grid screenshots in `grids/` here, one PNG per screen. They are not in the repo.
2. Export `PLAYS` to `plays.json` and `ALIGN` to `align.json` here.
3. Run in order: `names.py`, `rays2.py`, `solve.py`, `final.py`, `emit.py`.

`emit.py` writes the data file, holds the plays corrected or added by eye, and lists
where the art disagrees with `src/data/plays.js` in `catalog_diff.json`.
Needs Python with OpenCV, NumPy, SciPy, scikit-learn and the Tesseract program.
