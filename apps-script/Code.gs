/** C.S.Ma registrations. Website requests wait in the "requests" tab until an administrator approves them
 *  from the sheet's "C.S.Ma" menu. Only approved people are written to "participants" (the CSV tab).
 *  Script property needed: ADMIN_EMAIL (one address, or several separated by commas). */
const SHEET_NAME = "participants";
// These titles are the ones the scoreboard's CSV import reads. "height" and "registered" are for you only.
const HEADERS = ["name","surname","gender","birth","group","club","country","belt","weight","licence","phone","notes","height","registered","email","name_ar","surname_ar"];
const REQUESTS = "requests";
const META = ["id","received","status","type","check","lang","decided","mail"];
const COLS = META.concat(HEADERS);
const BELTS = ["White","White with 1 yellow stripe","Yellow","Yellow with 1 green stripe","Green",
  "Green with 1 blue stripe","Blue","Red 1","Red 2","Red 3","Black"];

function doPost(e) {
  const lock = LockService.getScriptLock();
  let out, notice;
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return reply({ok: true});              // hidden field: only robots fill it
    const p = toObject(HEADERS, buildRow(d));
    const type = d.type === "existing" ? "existing" : "new";
    const id = String(d.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 40);
    if (!id) throw new Error("Invalid id");
    lock.waitLock(20000);
    const requests = getSheet(REQUESTS, COLS), all = rows(requests);
    if (all.some(r => r.id === id)) return reply({ok: true});           // the same form sent twice
    const member = rows(getSheet(SHEET_NAME, HEADERS)).filter(r => same(r, p))[0];
    const waiting = all.filter(r => r.status === "pending" && same(r, p));
    // "Already registered" is said only to someone who knows the email on file.
    if (type === "new" && ((member && member.email === p.email) || waiting.some(r => r.email === p.email))) {
      const list = rows(getSheet(SHEET_NAME, HEADERS)), i = list.findIndex(r => same(r, p) && r.email === p.email);
      if (i >= 0) {                                        // done before: leave a note
        list[i].notes = note(list[i].notes, "registered again");
        write(getSheet(SHEET_NAME, HEADERS), i + 2, HEADERS, list[i]);
      } else {
        const k = all.findIndex(r => r.status === "pending" && same(r, p) && r.email === p.email);
        all[k].check = note(all[k].check, "registered again");
        write(requests, k + 2, COLS, all[k]);
      }
      return reply({ok: true, duplicate: true});
    }
    // Returning participants: no approval and no email, when the phone or email matches the one on file.
    const found = rows(getSheet(SHEET_NAME, HEADERS)).filter(r => same(r, p));
    const tail = v => String(v).slice(-8);
    if (type === "existing" && found.length === 1 &&
        ((found[0].phone && tail(found[0].phone) === tail(p.phone)) || (found[0].email && found[0].email === p.email))) {
      update(p);
      write(requests, requests.getLastRow() + 1, COLS, Object.assign({id: id, received: now(), status: "auto",
        type: type, check: "updated automatically", lang: d.lang, decided: now(), mail: "not needed"}, p));
      return reply({ok: true});
    }
    let check = "";
    if (type === "new" && member) check = "POSSIBLE DUPLICATE of a participant";
    else if (waiting.length) check = "another request is pending for this person";
    else if (type === "existing" && !member) check = "NOT FOUND in participants";
    else if (type === "existing") check = "phone and email differ from file: verify identity";
    const meta = {id: id, received: now(), status: "pending", type: type, check: check,
      lang: ["fr","ar","en"].indexOf(d.lang) >= 0 ? d.lang : "fr", decided: "", mail: ""};
    write(requests, requests.getLastRow() + 1, COLS, Object.assign(meta, p));
    SpreadsheetApp.flush();
    notice = meta;
    out = {ok: true};
  } catch (err) {
    console.error(err);
    out = {ok: false, error: "rejected"};
  } finally {
    lock.releaseLock();
  }
  if (notice) notifyAdmin(notice);
  return reply(out);
}

