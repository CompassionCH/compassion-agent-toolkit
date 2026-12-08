# Odoo

Notes for filming Odoo, the web client and the website it serves. Read this file only when the app is Odoo; everything else follows the skill. The URLs, routes and selectors here are Odoo 17 and 18's; on an older Odoo, check each one on the instance first.

## Which Odoo and which data

- Film a local or development instance only, never production. Start, stop or upgrade the Odoo server only when the human says so; on a shared machine, ask whoever runs it.
- Ask the human which database the capture may change and which records it touches, and agree on `CAPTURE_RESET` with them: a test database is often shared with other developers. When the video is delivered, tell them which records the capture created or changed, so the owner of the test data can remove it.
- **Block saves while filming** when the video shows no saved result, as a second safety: in `prepare`, `page.context().route('**/web/dataset/call_kw/**', …)` aborts a request whose body calls `web_save`, `write`, `create` or `unlink`. Check after the capture that the records' `write_date` did not change. A video that saves and then shows the result (a field, then where it shows, below) needs the save, and **Go to Website** saves the record before it opens the page, so with saves blocked it shows an error and opens nothing: set the value in the test data before capturing and film only the place it shows, or let the capture save on records the human agreed it may change, and run the `CAPTURE_RESET` command once more after the final capture, since the capture runs it only before filming.
- **Odoo saves a form on its own.** Typing into a field and then leaving the form (a smart button, a breadcrumb, another menu, a page load) writes the value to the database. When the video only shows typing, either restore the value with `CAPTURE_RESET`, or end the step with **Discard changes** before leaving the record. With saves blocked, that save fails and Odoo shows an error on screen: discard the changes then too.

## Personal and test data

A neutralized database may hold unchanged production data: real sponsors, children, donors, partners. A database with demo or anonymized data is the safe choice; ask the human for one. On a copy of production:

- Film the test records the human names. Real names show up around them too: many2one suggestions, the chatter and its followers, the **Responsible** and other user fields, list, kanban and search-panel views, activities. `hide` what the video does not need.
- A many2one field lists its first matching records as soon as it is clicked, before any letter is typed. Fill one only when the text typed matches test records alone, or film it on a database without real data.
- Test data must not look like test data. Record names such as "Travel costs (T1234 test later price)", "Test motto", ticket numbers, testers' names or `example.com` addresses tell the viewer this is not the real thing. Ask the owner of the test data for neutral, realistic names, or `hide` the cell, before capturing.
- The stills and the render sheet sample only some frames. Before the human sees the video, watch the whole render, and read `capture/timeline.json` (typed text and labels): a name that showed for half a second is still in the video.

## Login

- Use the test login the human gives through `APP_USER` and `APP_PASSWORD`, set before the agent starts. `odoo.conf`, `.env` files and other credential files stay unread.
- Unless the tutorial teaches signing in, log in inside `prepare`: open `/web/login?db=<the agreed database>` (without `db`, an Odoo serving several databases shows its database selector), fill in the form and wait for the web client, so the recording starts already signed in.

## Clean screens

- Pass Odoo's test markers to `hide`: `#oe_neutralize_banner` and `#oe_neutralize_ribbon` (neutralized database) and `.test-ribbon` (OCA's `web_environment_ribbon`, when installed). Check on the first still that nothing of them remains.
- Turn debug mode off (no `?debug=` in the URLs): it adds technical menus and field tooltips the viewer does not have.
- A website form seen while signed in comes prefilled with the test login's name and email: film it signed out, or empty its fields in the browser after each page load (nothing is sent).
- A website page seen while signed in shows the user's name in the header and the website editor's controls. Film the page signed out, or `hide` the user menu, so the test login's name stays off screen. The capture records only its own page, so sign out there, not in a second browser context: `cap.goto('/web/session/logout?redirect=<page path>')` before the website steps, after the backend ones.
- Open records through the menus the viewer uses (for example *Events › Events*, then the record), or through a URL with the action and the menu (`/odoo/action-<id>/<record id>?menu_id=<id>`). A bare model URL (`/odoo/<model>/<id>`) opens the record without its app's menu bar, so the screen does not look like the viewer's.

