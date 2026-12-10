# Khatwa editor and playback review

This refinement builds on `57c838e5ccc29e87c6ae30a8a150a84aa44335ae` on `design/khatwa-full-redesign`. The circular unit selector and independent Scenes area remain in place. The standalone Skill Builder view, route, and assets were removed. The AI curriculum, reusable SKILL.md example, and existing AI progress key were retained.

## Behavior

- Python source remains in the textarea and in memory for the current session. The editor has no application line cap. Large text still consumes device memory. Analysis is debounced, stale jobs are canceled, and the existing time and graph budgets still apply.
- If the entire source is beyond the analysis budget, select a complete function or a smaller group of complete lines in the editor and choose **Analyze selection**. The worker receives only those lines and maps them to the original line numbers. Coverage identifies the lines outside the current diagram. The selection does not change the editor source.
- **Help me write** is an optional Arabic/English disclosure. It gives a starting example or a single hint for a missing colon, an indentation diagnostic, or a budget issue. It never inserts, runs, sends, or saves source.
- Lesson input events previously updated the model and Flow text without redrawing the teaching scene until a later interaction. They now refresh the current trace while retaining the focused input. The while lesson separately shows the increment source line, the for cursor travels to its next value, and conditional output follows the active branch.

## Checks

- `node --test tests/*.js` passed, including absolute node locations, coverage, and the missing-colon diagnostic for a selected region beginning on line 25,001.
- In touch-enabled Chromium emulation at 320px, manual stepping and reset passed in Arabic and English for Input/Output, Variables, Operators, Conditions, For, While, Functions, Lists and Debugging. For lessons with editable inputs, the check also changed an input and observed the scene without moving keyboard focus.
- The four AI activities opened and their representative controls responded in both languages. The old `#skill` route fell back to the learning path and the standalone navigation entry was absent.
- A synthetic paste of 30,001 lines and 600,012 characters stayed intact. The over-budget message directed the user to select code. Analyzing the last line preserved the buffer and reported scope with the original line number. Empty and missing-colon hints appeared.
- At 360px, the old shell reproduced stale greeting output after typing, the changed shell displayed the new name immediately, and Play/Pause/Resume/Reset passed. English AI controls were also exercised with Enter. Mobile gesture comfort, physical keyboard and screen-reader coverage, performance on low-memory devices, and end-to-end quiz persistence remain unverified.

## Local preview

Unzip the preview, open the extracted directory, and run `python -m http.server 8000`. Open `http://localhost:8000/` so the browser can load the local worker. The archive is a static preview and has no build step.
