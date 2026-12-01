# Odoo

Notes for capturing an Odoo instance. Everything else follows the skill.

## Which Odoo and which data

- Film a local or development instance only, never production. Start, stop or upgrade the Odoo server only when the human says so.
- Ask the human which database the capture may change and which records it touches, and agree on `CAPTURE_RESET` with them: a test database is often shared with other developers. When the video is delivered, tell them which records the capture created or changed.

## Personal data

A neutralized database may hold unchanged production data: real sponsors, children, donors, partners. A database with demo or anonymized data is the safe choice; ask the human for one. On a copy of production:

- Film the test records the human names. Real names show up around them too: many2one suggestions, the chatter and its followers, list, kanban and search-panel views, activities. `hide` what the video does not need.
- A many2one field lists its first matching records as soon as it is clicked, before any letter is typed. Fill one only when the text typed matches test records alone, or film it on a database without real data.
- The stills and the render sheet sample only some frames. Before the human sees the video, watch the whole render, and read `capture/timeline.json` (typed text and labels): a name that showed for half a second is still in the video.

## Login

- Use the test login the human gives through `APP_USER` and `APP_PASSWORD`, set before the agent starts. `odoo.conf`, `.env` files and other credential files stay unread.
- Unless the tutorial teaches signing in, log in inside `prepare`: open `/web/login?db=<the agreed database>` (without `db`, an Odoo serving several databases shows its database selector), fill in the form and wait for the web client, so the recording starts already signed in.

## Clean screens

- Pass Odoo's test markers to `hide`: `#oe_neutralize_banner` and `#oe_neutralize_ribbon` (neutralized database) and `.test-ribbon` (OCA's `web_environment_ribbon`, when installed). Check on the first still that nothing of them remains.
- Turn debug mode off (no `?debug=` in the URLs): it adds technical menus and field tooltips the viewer does not have.

## Language

- The interface language comes from the test user's own **Language** preference: set it to the captions' language, reload, and check on a still that the labels are translated.
- A website page has its own language, chosen by the URL prefix (for example `/fr/`) or the language selector: check it separately.

## Moving around

- Inside the web client, menus and buttons change the view without loading a page: click with `until:` an element of the new view. Keep `navigates: true` for real page loads, such as a website page.
- Captions name a field as Odoo labels it, with its tab when it has one: "In the **Website** tab, type the **Banner text**."
- After typing into a many2one field, give choosing the suggestion its own `cap.click`, so the viewer sees which record was picked.
