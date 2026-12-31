const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const form = $("#form"), pop = $("#langPop"), field = n => form.elements[n];
// The English belt name is what goes into the sheet, so the scoreboard always reads the same words.
const BELTS = TEXT.en.belts;
const COLORS = [["#fff"],["#fff","#f4c81f"],["#f4c81f"],["#f4c81f","#1d9a52"],["#1d9a52"],["#1d9a52","#1766c9"],["#1766c9"],
  ["#d5202f"],["#d5202f"],["#d5202f"],["#111"]];
let lang = "fr", statusKey = "";

const store = {
  get() { try { return localStorage.getItem("csma-lang"); } catch (e) { return null; } },
  set(v) { try { localStorage.setItem("csma-lang", v); } catch (e) {} }
};

if (form) {
const year = new Date().getFullYear();
for (let y = year - 3; y >= 1940; y--) field("year").add(new Option(y, y));
BELTS.forEach(b => field("belt").add(new Option(b, b)));
field("birth").max = new Date().toISOString().slice(0, 10);
}

function setLang(l) {
  lang = TEXT[l] ? l : "fr";
  const t = TEXT[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  $$("[data-t]").forEach(n => n.textContent = t[n.dataset.t] ?? TEXT.fr[n.dataset.t] ?? n.textContent);
  $$("[data-alt]").forEach(n => n.alt = t[n.dataset.alt] ?? TEXT.fr[n.dataset.alt] ?? "C.S.Ma");
  if (form) t.belts.forEach((label, i) => field("belt").options[i + 1].textContent = label);
  // Arabic visitors give their names in both scripts
  if (form) ["name_ar", "surname_ar"].forEach(n => { field(n).disabled = field(n).parentElement.hidden = lang !== "ar"; });
  const help = $("#helpImg");
  if (help) help.src = `images/help/${field("type").value}-${lang}.jpg?v=7`;
  $$(".langs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  if (form) $("#status").textContent = statusKey ? t[statusKey] : "";
}

function status(key, kind) {
  statusKey = key;
  $("#status").className = kind || "";
  $("#status").textContent = key ? TEXT[lang][key] : "";
}

$$("[data-lang]").forEach(b => b.addEventListener("click", () => {
  setLang(b.dataset.lang); store.set(lang); if (pop.open) pop.close();
}));
pop.addEventListener("close", () => store.set(lang));   // Escape keeps French
const saved = store.get();
setLang(saved || "fr");
if (!saved) pop.showModal();

// Arabic keyboards type ٠١٢…: turn them into 012…
const digits = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0);

function read() {
  const d = Object.fromEntries(new FormData(form));
  for (const k in d) d[k] = d[k].trim();
  d.weight = digits(d.weight).replace(/[,٫]/, ".");
  d.height = digits(d.height);
  d.email = d.email.toLowerCase();
  d.phone = digits(d.phone).replace(/[\s().-]/g, "");
  return d;
}

const LATIN = /^(?=.*[a-zà-öø-ÿœ])[a-zà-öø-ÿœ '’-]+$/i;
const ARABIC = /^(?=.*[\u0621-\u064a])[\u0621-\u065f\u0670-\u06d3 '-]+$/;

function problem(d) {
  // our own check, so the message follows the site's language and not the browser's
  const empty = ["name", "surname", "gender", "year", "weight", "phone", "email", "belt", "consent", "name_ar", "surname_ar"]
    .find(k => !d[k] && !field(k).disabled);
  if (empty) return ["eRequired", empty];
  for (const k of ["name", "surname"]) if (!LATIN.test(d[k])) return ["eName", k];
  for (const k of ["name_ar", "surname_ar"]) if (k in d && !ARABIC.test(d[k])) return ["eNameAr", k];
  if (!/^\d{2,3}(\.\d)?$/.test(d.weight) || d.weight < 10 || d.weight > 200) return ["eWeight", "weight"];
  if (!/^\+?\d{8,15}$/.test(d.phone)) return ["ePhone", "phone"];
  if (!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]{2,}$/.test(d.email)) return ["eEmail", "email"];
  if (d.height && (!/^\d{2,3}$/.test(d.height) || d.height < 50 || d.height > 230)) return ["eHeight", "height"];
  if (d.birth && !d.birth.startsWith(d.year)) return ["eBirth", "birth"];
  return null;
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
let id = newId();       // the same id on a retry, so the sheet never gets the same person twice

if (form) field("belt").addEventListener("change", () => {
  const i = BELTS.indexOf(field("belt").value), pic = $("#beltPic");
  pic.className = i < 0 ? "" : "on";
  if (i < 0) return;
  const [main, stripe] = COLORS[i];
  pic.style.background = stripe
    ? `linear-gradient(90deg, ${main} 78%, ${stripe} 78% 90%, ${main} 90%)` : main;
});

if (form) form.addEventListener("submit", async e => {
  e.preventDefault();
  const d = read(), bad = problem(d);
  if (bad) { status(bad[0], "bad"); field(bad[1]).focus(); return; }
  if (!SCRIPT_URL) { status("off", "bad"); return; }
  $("#send").disabled = true;
  status("sending");
  try {
    // text/plain avoids a pre-flight request, which Apps Script cannot answer
    const r = await fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...d, id, lang }) });
    const answer = await r.json();
    if (!answer.ok) throw new Error(answer.error);
    form.reset(); field("belt").dispatchEvent(new Event("change"));
    id = newId();
    status(answer.duplicate ? "already" : d.type === "existing" ? "okOld" : "ok", "good");
  } catch (err) {
    console.error(err);
    status("fail", "bad");
  } finally {
    $("#send").disabled = false;
  }
});

// Each form page starts with a short notice that must be ticked as read.
const intro = $("#introPop");
if (intro) {
  const open = () => intro.showModal();
  if (pop.open) pop.addEventListener("close", open, { once: true }); else open();
  intro.addEventListener("cancel", e => e.preventDefault());        // Escape does not skip it
  intro.addEventListener("close", () => { if (!$("#introRead").checked) open(); });
  $("#introRead").addEventListener("change", e => { $("#introGo").disabled = !e.target.checked; });
  $("#introGo").addEventListener("click", () => intro.close());
}
