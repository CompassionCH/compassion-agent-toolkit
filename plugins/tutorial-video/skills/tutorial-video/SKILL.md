---
name: tutorial-video
description: Use when making a screen tutorial video of a web app (a walkthrough captured from the real app, with captions instead of a voice), or when re-capturing, re-captioning or translating one, or making its phone (portrait) version.
---

# Tutorial video

Makes a silent screen tutorial of a web app: captions instead of a voice, soft UI sounds, and motion design (a camera that springs to each step, a drawn cursor, a spotlight on the element in use, chapter cards). The default pace suits beginners and non-technical viewers: each caption is read before its action starts. The output is an MP4 (1080p at 60 fps, H.264 and AAC), its `.srt` and a chapter list. Playwright drives the real app and writes a **timeline**; Remotion composes the video from that timeline, the **storyboard** and the **brand**. Because the composition reads only those three files, a re-capture after a UI change re-renders the whole video unchanged.

**Licence.** Remotion is free for non-profit organizations whatever their headcount, for individuals and for teams of up to three. For anyone else, check the licence before rendering: Remotion's `remotion-license` skill, or <https://www.remotion.dev/docs/license/faq>.

The project template sits in `${CLAUDE_SKILL_DIR}/template/`. Work in a copy: the skill folder can be read-only.

## Check the tools

| Need | Check | When missing |
| --- | --- | --- |
| Node.js 20 or later, npm | `node --version` | Ask the user to install Node.js. |
| ffmpeg and ffprobe with libx264 | `ffmpeg -hide_banner -encoders \| grep libx264` | Ask the user to install ffmpeg. |
| ImageMagick 7 | `magick -version` | Ask the user to install ImageMagick. |
| The app | its URL answers, and a test account exists in the video's language | Ask the user how to start the app and which account to use. |

## Set up the project

1. Copy the template into the video's project folder, a folder of its own outside the repository of the app being filmed (its timeline and stills keep what the screen showed): `mkdir -p <project> && cp -R "${CLAUDE_SKILL_DIR}/template/." <project>/ && chmod -R u+w <project>` (the copy keeps the skill folder's permissions). Then, in the project, run `npm install`, `npx playwright install chromium` (on Linux, `npx playwright install --with-deps chromium`, which adds the system libraries) and `npm run setup` (the free Inter font and the synthesized UI sounds).
2. Install Remotion's agent skills **in this project**, never machine-wide: `npx remotion skills add`. They are the reference for Remotion's API: read them (start with `remotion-best-practices`) before changing a component.
3. Fill in `brand.json`: colours, fonts, logo in `public/brand/`, the app's name. The fields are in [composition](references/composition.md#brand). The brand belongs to whoever the video is for: ask the human when the request does not say.
   - **Their design system first.** Before choosing any colour, look for a design-system skill that applies: the app's repository (its `AGENTS.md`, `CLAUDE.md` or remote) may name it; at Compassion it is `compassion-design`. Load it, follow its rules for video, fonts and logos, and map its colour roles, font files and logo onto the `brand.json` fields. Such a skill may first check that the work is its organization's; the video folder is new and has no remote, so pass on what the human said.
   - When the video is for an organization whose design-system skill is not available here, ask the human for access to it, or for the approved colours, font and logo, before choosing any.
   - With no design system, ask the human for the brand, or keep the template's defaults.
   - **A brand font's licence must cover video.** When it does, list the font files by `path` from a stable folder outside any repository: never copy them into the project, and never commit them. A design system's own folder can change with each update (a plugin cache has its version in the path), so install the files once with its font installer when it has one, into a folder such as `~/Library/Fonts/<brand>` or `~/.local/share/fonts/<brand>`, never into the video's project, and list them from there. Then run `npm run setup` again: it links their folder into `public/fonts/external/`, which git ignores. When the licence does not cover video, or nobody knows, keep the template's free font (Inter, SIL OFL) and ask the human.

Done when `npm run check` reports no `brand`, `contrast` or `audio` error, and the brand comes from the design system when one applies.

## 1. Storyboard, approved before any capture

