# C.S.Ma Taekwondo website

Website (GitHub Pages) + registration form -> Google Sheet -> CSV -> scoreboard.

## 1. Google Sheet
1. Create a new Google Sheet. Open **Extensions > Apps Script**.
2. Replace the content with `apps-script/Code.gs` and save.
3. Choose the function `setup`, press **Run**, and accept the permissions. A `participants` tab appears.
4. **Deploy > New deployment > Web app**. Execute as **Me**, Who has access **Anyone**. Deploy.
5. Copy the URL ending in `/exec` and paste it in `config.js`:
   `const SCRIPT_URL = "https://script.google.com/macros/s/..../exec";`

"Anyone" lets visitors send the form. They cannot read the sheet. Do not share the sheet publicly.
If you change `Code.gs` later: Deploy > Manage deployments > edit > New version.

## 2. GitHub
1. Create a repository (for example `csma`).
2. Upload everything inside this folder (Add file > Upload files).
3. **Settings > Pages > Deploy from a branch > main / (root)**.
4. The site appears at `https://YOUR-NAME.github.io/csma/`.

Send one test registration, check the row in the sheet, then delete it.

## 3. From the sheet to the scoreboard
1. In the sheet, fill the `group` column by hand (and `licence` if you use it).
2. Open the `participants` tab: **File > Download > Comma-separated values (.csv)**.
3. Scoreboard: **People > Import CSV**. People already known are not added twice.

`height` is also copied into `notes`, because the scoreboard has no height field.
A phone typed as `+216...` is stored as `00216...`.

## Editing the site
- Texts (French, Arabic, English): `i18n.js`
- Photos: `images/` (keep the same file names, or change them in `index.html`)

## Before going online
The photos show children. Publish only those whose parents agreed, and remove the others.
The form collects personal data of minors: keep the sheet private, delete what you no longer need,
and check your obligations with the INPDP (Tunisia's data protection authority).
