# Voice-over

A tutorial is silent by default: captions and soft UI sounds. A voice-over is added only when a person records it for this video, in their own voice: never a synthesized voice. The captions stay on screen with the voice, for viewers without sound and for those who read better than they listen.

## Record

1. Approve the storyboard and its captions first: each recorded line is a caption, word for word, and a caption edit means recording that line again.
2. Run `npm run voice -- --lang=<lang>`. It writes `out/voice-script.<lang>.md`: one line per caption, with the file to record it into, `voice/<lang>/<id>.wav` (`.m4a`, `.mp3`, `.flac` and `.ogg` work too). The id is the caption's first step. Consecutive steps with the same caption are one line. A growing caption (`continues`) is a line of its own words only, marked `…`.
3. Give the script to the person who records. One file per line, in a quiet room, the microphone at the same distance each time. Silence before and after does not matter: it is trimmed.
4. Run `npm run voice -- --lang=<lang>` again. Each recording is trimmed and levelled for speech (−16 LUFS, peaks under −2 dB) into `public/voice/<lang>/`, and its length goes into `voice.json`. The script then shows each line's length.

Re-run it after re-recording a line: a newer file replaces the prepared one. Remove a line's file and run it again to drop that line.

## In the video

- Each line plays from its caption's first frame. The caption, and so its steps, stay on screen until the line ends, plus 0.4 s, or for the caption's reading time if that is longer. A slow reading only makes the video longer: nothing is cut.
- The UI sounds play under the voice at `brand.json` `sound.duck` of their volume (default 0.4). `sound.voice` sets the voice's volume (default 1).
- `npm run check` warns about lines not recorded in that language (a video that speaks some captions and not others sounds broken) and about recordings whose caption has gone. It reports an error when a recording in `voice.json` lacks its prepared file. With a voice, the probe allows peaks up to −1 dB.
- Each language is recorded on its own: `npm run voice -- --lang=fr`, then `npm run render -- --lang=fr`. A language without recordings renders silent, as before.
