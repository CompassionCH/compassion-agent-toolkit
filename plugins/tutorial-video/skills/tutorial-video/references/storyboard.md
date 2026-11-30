# Storyboard

`storyboard.json` is the plan the human approves, and the single source of every word the video shows: captions, chapter titles, intro and outro. The capture follows its steps in order and copies each caption into the timeline as a record; the composition and the `.srt` read the text from the storyboard, so a caption edit or a translation needs no new capture.

## Fields

```json
{
  "slug": "edit-home-title",
  "title": "Change the home page title",
  "lang": "en",
  "keyboard": "mac",
  "intro": { "title": "Change the home page title", "subtitle": "Example website · WordPress" },
  "outro": { "title": "That's it", "subtitle": "Log in, open the page, change the text, choose Save." },
  "chapters": [
    {
      "id": "log-in",
      "title": "Log in",
      "steps": [
        { "id": "log-in", "caption": "Enter your username and password, then choose **Log In**.", "target_s": 7 },
        { "id": "dashboard", "caption": "This is the **Dashboard**.", "camera": "wide", "target_s": 2.5 },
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
| `intro`, `outro` | Card texts. |
| `chapters[].id`, `steps[].id` | Stable ids: `cap.step(id)` and translations refer to them. |
| `steps[].caption` | One idea. `**Label**` marks a UI label, shown in the emphasis colour and as `<b>` in the `.srt`. An empty caption is allowed for a short moving step. |
| `steps[].target_s` | Planned seconds for the human to review. The video gives each step the longer of what the capture took and what its caption needs; `npm run check` warns when the caption needs more than planned. |
| `steps[].camera` | `target` (default when the step acts on or focuses an element) or `wide` (the whole screen). |
| `steps[].zoom` | Preferred zoom for this step, 1 to 2; the camera still zooms out to fit the target. The default is `brand.json` `camera.zoom`. |

## Writing captions

- Give one idea per caption, in the imperative for an action ("Choose **Save**.") and as a plain statement for a result ("The home page shows the new title.").
- Write a UI label exactly as it appears on screen, in bold, even inside a sentence in another language.
- Keep a caption under about twelve words. A caption is on screen for 1 s plus 1 s per three words, so every word slows the video.
- Name the place before the control when the screen is busy: "In the left menu, choose **Pages**."
- Use one verb per kind of action: *choose* a button, link or menu item; *click* a place in the content; *type* text; *press* keys.
- When two things on screen could match a word, name the one meant: "the main heading", not "the title", on a page that also shows its own title.
- Start where the viewer starts: the first caption names the address of the first screen.
- After an action that saves or sends, give the app's confirmation its own step, framed and ringed (`cap.focus(…, { ring: true })`): it is how the viewer knows it worked.
- A chapter covers one task, for 60 to 90 seconds. Split a longer task; merge chapters that are too short.

## Showing cause and effect

- **A new screen whole, then close in.** When the viewer arrives on a screen they have not seen, give it a `wide` step whose caption names it ("This is the trip's **Website** tab."), then the steps that act on it.
- **A value, then where it shows.** When a step sets a value that shows somewhere else (a web page, a report, a list), follow it with a step that goes there (`cap.goto`, or the menu the viewer would use) and one that rings the value (`cap.focus(…, { ring: true })`), captioned with where it comes from: "The **Banner text** shows under the dates."
- **Before and after.** When an action makes something appear or disappear (a line, a button, a section), let the viewer see that place before and after. A step has one framing, and `cap.focus` sets it for the whole step, so either give the "before" a short step of its own (`cap.focus(place)`, captioned with what is there now), or focus the action's step on a container that holds both the control and the place that changes.

## Translations

`translations.<lang>` maps keys to text; a missing key falls back to the storyboard's own text.

| Key | Replaces |
| --- | --- |
| `<step id>` | that step's caption |
| `chapter:<chapter id>` | that chapter's title |
| `intro.title`, `intro.subtitle`, `outro.title`, `outro.subtitle` | the card texts |

Render a language with `npm run render -- --lang=<lang>`; the stills and the checks take the same flag. Durations follow each language's reading times. `npm run check` warns about steps a translation lacks.
