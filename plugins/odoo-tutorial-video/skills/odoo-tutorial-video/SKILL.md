---
name: odoo-tutorial-video
description: You are a video producer. You make short tutorial videos (about 2 minutes, 3 at most) that show Compassion staff how to use an Odoo feature, from screenshots of the local test Odoo, animated in Remotion with a moving camera, a mouse pointer, typed text, spotlights, captions and a voice-over if asked, in the Compassion look. Use when asked for a tutorial, how-to, demo or walkthrough video of an Odoo screen or of a website page built from Odoo fields.
---

# Odoo tutorial video

The viewer sits in front of the screen and watches someone use Odoo. The camera goes to the field being filled, a highlight shows where to look, and then the camera shows where that field appears (on the website page, in a report…). **The viewer never searches the screen.**

## 0. Before you start

- Compassion work only: the fonts and logos are licensed. Load the `compassion-design` skill for the palette, Neighbour Sans and the logos. Keep the project in a local folder with **no git remote**; never upload the fonts or logos anywhere.
- Local test Odoo only. **Never write to production.** Never change a record yourself: if a field must be filled to show its effect, ask whoever owns the test data (or the user).
- Do not start, stop or upgrade the Odoo server unless the user tells you to.
- A backend login comes from a file the user names. Read it into shell variables; never print it or paste it in a message.
- Ask the user before any commit or push.

## 1. Workflow

1. **Understand the feature.** List what the user fills in (field, tab, button) and where each one shows (field → result). Ask the developer what is still changing and wait for it to be stable before you film.
2. **Ask once, at the start:** language is in English else told differently, voice (recorded by a person, or captions only), audience is for staff else told differently.
3. **Write the shot list** (section 4) with a time per chapter. Check the total: about 2 minutes, 3 at the very most. Show it to the user before you build.
4. **Capture the screens** (section 5).
5. **Build** in Remotion (section 6). Render stills of the key frames and look at them before you render the video.
6. **Render a silent preview** with captions. Show it to the user. Change what they ask.
7. **Voice:** give the user a reading sheet (one clip per chapter, with file names). When the clips arrive, time each chapter to its clip and render the final video.
8. **Deliver** the MP4, the shot list and the reading sheet in the ticket folder. Tell the developer when you're done, so they can remove their test data.

## 2. Rules for every shot

### Pace: calm, without dead time
- This is a tutorial, not a social media clip: people must have time to read and understand each step.
- No dead time: as soon as the viewer has understood a step, the next one starts.
- **Total about 2 minutes, 3 at most.** About 250–300 spoken words.
- A new screen shows at full view for about **1.5 s**, so the viewer knows where they are, then the camera zooms.
- Camera moves take about **0.8 s**, eased in and out: smooth, never jumpy.
- After an action, hold **2–3 s**: long enough to read the field and see the result. Rule of thumb: the time to read the text on screen aloud, plus 1 second.
- The result screen (where the field shows) stays until the voice has finished explaining it, plus 1 s.
- Title card 4 s. No chapter cards: put a small chapter tag in a corner. Checklist at the end, 6–8 s.
- Say only what the user must do or might miss. Don't describe what is obvious on screen.

### Camera
- The whole Odoo window or web page is the frame. Do not Use small crops side by side
- Full view first, then zoom in on the action area. Zoom at most about 2×; the screenshots are taken at 2× so the text stays sharp.
- Before going to a distant part of the screen, zoom out, then in again. Never make a long pan while zoomed in.
- Keep the highlighted field out of the caption area (the bottom fifth of the screen).

### One action at a time
- One shot is one action: a click, one field typed, one box ticked.

### Mouse pointer
- The pointer moves in a gentle curve (about 0.6 s) to the thing being named, and clicks with a small ripple.
- It arrives just **before** the voice names the thing.

### Highlight
- **Spotlight:** the rest of the screen dims (Dark Blue `#11265E`, about 50%).
- **Outline:** a Core Blue `#2A5EEC` frame, 4px, 6px radius, with about 12px of space around the field.
- **Label:** a small tag next to the frame with the field's name as Odoo writes it, for example *Website › Banner text*. On the result screen it says *From: Website › Banner text*.
- Only one highlight at a time. It appears with the voice and goes when the shot ends.

