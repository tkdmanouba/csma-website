/** C.S.Ma registrations: receives the website form and writes one row per participant.
 *  Extensions > Apps Script in your Google Sheet, paste this file, then deploy as a Web app. */
const SHEET_NAME = "participants";
// These titles are the ones the scoreboard's CSV import reads. "height" and "registered" are for you only.
const HEADERS = ["name","surname","gender","birth","group","club","country","belt","weight","licence","phone","notes","height","registered"];
const BELTS = ["White","White with 1 yellow stripe","Yellow","Yellow with 1 green stripe","Green",
  "Green with 1 blue stripe","Blue","Red 1","Red 2","Red 3","Black"];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return reply({ok: true});              // hidden field: only robots fill it
    const row = buildRow(d);
    lock.waitLock(20000);
    const cache = CacheService.getScriptCache(), key = "id-" + String(d.id).slice(0, 40);
    if (cache.get(key)) return reply({ok: true});         // the same form sent twice
    const sheet = getSheet();
    const range = sheet.getRange(sheet.getLastRow() + 1, 1, 1, HEADERS.length);
    range.setNumberFormat("@").setValues([row]);          // plain text keeps phone zeros and dates
    SpreadsheetApp.flush();
    cache.put(key, "1", 21600);
    return reply({ok: true});
  } catch (err) {
    console.error(err);
    return reply({ok: false, error: String(err.message || err)});
  } finally {
    lock.releaseLock();
  }
}

function buildRow(d) {
  // no control characters, and nothing that a spreadsheet would run as a formula
  const clean = (v, max) => String(v || "").replace(/[\u0000-\u001f]/g, " ").trim().replace(/^[=+\-@\s]+/, "").slice(0, max);
  const need = (ok, what) => { if (!ok) throw new Error("Invalid " + what); };
  const name = clean(d.name, 40), surname = clean(d.surname, 40);
  const year = Number(d.year), weight = Number(d.weight);
  const phone = String(d.phone || "").replace(/^\+/, "00");
  const height = String(d.height || ""), birth = String(d.birth || "");
  need(name && surname, "name");
  need(d.gender === "M" || d.gender === "F", "gender");
  need(Number.isInteger(year) && year >= 1940 && year <= new Date().getFullYear(), "year");
  need(weight >= 10 && weight <= 200, "weight");
  need(/^\d{8,17}$/.test(phone), "phone");
  need(BELTS.indexOf(d.belt) >= 0, "belt");
  need(d.consent === "on", "consent");
  need(!height || (/^\d{2,3}$/.test(height) && height >= 50 && height <= 230), "height");
  need(!birth || (/^\d{4}-\d{2}-\d{2}$/.test(birth) && birth.slice(0, 4) === String(year)), "birth date");
  return [name, surname, d.gender,
    birth ? birth.split("-").reverse().join("/") : String(year),
    "",                                                   // group: you fill it by hand
    clean(d.club, 40) || "C.S.Ma", clean(d.country, 40), d.belt, String(weight), "", phone,
    height ? "Height " + height + " cm" : "",             // the scoreboard has no height field, notes keeps it
    height,
    Utilities.formatDate(new Date(), "Africa/Tunis", "yyyy-MM-dd HH:mm")];
}

function getSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = book.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Run once from the editor: creates the sheet and asks for permission. */
function setup() { getSheet(); }

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
