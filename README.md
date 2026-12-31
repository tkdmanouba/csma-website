# C.S.Ma Taekwondo website

Website (GitHub Pages) + registration form -> Google Sheet -> administrator approval -> CSV -> scoreboard.

## How registration works
- `register.html` (new): stored as `pending`; the administrator approves from the **C.S.Ma** menu; a confirmation email is sent.
- `returning.html` (already registered): written straight to `participants`, with no approval or email.
  The row is updated when name, birth year and phone or email match; otherwise a new row is added with a note.
- Help pictures: `images/help/`. Retake them if the form changes.
- Repeats are noted automatically in `notes`.

Duplicates: same first name, surname and birth year (and birth date, if both have one). Accents, spaces and
hyphens are ignored. A name written once in Arabic and once in Latin letters is **not** detected.
Check the `check` column before approving. The email address is not verified before approval.

## Test on your computer
```bash
cd csma-website
python3 -m http.server 8000      # Windows: py -m http.server 8000
```
Open http://localhost:8000. With `SCRIPT_URL` empty, sending shows "not open yet".
For a full test, use a copy of the sheet with its own deployment.

## Install or upgrade Google Sheets and Apps Script
Upgrading? Download a copy of your sheet first, and do steps 2 to 5 **before** pushing the new website.
1. New install only: create a Google Sheet.
2. **Extensions > Apps Script**, replace the code with `apps-script/Code.gs`, save.
3. **Project Settings > Script properties > Add**: `ADMIN_EMAIL` = the administrator's address.
4. In the editor, choose `setup`, press **Run**, accept the permissions. Reload the sheet: the **C.S.Ma** menu appears.
5. New install: **Deploy > New deployment > Web app**, Execute as **Me**, access **Anyone**.
   Upgrade: **Deploy > Manage deployments > edit > New version** (the URL stays the same).
6. Put the `/exec` URL in `config.js` (see `config.example.js`).

Keep the sheet private. Anyone who can edit it can approve registrations.
The menu works in a computer browser, not in the Sheets phone app. Emails are sent from the Google account
that deployed (web app) or approved, and Google limits how many can be sent per day.

## CSV for the scoreboard
Fill `group` (and `licence`) by hand, open `participants`, **File > Download > .csv**,
then in the scoreboard **People > Import CSV**. Only approved people are in this tab. `email` is the last column.
Rows that existed before this upgrade stay there as approved.

## Update the GitHub repository
```bash
git clone https://github.com/YOUR-NAME/YOUR-REPO.git
cd YOUR-REPO
# copy the contents of the new csma-website folder here.
# IMPORTANT: if your online config.js already has a URL, keep yours.
git status
git diff config.js
git add index.html style.css app.js i18n.js config.example.js apps-script README.md CHANGES.md images
git commit -m "Add approval workflow, participant email and new photos"
git push
```
GitHub Pages: **Settings > Pages > Deploy from a branch > main / (root)**. Then send one test registration,
approve it, check the email, and delete the test rows.

## Editing the site
- Texts (French, Arabic, English): `i18n.js` (emails: `sendConfirmation` in `Code.gs`)
- Photos: `images/`

## Before going online
The photos show children. Publish only those whose parents agreed, and remove the others.
The form collects personal data of minors: keep the sheet private, delete what you no longer need,
and check your obligations with the INPDP (Tunisia's data protection authority).