// The email carries no personal data: the administrator reads it in the private sheet.
function notifyAdmin(m) {
  try {
    const to = PropertiesService.getScriptProperties().getProperty("ADMIN_EMAIL");
    if (!to) return console.warn("ADMIN_EMAIL is not set: no notification sent");
    MailApp.sendEmail(to, "C.S.Ma: registration waiting for approval",
      "A " + m.type + " participant request was received on " + m.received + "." +
      (m.check ? "\nWarning: " + m.check : "") +
      "\n\nOpen the sheet, tab \"requests\", then use the C.S.Ma menu:\n" + SpreadsheetApp.getActiveSpreadsheet().getUrl());
  } catch (err) { console.error(err); }                    // the request is saved even if the email fails
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("C.S.Ma")
    .addItem("Approve selected requests", "approveSelected")
    .addItem("Reject selected requests", "rejectSelected")
    .addToUi();
}
function approveSelected() { decide("approved"); }
function rejectSelected() { decide("rejected"); }

// Runs only from the sheet, so only people who can edit the sheet can approve.
function decide(decision) {
  const ui = SpreadsheetApp.getUi(), sheet = SpreadsheetApp.getActiveSheet();
  if (sheet.getName() !== REQUESTS) return ui.alert("Open the \"requests\" tab and select the rows.");
  const range = sheet.getActiveRange(), first = range.getRow(), last = first + range.getNumRows() - 1;
  const lock = LockService.getScriptLock(), report = [];
  lock.waitLock(20000);
  try {
    for (let n = Math.max(first, 2); n <= Math.min(last, sheet.getLastRow()); n++) {
      const r = toObject(COLS, sheet.getRange(n, 1, 1, COLS.length).getDisplayValues()[0]);
      report.push("Row " + n + ": " + apply(r, decision));
      write(sheet, n, COLS, r);
      SpreadsheetApp.flush();
    }
  } finally { lock.releaseLock(); }
  ui.alert(report.join("\n") || "No request selected.");
}

function apply(r, decision) {
  const retry = r.status === "approved" && r.mail === "failed" && decision === "approved";
  if (r.status !== "pending" && !retry) return "already " + r.status;
  if (!retry && decision === "approved") {
    const people = getSheet(SHEET_NAME, HEADERS), list = rows(people);
    const found = list.map((m, i) => same(m, r) ? i : -1).filter(i => i >= 0);
    const p = toObject(HEADERS, HEADERS.map(h => r[h]));
    if (r.type === "new") {
      if (found.length) return "not added, this person exists. Set type to \"existing\" to update, or reject.";
      write(people, people.getLastRow() + 1, HEADERS, p);
    } else {
      if (found.length !== 1) return found.length + " matching participants. Fix the sheet, or set type to \"new\".";
      update(p);
    }
  }
  r.status = decision;
  r.decided = r.decided || now();
  if (decision !== "approved") return "rejected";
  if (r.type === "existing") { r.mail = "not needed"; return "updated, no email"; }
  try { sendConfirmation(r); r.mail = "sent"; return "approved, confirmation email sent"; }
  catch (err) { console.error(err); r.mail = "failed"; return "approved, but the email failed. Approve again to resend."; }
}

function sendConfirmation(r) {
  const who = r.lang === "ar" && r.name_ar ? r.name_ar + " " + r.surname_ar : r.name + " " + r.surname;
  const m = {
    fr: ["C.S.Ma : inscription confirmée", "Bonjour,\n\nL'inscription de " + who + " a été approuvée.\n\nC.S.Ma Taekwondo, Manouba"],
    ar: ["C.S.Ma: تأكيد التسجيل", "مرحبًا،\n\nتمت الموافقة على تسجيل " + who + ".\n\nالحمائم الرياضية بمنوبة"],
    en: ["C.S.Ma: registration confirmed", "Hello,\n\nThe registration of " + who + " has been approved.\n\nC.S.Ma Taekwondo, Manouba"]
  }[r.lang] || null;
  if (!m) throw new Error("Unknown language");
  MailApp.sendEmail(r.email, m[0], m[1], {name: "C.S.Ma Taekwondo"});
}