## Language

- The interface language comes from the test user's own **Language** preference: set it to the captions' language, reload, and check on a still that the labels are translated.
- A website page has its own language, chosen by the URL prefix (for example `/fr/`) or the language selector: check it separately.

## The app's own words

- Captions name every menu, button, tab, field and option exactly as Odoo writes it, in the interface's language and with the same capital letters: **Registration process**, not "the registration button"; **Limit Registrations**, not "limit registrations". Name the field's tab too when it has one: "In the **Website** tab, type the **Banner text**."
- A section heading shown in capitals by the style sheet (a separator such as BANNER TEXT) is written as the field's label, **Banner text**, not in capitals.
- Name a field by its label, never by its technical name, and a button by its text, not by its icon.
- A label that differs between the backend and the website keeps each one's wording: the backend field **Default raise objective by participant** shows on the page as **Fundraising goal**. Say both when the step goes from one to the other.

## Field, then where it shows

Most Odoo settings matter for where they show, not for the form. After a step that fills a field, follow it with the place where the value appears, as the skill's storyboard describes (a value, then where it shows):

- **Website page:** the record's **Go to Website** smart button, or `cap.goto` to the page's URL. Ring the value on the page and caption where it comes from: "The **Banner text** shows under the dates."
- **Report:** open its HTML preview (`/report/html/<report>/<id>`), which the screencast can film; a PDF in a new tab is out of the recording.
- **List, kanban or another form:** the menu the viewer would use, with the column or card ringed.
- **Nothing when empty:** when a value only shows when it is set, film a record without it too, so the viewer sees the line or button missing.

On a server with several websites, a website page opens only on its own website's address: Odoo picks the website from the domain, and an unknown host such as `localhost` falls back to another website. Use the address the human gives for each website, or switch the website in the backend first.

## Moving around

- Inside the web client, menus, tabs and buttons change the view without loading a page: click with `until:` an element of the new view. Keep `navigates: true` for real page loads, such as a website page.
- A form scrolls inside its own panel, not the page: `cap.scroll(target)` turns the mouse wheel, and **the wheel acts on what is under the pointer:** over a number field (one with − and + buttons), it changes the value, the form becomes edited (a cloud icon by the record's name), and Odoo saves it when the capture leaves the record. Scroll by script instead (next point), and check on a still that no save icon shows.
- **Scroll first, then zoom** ([Framing](../storyboard.md#framing)). A `focus` or `click` on a field below the fold makes the page jump while the camera zooms in, which reads as a jolt. Give the scroll its own short step with a `wide` camera and no caption, scrolling the form by script, never the wheel: `await page.locator(…).evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))`, then `await cap.wait(1)`, as the smooth scroll runs on after the call returns. Then zoom in on the field in the next step.
- To ring a field with its value, target its value cell (`.o_cell` that holds `div[name=<field>]`): the row wrapper `.o_wrap_field` has no box of its own (`display: contents`), so Playwright reports it as not visible.
- When a record holds data the viewer must not see (the top of a registration holds contact details and a payment link), `hide` those fields or use a record without such data. Scrolling past them is framing, not protection: a record opened from a list changes the view without a page load, and the video keeps a moment after each click. Check the frames around the record's opening on the stills (`npm run stills -- --clicks`) and in the full render.
- A tab of a form notebook is a click like any other: `cap.click(page.getByRole('tab', { name: 'Website' }), { until: … })`.
- After typing into a many2one field, give choosing the suggestion its own `cap.click`, so the viewer sees which record was picked.
- Type short values. An HTML field (a page text) takes a sentence or two for the video; fill the rest of a long text in the test data before capturing.