Write `storyboard.json`: the pace, chapters, steps, one caption per step, target seconds, and camera hints, following the [framing rules](references/storyboard.md#framing): a ring on the whole screen by default, a zoom only for an element too small to see, and text bit by bit where it helps. When the app is Odoo, read [Odoo](references/apps/odoo.md) first: it says how to name its labels and where a field's value shows. Its format and the caption rules are in [storyboard](references/storyboard.md). Set the pace from who watches: `relaxed` (the default) for beginners and non-technical viewers, `brisk` only when the human says the viewers already know the app. Run `npm run storyboard`, show the human `out/storyboard.md`, and revise until they approve it.

Done when the human has approved the storyboard. Capture nothing before then.

## 2. Capture

1. Prepare the app so every capture starts from the same state: the account's interface language matches the captions, first-run dialogs are dismissed, and a reset command (`CAPTURE_RESET`) restores the data the video changes. When the app is Odoo, read [Odoo](references/apps/odoo.md) first.
2. Write `capture/capture.mjs`: one `cap.step(id, …)` per storyboard step, in storyboard order, acting through the helper (`click`, `type`, `press`, `hover`, `focus`, `park`, `scroll`, `wait`, `goto`). An orientation step only rings what its caption names (`cap.focus(…, { ring: true })`). The API, its pacing and the timeline format are in [capture](references/capture.md).
3. Run `npm run capture`.

Done when the capture reports every storyboard step captured and `npm run check` shows no `capture` or `picture` error.

## 3. Composition

The composition needs no code for a new video: it reads the storyboard, the timeline and `brand.json`. Steer each step's framing with `zoom` in the storyboard (the whole screen by default); motion, layout and timing live in `brand.json`. Change a component only for a need the configuration cannot express, after reading Remotion's skills and [composition](references/composition.md).

Done when `npm run check` shows no `picture`, `captions` or `rhythm` error.

## 4. Quality loop

1. Run `npm run check` and fix every `ERROR`. A `WARN` needs a reason to stay.
2. Run `npm run stills` and view `out/contact-sheet.jpg` as an image: one still per step at its key frame, and one per card. Judge each still against these questions, and open the full-size file in `out/stills/` when one is unclear:
   - Is the target whole, sharp and clear of the caption panel?
   - Does each element get one emphasis, a ring on the whole screen or a zoom then a ring, never both in turn? No zoom kept across a navigation or a jump to another area, no pan while zoomed in, no scroll during a zoom, and nothing flashing by after the title card (see [Framing](references/storyboard.md#framing)).
   - On a phone version: does the app's bottom bar stay in view, does each tap show its fingertip, and do the captions say *tap*?
   - Does the title card stay long enough to read the title twice? It holds its reading time plus 1.5 s, at least 4.5 s; a brand with a lower `timing.intro` cuts it short.
   - Is the spotlight on the element in use, and the cursor where the action is?
   - Is the cursor on, or right beside, every ringed element, resting on empty space rather than on the words the caption names (a click lands on its button, so the pause before it holds there)? The eye follows the cursor. `npm run check` warns (`[cursor]`) when it never comes near a ring.
   - Does the caption say one thing, with its UI label written as on screen, without narrating what the viewer sees happen?
   - Is anything on screen that the viewer should not see, such as notices or personal data? Hide it with the capture's `hide` option.
   - Can each card be read at a glance?
3. Fix the storyboard, the capture or `brand.json`, re-run what changed, and repeat from 1.
4. Run a **cold read** before the human sees anything. Start a fresh reader with none of your context: a subagent, or a separate run of an agent CLI. Brief it only with the target viewer's background, language and goal, and give it the stills in order, without the storyboard or the code. Ask it, in character: what is this video for, what would you do now, how would you know you are done, and every hesitation in order, quoting the caption or naming the element. Fix every hesitation the video can fix, then repeat with a new reader.

Done when one contact sheet passes every question for every still, with no fix pending, and a fresh reader has no hesitation the video could fix. When you cannot view images, send the contact sheet to the human and wait for their verdict. Report the remaining hesitations, and how many cold-read rounds ran.

## 5. Render

Run `npm run render`. It runs the checks again, renders `out/<slug>.mp4` with `out/<slug>.srt` and `out/<slug>.chapters.txt`, then probes the file: codec, size, frame rate, duration against the plan, audio codec and level. It writes `out/probe.json` and samples frames into `out/render-sheet.jpg`. View the sheet.

Done when the probe reports no error and the render sheet shows nothing the stills did not. Report the video's path and length, the probe summary, the contact sheet and any warning left.

## Quality rules

`npm run check` and the probe enforce these. The numbers live in `RULES` and `PACES` in `src/plan.js`.

- **Picture:** 1080p at 60 fps from a capture at device scale factor 2, so text stays sharp at zoom 2. Zoom stays between 1 and 2 and never crops the target. The caption stays at the bottom: a target at the bottom of the screen is framed above it. A phone version is 1080×1920 from a capture at device scale factor 3: the screen fills the stage and the caption stays at the bottom over it, as in landscape.
- **Captions:** at least 32 px at 1080p, inside a 5 % safe margin, AA contrast (4.5:1). Each stays on screen for its reading time: at the relaxed pace 1.5 s plus 1 s per 2.2 words (about 130 words a minute), at the brisk pace 1 s plus 1 s per three words. One idea per caption; a UI label as it appears on screen, in bold.
- **Rhythm:** at the relaxed pace, a caption that announces an action is read on a still frame for half its reading time (2.5 s at most) before the action lands, once the cursor has reached the element. After a click, 1.2 s (relaxed) or 0.6 s (brisk) passes before the camera moves. No still stretch lasts over 2 s without a caption.
- **Pace:** chapters of 60 to 120 seconds at the relaxed pace, 60 to 90 at the brisk pace.
- **Sound:** UI sounds only (a click per click, a tick per key), mixed low: peaks at or below −6 dBFS. No voice, no music.

## Change an existing video

- **The app's interface changed:** fix the selectors in `capture/capture.mjs` if needed, run `npm run capture`, then the quality loop and the render.
- **Captions changed:** edit `storyboard.json`; no capture is needed. Step durations follow the new reading times.
- **Too fast or too slow:** change the storyboard's `pace`, then capture again: the pace sets the cursor, typing and pauses of the capture as well as the composition's timing.
- **A phone version:** copy the project, capture again with `phone: true` (see [capture](references/capture.md#a-phone-version)): the video comes out in portrait. Say *tap* instead of *click* in the captions, drop `hover`, keep zoom rare.
- **Another language:** add `translations.<lang>` to the storyboard (see [storyboard](references/storyboard.md#translations)), then `npm run stills -- --lang=<lang>` and `npm run render -- --lang=<lang>`. Captions name labels as they appear on screen, so when the interface language changes too, capture again with an account in that language.
