# Khatwa redesign review

The review branch starts at `f24132297a00eda49df42695ee5f89c3ef6333b0`. GitHub main, the latest Pages deployment, and `refs/tags/rollback/khatwa-polish-live-20261210` resolved to that SHA before changes. The earlier polish checkout is retained.

## Design and content

- The Paper surface, quieter navigation, shared title scale, and active states guide learners from the first lesson through the lab and tools. Existing dark and custom theme variables supply the colors.
- The first lesson describes its immediate outcome. Flow removes the promotional eyebrow and duplicate input message. Skill Builder removes the repeated overview and keeps its privacy notice. Python explains how to start and puts the diagram legend behind a native keyboard-operable disclosure. AI lessons retain their teaching material and share the same spacing and card rhythm.
- Playback uses the same lesson step for the source highlight, line label, scene values, and terminal output. Changed values and the highlighted source share a short cue. Navigation and trace animation are gated by the reduced-motion preference.
- The next feature should be JavaScript in Execution View, on a separate branch with a static parser and explicit syntax coverage. Keep analysis on-device, without evaluating or uploading source. Validate supported and unsupported constructs independently of UI language.

## Sources

The [Khatwa workflow](https://drive.google.com/open?id=1jnjiOrvMS6gceiQ7PnBwmOsHP9yTqJ6h) and [Gemini source index](https://drive.google.com/open?id=1281Uaq8JUAa2Oluy8sdGG_FcomhlewQj) informed the review. Original implementation throughout, with no imported prompts, code, images, fonts, or dependency additions. The existing fonts and repository notices are retained.

- [Starlight Steps](https://starlight.astro.build/components/steps/) informed the next-action hierarchy and trace order.
- [Open Props](https://open-props.style/) informed the shared spacing and radius approach using Khatwa's own values.
- [Radix Accordion](https://www.radix-ui.com/primitives/docs/components/accordion) informed progressive disclosure. The diagram legend uses the browser's native details control.
- [shadcn Button](https://ui.shadcn.com/docs/components/base/button) informed the distinction between the primary action and its secondary controls.

These are visual and interaction references only. No third-party license or attribution grant is relied on.

## Verification and review limits

- `node --test tests/*.js` passed the Python regression suite.
- Touch-enabled Chromium emulation covered 320, 360 and 1280 CSS pixels in Arabic RTL and English LTR. The path, lesson, settings, Python, Flow, Skill Builder and AI views had no document-level horizontal overflow. The lesson trace showed source line 2 with the greeting output, Python starter selection and node activation worked, the legend opened, the Flow prompt populated, and the Skill Builder disclosure and input worked.
- Browser-only substitution of the local changes over the published baseline was used for the checks and the seven-screen before/after board. Initial entry and suggested lesson were self-checked. No children or other external participants were recruited.
- Real-device touch, screen-reader behavior, all palette combinations, full quiz persistence and a comprehensive contrast audit remain to be checked before release.
