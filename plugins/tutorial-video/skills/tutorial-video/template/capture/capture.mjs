// Example capture: replace with the storyboard's steps, in its order.
// Env: APP_URL, APP_USER, APP_PASSWORD; CAPTURE_RESET (a shell command that
// puts the app back in its starting state) runs first, so captures repeat.
import { execSync } from 'node:child_process';
import { startCapture } from './helper.mjs';

const base = process.env.APP_URL ?? 'http://localhost:3000';
const password = process.env.APP_PASSWORD;
if (!password) throw new Error('Set APP_PASSWORD');
if (process.env.CAPTURE_RESET) execSync(process.env.CAPTURE_RESET, { stdio: 'inherit' });

const cap = await startCapture({
  url: `${base}/login`,
  hide: ['.cookie-banner'], // chrome the viewer should not see
});
const { page } = cap;

await cap.step('sign-in', async () => {
  await cap.type('#email', process.env.APP_USER ?? 'demo@example.org');
  await cap.type('#password', password, { secret: true }); // the timeline keeps dots
  await cap.click(page.getByRole('button', { name: 'Sign in' }), { navigates: true });
});

// An orientation step: it rings what its caption names and acts on nothing; the
// pointer rests beside the area's first useful item while the caption is read.
await cap.step('home', async () => {
  await cap.focus('main', { ring: true, rest: { target: page.getByRole('link', { name: 'Notes' }) } });
});

await cap.step('open-notes', async () => {
  await cap.click(page.getByRole('link', { name: 'Notes' }), { navigates: true });
});

await cap.step('new-note', async () => {
  // until: the view is ready; the wait is cut from the video
  await cap.click(page.getByRole('button', { name: 'New note' }), { until: page.getByRole('textbox', { name: 'Note' }) });
});

await cap.step('type-note', async () => {
  await cap.type(page.getByRole('textbox', { name: 'Note' }), 'Call the printer on Monday.');
});

await cap.step('save-note', async () => {
  await cap.press('ControlOrMeta+s'); // lower case, as the key sends it; badges show S
  await cap.focus(page.getByText('Saved'), { ring: true });
  await cap.wait(1);
});

await cap.finish();
