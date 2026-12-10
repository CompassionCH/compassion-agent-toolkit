# Capture

`capture/helper.mjs` drives the real app with Playwright at human pace, records the screen and writes `capture/timeline.json`; `capture/capture.mjs` is the script that uses it. The template's `capture.mjs` is an example to replace.

## How it records

- Chromium runs headless with a 1920×1080 viewport at device scale factor 2, launched with `--force-device-scale-factor=2`. Without that flag the screencast delivers CSS-pixel frames whatever the context's scale factor, and text blurs at zoom 2.
- Chrome's screencast sends one JPEG per screen change, stamped with the time. `finish()` turns them into a constant 60 fps H.264 file, `public/capture/screen.mp4` (3840×2160), and deletes the frames.
- Recording starts once the start URL has loaded. A navigating click or a `goto` cuts its loading time from the video: the viewer sees the click, then the loaded page.
- The capture shows no cursor. The helper records its path, and the composition draws it.

## A phone version

`startCapture({ phone: true, … })` captures the app as a phone shows it, and the video comes out in portrait (1080×1920): see [composition](composition.md#portrait).

- The viewport is 390 CSS px wide (a common phone; `phone: 412` or another even number sets the width: the video encoder refuses an odd size, so an odd width throws before filming, and the height is rounded to even), as tall as fills the portrait stage (`phoneViewport` in `src/plan.js`), at device scale factor 3. The context is a touch phone: `isMobile`, `hasTouch` and a phone browser's user agent, so the app serves its mobile layout.
- `click` and `type` tap with the finger. There is no pointer: the video draws a fingertip that lands just before each tap and leaves a ripple. When a fixed bar (a bottom tab bar, a sticky header) covers the element, they first swipe it up to the top third, so the tap never hits the bar; when the page cannot scroll it clear (the element sits at the bottom of the page), they throw an error naming the bar rather than tap it. `focus` and `park` move nothing; a ringed `focus` waits the pace's `dwell` instead, the time a pointer would take to reach the ring, so a step made of one ringed focus still shows its ring. `rest` does not apply.
- `scroll` swipes: real touch events, in strokes of at most 60 % of the screen, eased so the page does not fling on (the fingertip in the video follows the same easing). A target already in place (under 10 px away) makes no swipe: a touch that hardly moves would be a tap. The timeline keeps each stroke's path (`swipe`), and the video draws the fingertip sliding along it.
- `hover` throws: a phone has none. Ring the element with `focus(target, { ring: true })`, or tap it.
- The caption sits at the bottom over the screen, as in landscape: a target in an app's fixed bottom bar (tab bar) is framed above it, the screen panned up as far as needed.
- Zoom stays rare: the phone screen already fills the frame, and above zoom 1.2 the text softens. Captions say *tap*, not *click*.

## API

```js
import { startCapture } from './helper.mjs';
const cap = await startCapture({ url, hide: ['.update-nag'] });
const { page } = cap;
await cap.step('log-in', async () => {
  await cap.type('#user_login', user);
  await cap.type('#user_pass', password, { secret: true });
  await cap.click('#wp-submit', { navigates: true });
});
await cap.finish();
```

| Call | Does |
| --- | --- |
| `startCapture(options)` | Launches the browser, runs `prepare(page)` if given (on a blank page, before `url` opens: for cookies, routes, or a login that navigates by itself), opens `url`, starts recording. Options: `url` (required), `storyboard` (default `storyboard.json`), `viewport` (16:9 CSS px, default 1920×1080), `scale` (2), `hide` (CSS selectors hidden on every page and frame), `pace` (overrides below), `cursorStart` ({x, y}), `headless` (true), `phone` (see [A phone version](#a-phone-version)). |
| `step(id, fn)` | One storyboard step; `id` must exist in the storyboard. The camera frames the union of the elements acted on, or what `focus` names. Steps cannot nest. |
| `click(target, opts)` | Moves along an eased, slightly arched path, dwells, clicks, then pauses. `navigates: true` waits for the new page and cuts the load. `until: locator` waits for that element (a single-page view), also cut; when it is an image, until the image has loaded. `position: {x, y}` clicks at that offset in the element. `pause` overrides the pause after the click. |
| `type(target, text, opts)` | Clicks `target` (or types into the focused element when `target` is `null`), then types at the pace's speed with natural jitter. `secret: true` writes dots to the timeline instead of the text. The ring follows the field's box after typing, as text can reflow it. |
| `press(keys, opts)` | Presses a shortcut such as `'ControlOrMeta+a'`; the video shows it as key badges unless `show: false`. Write a letter in lower case, as a real key sends it: `'ControlOrMeta+S'` sends a capital `S` that an app listening for `s` ignores. Badges show letters in capitals either way. |
| `hover(target, opts)` | Moves to the element and dwells (`dwell`, from the pace). Not on a phone. |
| `focus(target, opts)` | Frames the camera on an element without acting on it. A list of targets frames and rings one box around them all: only for a group the viewer knows as one thing, such as the filters (see [Framing](storyboard.md#framing)); `text` then does not apply. `ring: true` also puts the spotlight on it, and the cursor sets off with the ring to rest beside the element: right of it, level with its middle. `rest` names another spot: `{x, y}` relative to the element's box, `{ target, position }` beside another element (the first useful item of a large area, a list or a page), or `false` to leave the cursor where it is, when a click on the element follows at once or for a notice across the screen that fades in a moment. With `ring: true`, `text: 'words'` measures those words inside the element, as the screen shows them (across a link or bold, a line break in the source as a space), and rings them compactly, clear of the lines and words around them: `cap.focus('#intro', { ring: true, text: 'your name' })`. |
| `park(target, position)` | Rests the cursor beside an element without ringing it, as `focus` does: after an action, so the cursor sits on empty space rather than over a label or a word. |
| `scroll(target)` | Brings the pointer over the element's column, then wheels until the element sits near the top third: the wheel moves whatever is under the pointer, so a panel that scrolls on its own (a sidebar) scrolls rather than the page. In an Odoo form the wheel changes a number field under the pointer: scroll it by script instead, as the [Odoo notes](apps/odoo.md) say. |
| `wait(seconds)` | Holds while the screen shows something worth reading. |
| `goto(url)` | Navigates by address, with the load cut. |
| `finish()` | Stops recording, encodes the video, writes the timeline and warns about storyboard steps not captured. |

A `target` is a CSS selector or a Playwright locator. Prefer role locators (`page.getByRole('button', { name: 'Save' })`). For elements inside an iframe, use `page.frameLocator(…).locator(…)`: boxes come back in page coordinates.

**Pacing** follows the storyboard's `pace` ([storyboard](storyboard.md#pace)): `PACES.<pace>.capture` in `src/plan.js` overrides the brisk defaults in `capture/helper.mjs`, and `startCapture`'s `pace` option overrides both, for one capture that needs it. The brisk defaults: `charsPerSecond` 12, `leadIn` 0.4 s at the start of a step (the camera moves first, then the cursor), `beforeClick` 0.15 s, `afterClick` 0.8 s, `afterType` 0.5 s, `afterPress` 0.6 s, `afterLoad` 0.8 s, `dwell` 0.6 s on a hover, `keepBeforeCut` 0.25 s of the old page after a navigating click, cursor moves of 0.35 to 0.9 s. The relaxed pace types 7 characters a second, moves and pauses about 1.5 times as long, and shortens `leadIn` to 0.3 s: the cursor sets off while the camera is still moving, and the read-first pause then holds once both have arrived. When the capture pauses less after a click than the pace's hold, the plan adds a hold.

**The cursor guides the eye.** Where the video rings an element, the cursor goes there: a ringed `focus` moves it, a click or typing lands on it. Choose resting spots on empty space: never over the words the caption names, a row that reveals actions on hover, or a menu item that opens a flyout. The first time in a step that the cursor reaches an element, before anything acts, the helper records it as the step's `readAt`: the composition holds the read-first pause there, with the cursor on or beside the element, rather than on a frame where the cursor waits elsewhere. The pause stays at the step's start when the cursor reaches nothing before the step acts (a step that acts from the keyboard alone), or when the helper had to scroll the element into view first.

**A ringed `focus` moves the real mouse.** A menu or a tooltip that a hover opened can close when the mouse leaves it: ring a result inside one with `rest: false`.

## Repeatable captures

- Restore the app's data before each capture: the script runs `CAPTURE_RESET` (a shell command) first when it is set.
- Use a test account whose interface language is the captions' language, with first-run guides already dismissed.
- Hide what the viewer must not see or should not be distracted by (update notices, cookie banners, other people's data) with `hide`, rather than editing frames later.
- Take the login from environment variables the human sets before starting the agent (the template reads `APP_USER` and `APP_PASSWORD`), or use the test account they name. Never read a credentials file to get it.
- `secret: true` keeps typed text out of the timeline only: the video shows what the field shows. When signing in is not part of the tutorial, log in inside `prepare` (`startCapture({ prepare: async (page) => { … } })`), before the recording starts.
- The recording follows one tab. Open links in the same tab, for example through a menu link rather than one that opens a new tab.

## Timeline

`capture/timeline.json`, all times in seconds from the first frame, all boxes in the viewport's CSS pixels. A phone capture adds `"touch": true` to `app`, and each of its `scroll` actions carries `swipe`: the strokes, each `{ start, end, from: [x, y], to: [x, y] }`.

```json
{
  "version": 1,
  "app": { "url": "…", "viewport": { "width": 1920, "height": 1080 }, "deviceScaleFactor": 2 },
  "video": { "file": "capture/screen.mp4", "width": 3840, "height": 2160, "fps": 60, "duration": 34.1 },
  "frames": [0, 0.017, 0.4],
  "cuts": [[6.4, 7.48]],
  "steps": [
    {
      "id": "log-in", "chapter": "log-in", "caption": "…", "start": 0.05, "end": 8.28,
      "target": { "x": 825, "y": 255, "width": 270, "height": 176 },
      "actions": [
        { "type": "type", "start": 1.2, "end": 1.9, "box": {}, "boxEnd": {}, "label": "Username or Email Address", "text": "editor", "keys": [1.2, 1.29] },
        { "type": "click", "start": 6.9, "end": 7.4, "t": 7.4, "at": [960, 410], "box": {}, "label": "Log In" }
      ],
      "shortcuts": [{ "t": 22.76, "keys": ["ControlOrMeta", "a"] }],
      "cursor": [[0.05, 1190, 626], [0.47, 1101, 588]]
    }
  ]
}
```

A click with `navigates` or `until` records `nav: true`: the composition shows the new view whole. A step also records `readAt` (see above), and a `focus` action records `rest: false` when the cursor stayed away on purpose (the `[cursor]` check skips that ring) and `measured: true` when its box is a few words. `frames` lists the screen-change times, which the stillness check uses. `cuts` are loading waits removed from the video. Actions also include `scroll` (from `cap.scroll`, or the scroll that brings an element into view before acting on it) and `goto`, without a box: the plan rings an element during the read-first pause only when nothing moved the page before the step's first action. Each action's `label` (accessible name, label or text) lets `npm run check` warn when a caption's bold label does not match what was acted on.
