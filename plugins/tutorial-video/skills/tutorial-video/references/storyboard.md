# Storyboard

`storyboard.json` is the plan the human approves, and the single source of every word the video shows: captions, chapter titles, intro and outro. The capture follows its steps in order and copies each caption into the timeline as a record; the composition and the `.srt` read the text from the storyboard, so a caption edit or a translation needs no new capture.

## Fields

```json
{
  "slug": "edit-home-title",
  "title": "Change the home page title",
  "lang": "en",
  "keyboard": "mac",
  "pace": "relaxed",
  "intro": { "title": "Change the home page title", "subtitle": "Example website · WordPress" },
  "outro": { "title": "That's it", "subtitle": "Log in, open the page, change the text, choose Save." },
  "chapters": [
    {
      "id": "log-in",
      "title": "Log in",
      "steps": [
        { "id": "log-in", "caption": "Enter your username and password, then choose **Log In**.", "target_s": 7 },
        { "id": "dashboard", "caption": "This is the **Dashboard**.", "target_s": 2.5 },
        { "id": "type-title", "caption": "Type the new title.", "zoom": 1.7, "target_s": 2.5 }
      ]
    }
  ],
  "translations": {}
}
```

| Field | Meaning |
| --- | --- |
| `slug` | Output file name: `out/<slug>.mp4`. |
| `lang` | Language of the captions written here. |
| `keyboard` | `mac` or `windows`: how key badges name modifiers (`⌘ cmd` or `Ctrl`). Match the viewers' computers. |
| `pace` | `relaxed` (default) or `brisk`, from who watches. See [Pace](#pace). |
| `intro`, `outro` | Card texts. A line break (`\n`) in a title splits it. `outro.items`, a list of short lines, turns the outro into a checklist, each line ticked in turn: what the viewer must not forget. The outro then lasts until every line is ticked and read, longer than `timing.outro` when needed. `npm run storyboard` lists the items and each step's ring label for the human to approve. |
| `chapters[].id`, `steps[].id` | Stable ids: `cap.step(id)` and translations refer to them. |
| `steps[].caption` | One idea. `**Label**` marks a UI label, shown in the emphasis colour and as `<b>` in the `.srt`. An empty caption is allowed for a short moving step. A line break (`\n`) keeps two short sentences on two lines, in the video and in the `.srt`: only when a caption names two things side by side (choose a child, *and* download them all), not to lay out every caption. |
| `steps[].target_s` | Planned seconds for the human to review, an estimate. The video gives each step what the capture takes (plus its read-first pause), held until its caption is read; `npm run check` warns when the caption needs more than planned. |
| `steps[].camera` | `wide` (the default: the whole screen, a ring on the element) or `target` (zoom in on the step's element). A step with `zoom` zooms in. See [Framing](#framing). |
| `steps[].label` | Optional, shown in a pill by the step's ring: the element's name as the app writes it ("Website › Banner text"), or, on the step that shows a value elsewhere, where it comes from ("From: Website › Banner text"). It tells the viewer what the ring points at without reading the caption. |
| `steps[].zoom` | Zoom in on this step's element, 1 to 2, for an element too small to see on the whole screen; the camera still zooms out to fit the target. `camera: "target"` without `zoom` uses `brand.json` `camera.zoom`. |
| `steps[].ring` | `false`: the step's clicks and typing get no ring, for a control the viewer finds without help (the arrows of a picture viewer). A ringed `cap.focus` still shows. |
| `steps[].continues` | `true`: this step's caption adds to the step before it (same chapter), which stays on screen. See [Framing](#framing). |
| `steps[].kind` | `action` (the default) or `orientation`: a step that says what the screen shows and acts on nothing. It gets its reading time, no read-first pause, a ring on what its caption names, and the cursor beside it. `npm run check` reports an error when such a step's capture acts or rings nothing; the scroll `focus` makes to bring the element into view does not count. See [Explaining before doing](#explaining-before-doing). |

## Writing captions

- Give one idea per caption, in the imperative for an action ("Choose **Save**.") and as a plain statement for a result ("The home page shows the new title.").
- Write a UI label exactly as it appears on screen, in bold, even inside a sentence in another language.
- Keep a caption under about twelve words. A caption stays on screen for its reading time (see [Pace](#pace)), so every word slows the video.
- Name the place before the control when the screen is busy: "In the left menu, choose **Pages**."
- Use one verb per kind of action: *choose* a button, link or menu item; *click* a place in the content; *type* text; *press* keys.
- When two things on screen could match a word, name the one meant: "the main heading", not "the title", on a page that also shows its own title.
- Start where the viewer starts: the first caption names the address of the first screen.
- After an action that saves or sends, give the app's confirmation its own step, framed and ringed (`cap.focus(…, { ring: true })`): it is how the viewer knows it worked. The video keeps a ringed result on screen to the end of its step, for at least 2.5 s at the relaxed pace (1.5 s brisk). When the notice appears across the screen from the action and fades within seconds, leave the cursor on the action (`rest: false`): the camera and the ring take the eye there.
- Never narrate what the viewer sees happen (the cursor moving, a ring appearing, "its toolbar appears"): say what the screen is for, or what to do.
- A chapter covers one task, for 60 to 120 seconds at the relaxed pace (60 to 90 at the brisk pace). Split a longer task; merge chapters that are too short.

## Pace

The pace is set once per video, from who watches. It drives both the capture (cursor speed, typing, pauses) and the composition (reading times, holds, camera moves), so a change of pace needs a new capture.

| Pace | For | Composition | Capture |
| --- | --- | --- | --- |
| `relaxed` (default) | beginners and non-technical viewers, and whenever the audience is unknown | Read first: the cursor sets off with the spotlight and reaches the element, then the frame holds for half the caption's reading time (2.5 s at most) before the action lands, so the eye is on the element while the caption is read. Captions read at about 130 words a minute (1.5 s + 1 s per 2.2 words). 1.2 s after each click; 1.2 s camera moves. | 7 characters a second; slower cursor; longer pauses before and after each click |
| `brisk` | viewers who already know the app | No read-first pause. 1 s + 1 s per three words; 0.6 s after each click; 0.9 s camera moves. | 12 characters a second |

The numbers live in `PACES` in `src/plan.js`. A relaxed video runs about 1.5 times as long as a brisk one: plan chapters of 60 to 120 seconds.

## Explaining before doing

A video that only says what to click teaches the clicks, not the app. Where a screen, panel, dialog or toolbar appears that the viewer will meet again, give it one orientation step (`"kind": "orientation"`) before the next action, saying what it is and what it is for: "This list shows every page of the website.", "This toolbar formats selected words: bold, italic, link."

- Keep only the ones that help the viewer do the task or recognise the screen next time. It is not a tour: one idea per caption still holds.
- Name what an icon-only button does ("bold, italic, link"), not a bold label the screen does not show.
- When a caption holds an action and an explanation ("Click the photo: its toolbar appears at the top of the section."), split it: the action, then the orientation step.
- In a series of videos, explain each screen in one video and name it there; another video that shows the screen again does not repeat it.
- Each orientation step adds its reading time: count it against the chapter's length.

## Showing cause and effect

- **A new screen whole, then close in.** When the viewer arrives on a screen they have not seen, give it a `wide` orientation step whose caption names it ("This is the trip's **Website** tab."), then the steps that act on it. The camera follows the same idea at every step: see [Framing](#framing).
- **A value, then where it shows.** When a step sets a value that shows somewhere else (a web page, a report, a list), follow it with a step that goes there (`cap.goto`, or the menu the viewer would use) and one that rings the value (`cap.focus(…, { ring: true })`), captioned with where it comes from: "The **Banner text** shows under the dates."
- **Before and after.** When an action makes something appear or disappear (a line, a button, a section), let the viewer see that place before and after. A step has one framing, and `cap.focus` sets it for the whole step, so either give the "before" a short step of its own (`cap.focus(place)`, captioned with what is there now), or focus the action's step on a container that holds both the control and the place that changes.

## Framing

The viewer must always know where on the page they are, without the camera moving more than it needs to. Plan each step from the step before it and the step after it.

1. **One emphasis per element.** Either ring the element on the whole screen and act (the default: a ring is enough to show where it is), or zoom in on it and ring it once the camera has arrived (`zoom` on the step, only for an element too small to see on the whole screen). Never ring it on the whole screen, remove the ring, zoom in, then ring it again.
2. **Decide the zoom per transition, from the next step.** When a click sends the viewer to another page, another view or another area of the page, the camera leaves the close-up: it pulls back to the whole screen as a `navigates` or `until` click or a `goto` loads another view. Stay zoomed in only when the next action is inside the same zoomed area.
3. **No pan while zoomed in.** Never move a close-up across the page: it reads as a moving view the eye cannot follow. Between two zoomed steps whose targets are not in one close-up, the composition goes through the whole screen.
4. **Scroll wide, then act.** A scroll while the camera zooms reads as a jump. Bring the element into view in a step on the whole screen, by script and smoothly (see the scroll note in [Odoo](apps/odoo.md)). This holds for the first step too: the recording starts on the top of the first page.
5. **Present a page on the whole screen.** To present what a page holds (a section, the filters, the list), give each part an orientation step that rings it without zooming. One ring may hold a group that any viewer knows as one thing (the filters, a toolbar): `cap.focus([a, b], { ring: true })`. Things specific to this app, which the viewer does not know yet, each get their own ring and caption. Leave out a ring the viewer does not need (`"ring": false`).
6. **Text bit by bit.** When a caption has two parts that go with two moments ("A new picture?", then, after a scroll, "This button on your first page takes you to it."), split it over two steps and mark the second `"continues": true`: the first part stays on screen and the second fades in after it. Only the added words count for its reading time.
7. **A clean start.** After the title card, the screen shows still and whole for a moment (`PACES.<pace>.open`, or `brand.json` `timing.open`), with no caption, before the first step. Check the first seconds of the render for a caption, a scroll or a zoom that flashes by.

## Translations

`translations.<lang>` maps keys to text; a missing key falls back to the storyboard's own text.

| Key | Replaces |
| --- | --- |
| `<step id>` | that step's caption |
| `chapter:<chapter id>` | that chapter's title |
| `intro.title`, `intro.subtitle`, `outro.title`, `outro.subtitle`, `outro.items` | the card texts (`outro.items` a list) |
| `label:<step id>` | a step's ring label |

Render a language with `npm run render -- --lang=<lang>`; the stills and the checks take the same flag. Durations follow each language's reading times. `npm run check` warns about steps a translation lacks.
