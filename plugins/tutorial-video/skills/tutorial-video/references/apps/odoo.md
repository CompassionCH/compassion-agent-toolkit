# Odoo

Notes for capturing an Odoo instance. Everything else follows the skill.

## Which Odoo and which data

- Film a local or development instance only, never production. Start, stop or upgrade the Odoo server only when the human says so.
- Ask the human which database the capture may change and which records it touches, and agree on `CAPTURE_RESET` with them: a test database is often shared with other developers. When the video is delivered, tell them which records the capture created or changed.
- A neutralized database may hold unchanged production data: real sponsors, children, donors, partners. Film test or demo records the human names. Hide everything else that shows a real person with `hide`, and check the contact sheet, the render sheet and the labels in `capture/timeline.json` for real names before the human sees anything.

## Login

- Use the test login the human gives through `APP_USER` and `APP_PASSWORD`, set before the agent starts. `odoo.conf`, `.env` files and other credential files stay unread.
- Unless the tutorial teaches signing in, log in inside `prepare`: open `/web/login`, fill in the form and wait for the web client, so the recording starts already signed in.

## Clean screens

- Pass Odoo's test markers to `hide`: `#oe_neutralize_banner` and `#oe_neutralize_ribbon` (neutralized database) and `.test-ribbon` (OCA's `web_environment_ribbon`, when installed). Check on the first still that nothing of them remains.
- Turn debug mode off (no `?debug=` in the URLs): it adds technical menus and field tooltips the viewer does not have.

## Language

- The interface language comes from the test user's own **Language** preference: set it to the captions' language, reload, and check on a still that the labels are translated.
- A website page has its own language, chosen by the URL prefix (for example `/fr/`) or the language selector: check it separately.

## Moving around

- A form scrolls inside its own panel, not the page. `cap.scroll` turns the wheel wherever the pointer is, so `cap.hover` an element inside the form first.
- Captions name a field as Odoo labels it, with its tab when it has one: "In the **Website** tab, type the **Banner text**."
- Typing into a many2one field opens its suggestions: give choosing the suggestion its own `cap.click`, so the viewer sees which record was picked.
