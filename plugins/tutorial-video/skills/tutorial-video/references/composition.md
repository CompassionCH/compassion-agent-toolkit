# Composition

The Remotion project in the template. For Remotion's own API, read the agent skills installed in the project (`npx remotion skills add`); this file covers what the template adds.

## The plan

`src/plan.js` is pure JavaScript, shared by the composition and by every script, so what the scripts check is what renders. `buildPlan({storyboard, timeline, brand, lang})` returns frames, never seconds. Its shape is typed in `src/plan.d.ts`.

- **Time.** Each step plays its source range, minus the capture's cuts, then holds its last frame as long as its caption needs and as long as the 0.6 s after-click rule needs. Cards are inserted between chapters. `pieces` is the resulting list of played and frozen ranges; `sourceAt(plan, f)` and `outputAt(plan, t)` map between output frames and capture seconds.
- **Camera.** `cameraFor` picks each step's zoom: the brand's preference, lowered until the target fits the area left above the caption panel, kept between 1 and 2. It centres the target in that area and keeps a close-up inside the captured screen. When the target would sit under the bottom caption, that step's caption moves to the top. `cameraAt(plan, f)` springs between steps' framings over `camera.duration`, critically damped, with no linear segment. A long pan between two close-ups pulls back a little mid-way. The camera returns to a wide shot behind each chapter card.
- **Captions.** Consecutive steps with the same text form one caption. Captions of one chapter share one panel, whose text cross-fades.

## Components

Layers, bottom to top:

| Component | Draws |
| --- | --- |
| `ScreenClip` | the stage background and the captured screen (inset, rounded, shadowed), under the camera transform; one `<Video>` per piece, frozen pieces inside `<Freeze>` |
| `Highlight` | a ring around the element in use, from the cursor's approach until just after the action |
| `Cursor` | the pointer along the recorded path, scaled with zoom, pressed and rippling on each click |
| `Captions` | the lower third: chapter number and title, the chapter progress segments (`Progress`), then the caption |
| `KeyBadges` | keycaps for each `press`, above the caption, pressed down on the key frame |
| `Cards` | intro, chapter and outro cards on one background per run of adjacent cards, with the brand's thread and a slow push-in |
| `Sounds` | `public/sfx/click.wav` per click, `key-1..3.wav` per keystroke |

Remotion renders animation only from `useCurrentFrame()`: a CSS transition or animation would not render. Keep motion in springs (`components/motion.ts`), not linear interpolation.

## Brand

`brand.json` holds everything brand-specific; no component hard-codes a colour, font or name.

| Field | Meaning |
| --- | --- |
| `appName` | Shown on cards when there is no logo. |
| `colors.cardBackground`, `cardBackgroundTo` | Card background, a radial gradient between the two. |
| `colors.cardText`, `cardMuted` | Card title and subtitle. |
| `colors.stage`, `stageTo` | Background around the inset screen, a gradient. |
| `colors.accent` | Accent for components a project adds. |
| `colors.ring`, `ringOutline` | The highlight ring and click ripple: a band of `ring` between two `ringOutline` lines, so the ring reads on any screen and never passes for the app's own focus outline. They default to `emphasis` and `captionBackground`. |
| `colors.emphasis` | Bold UI labels, chapter numbers, the bar under titles, progress fill. |
| `colors.captionBackground`, `captionText`, `captionMuted` | Caption panel, its text, its chapter label. |
| `colors.cursor` | Pointer fill. |
| `thread` | `[[colour, weight], …]`: the multicolour rule along the cards' bottom edge. |
| `font.family`, `font.files` | Each file is `{url}` (under `public/`) or `{path}` (anywhere on disk, absolute or relative to the project), with `weight`, `style` and `unicodeRange`; loaded with `@remotion/fonts`. A variable font takes `"weight": "100 900"`. Licensed brand fonts use `path`: `npm run setup` links their folder as `public/fonts/external/<n>`, ignored by git, and nothing is copied. Remotion's server follows a linked folder but refuses a linked file. |
| `logo` | `{src, width}` under `public/`, for the cards; a light logo on dark cards. |
| `caption` | `size` (px, at least 32), `width` (panel px), `weight`, `boldWeight`, `opacity` (panel). |
| `layout` | `inset` (share of the width around the screen at zoom 1; 0 for full-bleed), `radius`, `captionBand` (px kept clear of targets), `targetPadding`. |
| `camera` | `zoom` (preferred close-up, 1 to 2), `duration` (seconds per move). |
| `timing` | `intro`, `chapterCard`, `outro` in seconds; `chapterCard: 0` removes chapter cards. |
| `sound` | `click`, `key`: volumes, 0 to 1. |

## Render settings

`remotion.config.ts` sets H.264 (CRF 16, yuv420p), AAC and JPEG frames at quality 95. The render scripts pass `--license-key` only for a paid key (`REMOTION_LICENSE_KEY=rm_sec_…`): Remotion's CLI accepts no other value, and under the Free License it needs none.
