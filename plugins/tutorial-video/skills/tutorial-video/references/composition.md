# Composition

The Remotion project in the template. For Remotion's own API, read the agent skills installed in the project (`npx remotion skills add`); this file covers what the template adds.

## The plan

`src/plan.js` is pure JavaScript, shared by the composition and by every script, so what the scripts check is what renders. `buildPlan({storyboard, timeline, brand, lang})` returns frames, never seconds. Its shape is typed in `src/plan.d.ts`.

- **Time.** At the relaxed pace, the first step of each caption that acts gets a read-first **lead**: a frozen frame while the caption is read. It sits at the step's `readAt`, once the cursor has reached the element, so the camera and the cursor move first and the eye is on the element during the pause; without a `readAt` (a keyboard-only step) it opens the step, with the spotlight already on the element. Either way the step lasts as long. An orientation step does not act, so it gets no lead. Each step then plays its source range, minus the capture's cuts, and holds its last frame as long as its caption needs and as long as the pace's after-click hold needs. Cards are inserted between chapters. `pieces` is the resulting list of played and frozen ranges; `sourceAt(plan, f)` and `outputAt(plan, t)` map between output frames and capture seconds.
- **Camera.** `cameraFor` picks each step's zoom: the brand's preference, lowered until the target fits the area left above the caption panel, kept between 1 and 2. It centres the target in that area and keeps a close-up inside the captured screen. The caption always stays at the bottom: when the target would sit under it, the camera pans further down (a `low` framing; a wide shot moves the whole screen up just enough), until the screen's bottom edge rises at most to the caption band, and a move to or from that framing keeps the same limit. A target too tall to clear the caption at any framing keeps the usual one. Key badges move to the top of a low framing, off the target. A caption that jumps to the top confuses the viewer. `cameraAt(plan, f)` springs between steps' framings over `plan.cameraDuration` (the pace's, unless `brand.json` sets `camera.duration`), critically damped, with no linear segment. A long pan between two close-ups pulls back a little mid-way. The camera keys follow the [framing rules](storyboard.md#framing): a step stays on the whole screen unless it has `zoom` or `camera: "target"`. A step that zooms goes straight in, and its rings wait until the camera has mostly arrived (60 % of the move), never earlier than they would otherwise start. The camera stays zoomed only when the next target lies inside the current close-up; between two zoomed steps whose targets are not, it goes through the step's `overview` (the same screen whole, with the low framing when the target sits under the caption). A click that loads another view (`nav` in the timeline, or a loading cut right after the click) or a `goto` pulls the camera back to the whole screen as the new view shows; that key (`nav: true`) is exempt from the hold after a click. The camera returns to a wide shot behind each chapter card, and after each card an `open` piece keeps the screen still and whole, without caption, for the pace's `open` seconds (`timing.open` in `brand.json` overrides it). The intro's title is gone before the card's background fades, so it never shows over the screen.
- **Captions.** Consecutive steps with the same text form one caption. A step with `continues` adds its caption to the one before: the caption's `prefix` stays on screen, its `read` words fade in after it, and only those need reading time. Captions of one chapter share one panel, whose text cross-fades.
- **Highlights.** Each element acted on gets a ring, from the cursor's approach until just after the action; `hit` is the frame the action lands. The ring of a step's first action starts during the lead instead, when the lead opens the step, unless a scroll, a page change or a loading cut comes first (the frozen frame would not show the element there); a lead held once the cursor has arrived keeps the ring the cursor is at. A ring on the video's last step stays through its hold. A ringed result stays to the end of its step, held for at least the pace's `resultMin`. A ring measured on words (`text`) is compact: 4 px above and below and 6 at the sides, thinner, and the lit area always matches the ring's box. Each ring records whether the cursor is meant to reach it (`guide`, false for a focus with `rest: false`); `ringsAwayFromCursor(plan)` lists the rings it never comes within `RULES.cursorNear` of, which `npm run check` reports as `[cursor]` warnings. Rings of one chapter less than 2 s apart, with no loading cut between them, form one run in `plan.highlights`, and `highlightAt(plan, f)` glides the spotlight from one element to the next within a run.

## Portrait

A capture taller than wide (a [phone capture](capture.md#a-phone-version)) makes a portrait video, 1080×1920; `setFormat` in `src/plan.js` picks the stage from the timeline's viewport, and `buildPlan` and `Root.tsx` call it. The screen fills the stage and the caption sits at the bottom over it, as in landscape; `layout.portrait.captionBand` (default 400 px) is the height kept clear of targets, so a target in an app's bottom tab bar is framed above the caption, the screen panned up. The camera stays on the whole screen by default, as in landscape; a zoom centres the target in the area above the caption. The cursor gives way to a fingertip on each tap and swipe. Cards, captions (never wider than the stage's safe area) and the contact sheets follow the stage. A project makes one format: the phone version of a video is its own project, with its own capture.

## Components

Layers, bottom to top:

| Component | Draws |
| --- | --- |
| `ScreenClip` | the stage background and the captured screen (inset, rounded, shadowed), under the camera transform; one `<Video>` per piece, frozen pieces inside `<Freeze>` |
| `Highlight` | the spotlight: the rest of the screen dims, a thick ring closes onto the element in use, pulses until the action lands, then glides to the next element of the run |
| `Cursor` | the pointer along the recorded path, scaled with zoom, pressed and rippling on each click |
| `Captions` | the lower third: chapter number and title, the chapter progress segments (`Progress`), then the caption |
| `KeyBadges` | keycaps for each `press`, above the caption, pressed down on the key frame |
| `Cards` | intro, chapter and outro cards on one background per run of adjacent cards, with the brand's thread and a slow push-in; the outro's `items` as a ticked checklist |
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
| `colors.accent` | The ring label's pill (unless `highlight.label`) and the outro checklist's ticks; also for components a project adds. `npm run check` wants 3:1 for the label's text on it, and for `cardText` on it, when the storyboard uses them. |
| `colors.ring`, `ringOutline` | The highlight ring and click ripple: a band of `ring` between two `ringOutline` lines, with a soft glow, so the ring reads on any screen and never passes for the app's own focus outline. They default to `emphasis` and `captionBackground`. |
| `colors.scrim` | The colour that dims the screen around the spotlight; defaults to black. A dark brand colour keeps the dimmed screen in the brand. |
| `colors.emphasis` | Bold UI labels, chapter numbers, the bar under titles, progress fill. |
| `colors.captionBackground`, `captionText`, `captionMuted` | Caption panel, its text, its chapter label. |
| `colors.cursor` | Pointer fill. |
| `thread` | `[[colour, weight], …]`: the multicolour rule along the cards' bottom edge (`cards.thread` moves it to the top). |
| `font.family`, `font.files` | Each file is `{url}` (under `public/`) or `{path}` (anywhere on disk, absolute or relative to the project), with `weight`, `style` and `unicodeRange`; loaded with `@remotion/fonts`. A variable font takes `"weight": "100 900"`. Licensed brand fonts use `path`: `npm run setup` links their folder as `public/fonts/external/<n>`, ignored by git, and nothing is copied. Remotion's server follows a linked folder but refuses a linked file. |
| `logo` | `{src, width}` under `public/`, for the cards; a light logo on dark cards. |
| `caption` | `size` (px, at least 32), `width` (panel px), `weight`, `boldWeight`, `opacity` (panel). |
| `highlight` | `dim` (scrim opacity, 0 to 0.7; 0 keeps the ring without dimming), `width` (ring px), `padding` (px between element and ring), `radius`, `pulse` (false stops the pulse), `label` and `labelText` (the label pill and its text, default `accent` and `captionText`). |
| `cards` | `thread`: `bottom` (default) or `top`; `drift`: the push-in's end scale (default 1.035, 1 for a still card); `titleSize` in px (default 92). |
| `layout` | `inset` (share of the width around the screen at zoom 1; 0 for full-bleed), `radius`, `captionBand` (px kept clear of targets), `targetPadding`; `portrait`: `captionBand` (default 400) and `inset` for a portrait video. |
| `camera` | `zoom` (preferred close-up, 1 to 2), `duration` (seconds per move; leave it out to follow the storyboard's pace). |
| `timing` | `intro`, `chapterCard`, `outro`, `open` in seconds; `intro` is a minimum (default 4.5): the title card holds the reading time of its title and subtitle plus 1.5 s when that is longer, so the viewer reads what the video is about. `chapterCard: 0` removes chapter cards. `open` is the still, whole screen without caption after each card (default: the pace's, 0.8 s relaxed, 0.5 s brisk). An outro checklist (`outro.items`) stretches the outro until its items are ticked and read. |
| `sound` | `click`, `key`: volumes, 0 to 1. |

## Render settings

`remotion.config.ts` sets H.264 (CRF 16, yuv420p), AAC and JPEG frames at quality 95. The render scripts pass `--license-key` only for a paid key (`REMOTION_LICENSE_KEY=rm_sec_…`): Remotion's CLI accepts no other value, and under the Free License it needs none.