// Updates the one participant matching p. Names and what you typed by hand are kept.
function update(p) {
  const people = getSheet(SHEET_NAME, HEADERS), list = rows(people), i = list.findIndex(m => same(m, p));
  const old = list[i], next = Object.assign({}, p);
  HEADERS.forEach(h => {
    if (["group", "licence", "registered", "name", "surname", "name_ar", "surname_ar"].indexOf(h) >= 0) next[h] = old[h] || p[h];
    else if (!next[h]) next[h] = old[h];
  });
  if (String(old.birth).length === 10 && String(p.birth).length < 10) next.birth = old.birth;
  const kept = String(old.notes).split("; ").filter(x => x && !(p.height && /^Height /.test(x))).join("; ");
  next.notes = note([kept, p.height ? p.notes : ""].filter(Boolean).join("; "), "updated online");
  write(people, i + 2, HEADERS, next);
}
// One automatic note of each kind, with its latest date.
function note(text, tag) {
  return String(text || "").split("; ").filter(x => x && x.indexOf(tag + " ") !== 0)
    .concat(tag + " " + now().slice(0, 10)).join("; ");
}

// Same person: same names and birth year, and the same full birth date when both have one.
function same(a, b) {
  const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f\u064b-\u065f\u0640]/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627").toLowerCase().replace(/[\s'’-]+/g, "");
  const x = String(a.birth), y = String(b.birth);
  const names = (n, s) => a[n] && b[n] && norm(a[n]) === norm(b[n]) && norm(a[s]) === norm(b[s]);
  return (names("name", "surname") || names("name_ar", "surname_ar")) &&
    x.slice(-4) === y.slice(-4) && (x.length < 10 || y.length < 10 || x === y);
}

const toObject = (keys, values) => keys.reduce((o, k, i) => (o[k] = values[i] || "", o), {});
const now = () => Utilities.formatDate(new Date(), "Africa/Tunis", "yyyy-MM-dd HH:mm");
function rows(sheet) {
  const n = sheet.getLastRow() - 1, keys = sheet.getName() === REQUESTS ? COLS : HEADERS;
  return n < 1 ? [] : sheet.getRange(2, 1, n, keys.length).getDisplayValues().map(v => toObject(keys, v));
}
function write(sheet, n, keys, o) {                        // plain text keeps phone zeros and dates
  sheet.getRange(n, 1, 1, keys.length).setNumberFormat("@").setValues([keys.map(k => o[k])]);
}

function buildRow(d) {
  // no control characters, and nothing that a spreadsheet would run as a formula
  const clean = (v, max) => String(v || "").replace(/[\u0000-\u001f]/g, " ").trim().replace(/^[=+\-@\s]+/, "").slice(0, max);
  const need = (ok, what) => { if (!ok) throw new Error("Invalid " + what); };
  const name = clean(d.name, 40), surname = clean(d.surname, 40);
  const year = Number(d.year), weight = Number(d.weight);
  const phone = String(d.phone || "").replace(/^\+/, "00");
  const height = String(d.height || ""), birth = String(d.birth || "");
  const email = String(d.email || "").trim().toLowerCase();
  const nameAr = clean(d.name_ar, 40), surnameAr = clean(d.surname_ar, 40);
  const latin = /^(?=.*[a-zà-öø-ÿœ])[a-zà-öø-ÿœ '’-]+$/i;
  const arabic = /^(?=.*[\u0621-\u064a])[\u0621-\u065f\u0670-\u06d3 '-]+$/;
  need(latin.test(name) && latin.test(surname), "name");
  need(d.lang !== "ar" || (nameAr && surnameAr), "Arabic name");
  need((!nameAr || arabic.test(nameAr)) && (!surnameAr || arabic.test(surnameAr)), "Arabic name");
  need(email.length <= 100 && /^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,}$/.test(email), "email");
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
    now(), email, nameAr, surnameAr];
}

function getSheet(name, headers) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName(name) || book.insertSheet(name);
  const head = sheet.getRange(1, 1, 1, headers.length);
  if (head.getDisplayValues()[0].join() !== headers.join()) {   // new tab, or an older one without "email"
    head.setValues([headers]).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Run from the editor after pasting this file: creates the tabs and asks for permissions. */
function setup() {
  getSheet(SHEET_NAME, HEADERS);
  getSheet(REQUESTS, COLS);
  MailApp.getRemainingDailyQuota();
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
