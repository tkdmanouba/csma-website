# Changes

## Previous version
Static trilingual site (FR/AR/EN, RTL, language pop-up) on GitHub Pages: hero, club story, gallery, registration
form. Apps Script wrote each submission straight into the `participants` tab (CSV for the scoreboard), with
validation, formula protection, a robot trap and protection against re-sending the same form.
It had no email, no approval, and no duplicate check between two separate submissions.

| Component | Previous implementation | Latest requested change | Action |
|---|---|---|---|
| Registration | One form, saved directly | New / already registered choice | Updated |
| Email | None | Collect, confirm after approval | Added |
| Duplicates | Only the same submission re-sent | Prevent duplicate people | Added |
| Admin | Edits the sheet by hand | Notification, pending, approval | Added (sheet menu) |
| Google Sheets | `participants` tab, CSV | Structured dataset | `requests` tab + `email` column |
| Homepage | `coach.jpg` (2012 story block) | Two-athletes photo | Replaced; hero unchanged |
| Gallery | 6 photos | Add the other new photos | 2 added |
| Documentation | README | Install, deploy, git | Rewritten; privacy note kept |

Modified: `index.html`, `style.css`, `app.js`, `i18n.js`, `apps-script/Code.gs`, `README.md`
New: `config.example.js`, `CHANGES.md`, `images/kicking-drill.jpg`, `images/flying-kick.jpg`, `images/team-hall.jpg`
Unchanged: `config.js`, `.gitignore`, other images (`coach.jpg` is kept but no longer used)

Needed from you: administrator email, the Web app URL (empty in the supplied `config.js`), the GitHub repository URL.