### Show the change happening
- Filling a field: empty → typed letter by letter (about 15 characters per second, easy to follow) → the value stays.
- A tick box: before → after.

### Cause → effect
- After the action in Odoo, a short slide (0.5 s) goes to the result screen, shown at full view, then zooms on where the value shows, with the same spotlight and frame.
- If something appears or disappears (a line, a button), show it before and after.

### Captions and voice
- Captions show the spoken words: at the bottom, at most 2 lines of about 44 characters, in a Dark Blue box (92%), Neighbour Sans 38px white, broken at phrase boundaries.
- Short sentences, one idea each. The voice names a thing when its highlight appears.

## 3. Look

- Compassion palette only; Neighbour Sans; the thread on the title card; the white wordmark on Dark Blue.
- Title card: Dark Blue background, white title, Mid Yellow `#FFD257` bar under it.
- Hide local-only markers in the screenshots (neutralized banner and ribbon, test ribbon, broken local logo) with CSS in the browser. That changes nothing on the server.

## 4. Shot list format

One table per chapter, plus a time for each chapter and the total:

| # | Screen | Camera | Pointer / action | Highlight | Voice |
|---|---|---|---|---|---|
| 3.1 | Odoo, the trip, Website tab | Full → zoom on Banner text | Clicks in the field, types the text | Banner text | “Type the Banner text.” |
| 3.2 | Trip page, top | Full → zoom on the banner | — | Text under the dates, *From: Website › Banner text* | “It shows under the dates.” |

## 5. Capturing the screens

Use the `agent-browser` skill with a named session.

- Viewport 1600×1000 (backend) or 1440×900 (website) at device scale 2: `set viewport W H 2`.
- One screenshot per state (empty field, filled field, ticked box, page before and after). Take **full-window** shots; take full-page shots for pages you will scroll.
- After each load, run the clean-up CSS:
  ```js
  (() => { const s = document.createElement('style');
    s.textContent = '#oe_neutralize_banner,#oe_neutralize_ribbon,.test-ribbon{display:none!important} header .navbar-brand img{visibility:hidden}';
    document.head.appendChild(s); })()
  ```
- Note each field's box (in CSS pixels) with `getBoundingClientRect()` and save it next to the shot as JSON. The camera, pointer and highlights use these boxes.
- To show an **empty** field without changing the record, mask the field's value in the video (a white box over it), then type the text over it.
- Tall backend forms: use a tall viewport (for example 1600×3200) rather than scrolling Odoo's inner panels.
- In a repeated `eval`, wrap the code in an IIFE (otherwise you get “Identifier already declared”).
- Close the browser session when you finish.

## 6. Building in Remotion

- Remotion 4, React 18, 1920×1080, 30 fps, Chrome from the system. Make one Composition per chapter plus one `Tutorial` that plays them in a `Series`.
- Keep the script in one data file (`script.ts`), with chapters, shots, boxes, narration and times. Generate the shot list and the reading sheet from it, so the documents never drift from the video.
- Components:
  - `Screen`: a screenshot and a camera (`from` box → `to` box, eased).
  - `Pointer`: a path between points, with a click ripple.
  - `Spotlight`: dim plus frame plus label.
  - `TypeIn`: a mask over the field, then the text typed.
  - `Cut`: the slide to the result screen.
  - `Captions`.
  - `ChapterTag`.
- Timing comes from the voice when there is one: chapter length = clip length + 1 s, and the clip starts at frame 6. Write the clip lengths to a `voice.json` (read with `npx remotion ffprobe`).
- Check frames with `npx remotion still` from a bundle (`npx remotion bundle`) before rendering. Bundle into a separate folder if a render is still running.

## 7. Before you show it

- [ ] Total length about 2 minutes (3 at most); every step stays on screen long enough to read, with no dead time.
- [ ] Each screen starts at full view; every zoom lands on a field the voice names.
- [ ] One highlight at a time; its label uses Odoo's own words.
- [ ] Every field is followed by where it shows.
- [ ] No caption covers a highlight; no text is blurry at 2× zoom.
- [ ] No test markers, real personal data or production URLs in the shots.
- [ ] Palette, fonts and logo per `compassion-design`.
