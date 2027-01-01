import { db, STORES } from './db.js';
import {
  WD, ymd, parseYmd, today, addDays, wdName, mondayOf, weekDays, dm, isoWeek,
  num, fmt, mmss, esc, uid, clone, pad,
} from './util.js';
import { DEFAULT_PLAN, normalizePlan, parsePlanText, unitsOf, upgradePlan, weekRule } from './plan.js';
import { buildPdf } from './pdf.js';
import { GROUPS, LIB, libKey, libFind, stepOf, suggestWeight, warmups } from './lib.js';
import { parseTime, pace, paceText, cleanRun, runPrompt, parseRun } from './run.js';
import { figFor, figText, mountFig, prefetchFig, FIG_CREDIT } from './figur.js';
import {
  GOALS, MEAL_CATS, MENU_MAX, PORTIONS, buildPrompt, catByTime, claudeUrl, cleanFood, favKey, isPrompt, mealCat, menuItem, onePortion,
  parseAnswer, portionOf, proteinAuto, proteinMeals, scaleMeal, sumMeals, trend,
} from './food.js';

const APP_VERSION = '2.8';
const LS_KEY = 'tt-ui';
const $ = (sel, el = document) => el.querySelector(sel);
const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- Zustand

const S = {
  plan: null,
  workouts: [],
  runs: [],
  lib: { own: [], notes: {} }, // eigene Übungen [{ name, g, h, kh, bw }] und Notizen { Übungsname: Text }
  food: { goals: {}, favs: [], menus: [] }, // Tagesziele, Favoriten und Menüs (siehe cleanFood in food.js)
  days: {},   // Datum -> { date, weight, protein, note, images, meals, kreatin }
  weeks: {},  // Montag -> { start, schlaf, stress, beschwerden, termine, sent, sentAt }
  tab: 'gym',
  view: 'main', // main | checkin | settings
  weekStart: mondayOf(today()),
  selDay: today(),
  dayStamp: today(), // um einen Datumswechsel zu bemerken, während die App offen ist
  wo: null,     // geöffnetes Training
  openEx: 0,
  stat: 'gym',  // Bereich im Tab „Verlauf“: gym | runs | body
  foodView: 'day', // Ansicht im Tab „Ernährung“: day | week
  anim: true,   // bewegte Figur der Übung in der geöffneten Karte zeigen
  awake: true,  // Bildschirm anlassen, solange ein laufendes Training offen ist
  backupAt: 0,  // Zeitpunkt des letzten gesicherten Backups (ms); 0 = noch nie
  entry: {},    // Übungsindex -> { weight, reps, rir } (noch nicht eingetragen)
  askedFinish: false,
  rest: null,   // { end, total, done }
  share: null,  // vorbereitete Bilder für Teilen/PDF
  lastKey: '',
};

function saveUi() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({
      tab: S.tab,
      stat: S.stat,
      foodView: S.foodView,
      view: S.view,
      woId: S.wo && !S.wo._draft ? S.wo.id : null,
      openEx: S.openEx,
      anim: S.anim,
      awake: S.awake,
      backupAt: S.backupAt,
      rest: S.rest,
    }));
  } catch {}
}

function loadUi() {
  let u;
  try { u = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch {}
  if (!u) return;
  if (['gym', 'runs', 'food', 'stats'].includes(u.tab)) S.tab = u.tab;
  if (['gym', 'runs', 'body'].includes(u.stat)) S.stat = u.stat;
  if (u.foodView === 'week') S.foodView = 'week';
  if (u.anim === false) S.anim = false;
  if (u.awake === false) S.awake = false;
  if (Number.isFinite(u.backupAt) && u.backupAt > 0) S.backupAt = u.backupAt;
  // Ein laufendes Training von heute wird nach einem Neustart der App wieder geöffnet.
  const wo = u.woId && S.workouts.find((w) => w.id === u.woId);
  const recent = wo && wo.startTs && Date.now() - wo.startTs < 6 * 3600e3;
  if (wo && !wo.finished && !isManual(wo) && (wo.date === today() || recent)) {
    S.wo = wo;
    S.openEx = Number.isInteger(u.openEx) ? u.openEx : firstOpenEx(wo);
    S.askedFinish = allDone(wo);
    if (u.rest && u.rest.end > Date.now() - 10 * 60000) S.rest = u.rest;
  }
}

// ---------------------------------------------------------------- Daten-Helfer

const inWeek = (date, ws) => date >= ws && date <= addDays(ws, 6);
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.startTs || 0) - (b.startTs || 0));
const weekWorkouts = (ws) => S.workouts.filter((w) => inWeek(w.date, ws)).sort(byDate);
const weekRuns = (ws) => S.runs.filter((r) => inWeek(r.date, ws)).sort(byDate);
const setsOf = (wo, i) => wo.sets.filter((s) => s.ex === i);
const exName = (wo, i) => (wo.swaps && wo.swaps[i]) || wo.unit.uebungen[i].name;
// Vorgabe der Übung i mit den Eigenschaften der Übung name (Kurzhantel, Körpergewicht, je Seite), auch wenn getauscht
function exNamed(base, name) {
  if (name === base.name) return base;
  const l = libFind(name, S.lib.own);
  const out = { ...base, kurzhantel: l ? !!l.kh : /\bKH\b|Kurzhantel/i.test(name) };
  delete out.schritt;
  if (l) {
    out.koerpergewicht = !!l.bw;
    out.proSeite = !!l.ps;
  }
  return out;
}
const exOf = (wo, i) => exNamed(wo.unit.uebungen[i], exName(wo, i));
const plannedTotal = (wo) => wo.unit.uebungen.reduce((a, e) => a + e.saetze, 0);
const allDone = (wo) => wo.unit.uebungen.every((e, i) => setsOf(wo, i).length >= e.saetze);
const firstOpenEx = (wo) => {
  const i = wo.unit.uebungen.findIndex((e, k) => setsOf(wo, k).length < e.saetze);
  return i < 0 ? 0 : i;
};

// Nachtrag = Training, das für einen anderen Tag eingetragen wird: ohne Uhr und Pausen-Countdown.
// Ältere Einträge ohne das Feld gelten als Nachtrag, wenn sie nie eine laufende Uhr hatten und nicht von heute sind.
const isManual = (wo) => wo.manual ?? (!wo.startTs && wo.date !== today());

const timerText = (wo) => {
  if (wo.finished) return wo.durationSec != null ? mmss(wo.durationSec) : '–';
  return isManual(wo) ? '–' : mmss(durationSec(wo));
};

function durationSec(wo) {
  if (wo.finished) return wo.durationSec ?? 0;
  if (wo.startTs) return (Date.now() - wo.startTs) / 1000;
  return 0;
}

async function saveWorkout(wo) {
  if (wo._draft) { delete wo._draft; S.workouts.push(wo); }
  await db.put('workouts', wo);
}

// Letztes Training (vor diesem), in dem die Übung vorkam
function lastTime(name, wo) {
  let best = null;
  for (const w of S.workouts) {
    if (w.id === wo.id || w.date > wo.date) continue;
    const sets = w.sets.filter((s) => s.name === name);
    if (!sets.length) continue;
    if (!best || byDate(best.w, w) < 0) best = { w, sets };
  }
  return best;
}

const range = (ex) => (ex.wdhMin === ex.wdhMax ? `${ex.wdhMin}` : `${ex.wdhMin}–${ex.wdhMax}`);
const specText = (ex) =>
  `${ex.optional ? 'Optional: ' : ''}${ex.saetze} × ${range(ex)}${ex.proSeite ? ' je Seite' : ''}${ex.rir ? `, RIR ${ex.rir}` : ''}, ${mmss(ex.pauseSek)} Pause`;
const rirLabel = (v) => (v >= 4 ? '4+' : String(v));

function fmtW(weight, ex, long) {
  if (weight == null) return 'Körpergewicht';
  if (ex && ex.koerpergewicht) return `${weight > 0 ? '+' : ''}${fmt(weight)} kg`;
  return `${fmt(weight)} kg${long && ex && ex.kurzhantel ? '/Hand' : ''}`;
}

// "20 kg × 10, 9, 8" – bei wechselndem Gewicht mit " / " getrennt
function fmtSets(sets, ex, long) {
  const groups = [];
  for (const s of sets) {
    const g = groups[groups.length - 1];
    if (g && g.w === s.weight) g.reps.push(s.reps);
    else groups.push({ w: s.weight, reps: [s.reps] });
  }
  return groups.map((g) => `${fmtW(g.w, ex, long)} × ${g.reps.join(', ')}`).join(' / ');
}

function fmtRir(sets) {
  const r = sets.map((s) => s.rir).filter((v) => v != null);
  if (!r.length) return '';
  if (r.length === sets.length && r.every((v) => v === r[0])) return ` (RIR ${rirLabel(r[0])})`;
  return ` (RIR ${sets.map((s) => (s.rir == null ? '–' : rirLabel(s.rir))).join(', ')})`;
}

const dayRec = (date) => S.days[date] || (S.days[date] = { date, weight: null, protein: null, note: '', images: [], meals: [] });
async function saveDay(date) {
  const r = S.days[date];
  if (!r) return;
  const empty = r.weight == null && !r.protein && !r.note && !r.images.length && !r.meals.length && !r.kreatin;
  if (empty) { delete S.days[date]; await db.del('days', date); } else await db.put('days', r);
}

// Ziele, Favoriten und Menüs speichern; erst nach dem Schreiben gelten sie auch in der Anzeige
async function saveFood(food) {
  try {
    await db.kvSet('food', food);
  } catch {
    toast('Konnte nicht gespeichert werden');
    return false;
  }
  S.food = food;
  return true;
}
const favOf = (name) => S.food.favs.find((f) => favKey(f.name) === favKey(name));

// Mahlzeit: { id, ts, cat, name, kcal, protein, carbs, fat, note, source: 'foto' | 'manuell' }
// portion: 0.5 | 1.5 | 2, wenn nicht genau eine Portion eingetragen wurde; die Werte gelten für das Gegessene
// cat: 'fruehstueck' | 'mittag' | 'abend' | 'snack' (siehe MEAL_CATS in food.js)
// 'foto' = Schätzung von Claude aus einem Foto; dann zusätzlich: min, max, conf, items [{ name, g, kcal }]

// "1.850" – ganze Zahl mit Tausenderpunkt
const kc = (n) => Math.round(n).toLocaleString('de-DE');

// Kalorien-Eingabe -> Zahl. Steht ein Punkt, Komma oder Leerzeichen vor genau drei Ziffern, ist es ein
// Tausenderzeichen: "1.200" sind 1200 kcal und nicht 1,2 (die App zeigt Summen selbst so an).
const kcalNum = (v) => {
  const t = String(v ?? '').trim();
  return num(/^\d{1,3}([.,\s\u00a0\u202f]\d{3})+$/.test(t) ? t.replace(/\D/g, '') : t);
};

// Summen der Mahlzeiten eines Tages (null = keine Mahlzeit erfasst)
const dayTotals = (date) => sumMeals(S.days[date]?.meals || []);
// Protein-Ziel des Tages: die eigene Angabe, sonst aus den Mahlzeiten berechnet
const proteinState = (date) => S.days[date]?.protein || proteinAuto(dayTotals(date), S.food.goals);

// Ø Kalorien und Protein pro Tag – nur über Tage, an denen Mahlzeiten erfasst sind
function weekKcal(ws) {
  const tots = weekDays(ws).map(dayTotals).filter(Boolean);
  if (!tots.length) return null;
  const p = tots.filter((t) => t.protein != null);
  return {
    n: tots.length,
    kcal: tots.reduce((a, t) => a + t.kcal, 0) / tots.length,
    protein: p.length ? p.reduce((a, t) => a + t.protein, 0) / p.length : null,
    est: tots.some((t) => t.est),
  };
}

const weekRec = (ws) =>
  S.weeks[ws] || (S.weeks[ws] = { start: ws, schlaf: '', stress: null, beschwerden: '', termine: '', sent: false, sentAt: null });

function weekAvg(ws) {
  const vals = weekDays(ws).map((d) => S.days[d]?.weight).filter((v) => v != null);
  return vals.length ? { avg: vals.reduce((a, b) => a + b, 0) / vals.length, n: vals.length } : null;
}

// Pflicht-Einheiten erledigt + Lauf am Sonntag
function weekStatus(ws) {
  const wos = weekWorkouts(ws);
  const items = unitsOf(S.plan, ws).filter((u) => u.pflicht).map((u) => {
    const w = wos.find((x) => x.unitId === u.id && x.finished);
    return { label: u.name + (w ? ` (${wdName(w.date)})` : ''), ok: !!w };
  });
  const sun = addDays(ws, 6);
  items.push({ label: 'Lauf am Sonntag', ok: S.runs.some((r) => r.date === sun) });
  return { items, complete: items.every((i) => i.ok) };
}

// Alle Bilder der Woche, nach Tagen sortiert (pro Tag erst Lauf, dann Ernährung)
function weekImages(ws) {
  const out = [];
  for (const d of weekDays(ws)) {
    const r = S.runs.filter((x) => x.date === d).flatMap((x) => x.images);
    r.forEach((im, k) => out.push({ id: im.id, date: d, kind: 'Lauf', idx: k + 1, n: r.length }));
    const f = S.days[d]?.images || [];
    f.forEach((im, k) => out.push({ id: im.id, date: d, kind: 'Ernährung', idx: k + 1, n: f.length }));
  }
  return out;
}

// ---------------------------------------------------------------- Check-in-Text

function gymLine(w) {
  const dur = w.finished ? (w.durationSec != null ? `${Math.round(w.durationSec / 60)} min` : 'Dauer –') : 'nicht beendet';
  const parts = [];
  w.unit.uebungen.forEach((ex, i) => {
    const sets = setsOf(w, i);
    for (const nm of [...new Set(sets.map((s) => s.name))]) {
      const ss = sets.filter((s) => s.name === nm);
      const swapped = nm !== ex.name;
      const ex2 = exNamed(ex, nm);
      parts.push(`${nm}${swapped ? ` (statt ${ex.name})` : ''} ${fmtSets(ss, ex2, true)}${fmtRir(ss)}`);
    }
  });
  return `- ${w.unit.name} (${wdName(w.date)}, ${dur}): ${parts.join(' | ') || 'keine Sätze'}`;
}

function buildCheckinText(ws) {
  const days = weekDays(ws);
  const W = weekRec(ws);
  const L = [];
  L.push(`Check-in KW ${isoWeek(ws)} (${dm(days[0])}–${dm(days[6])})`);

  const avg = weekAvg(ws);
  L.push(
    'Gewicht (morgens): ' +
      days.map((d, i) => `${WD[i]} ${S.days[d]?.weight != null ? fmt(S.days[d].weight, 1) : '–'}`).join(' | ') +
      ` | Ø ${avg ? fmt(avg.avg, 1) : '–'}`,
  );
  L.push('Protein-Ziel: ' + days.map((d, i) => `${WD[i]} ${proteinState(d) || '–'}`).join(' | '));
  const kw = weekKcal(ws);
  if (kw) {
    L.push(
      `Kalorien (erfasste Mahlzeiten): Ø ${kc(kw.kcal)} kcal${S.food.goals.kcal != null ? ` (Ziel ${kc(S.food.goals.kcal)})` : ''}` +
        (kw.protein != null ? ` | Protein Ø ${Math.round(kw.protein)} g` : '') +
        ` | ${kw.n} von 7 Tagen${kw.est ? ', Werte aus Fotos geschätzt' : ''}`,
    );
  }

  const kr = days.filter((d) => S.days[d]?.kreatin).length;
  if (kr) L.push(`Kreatin: an ${kr} von 7 Tagen`);

  const notes = days.filter((d) => S.days[d]?.note).map((d) => `${wdName(d)}: ${S.days[d].note}`);
  L.push(`Ernährung Notizen: ${notes.join('; ') || '–'}`);

  const runs = weekRuns(ws);
  L.push(
    'Läufe: ' +
      (runs
        .map((r) => {
          const k = r.images.length;
          const shots = k ? `${k} Screenshot${k === 1 ? '' : 's'} angehängt` : 'keine Screenshots';
          return `${wdName(r.date)} ${dm(r.date)}${runText(r) ? ` – ${runText(r)}` : ''} – Gefühl ${r.feel ? `${r.feel}/10` : '–'} – ${r.note || 'keine Notiz'} (${shots})`;
        })
        .join(' | ') || 'keine'),
  );
  if (runs.some((r) => r.km)) L.push(`Laufkilometer: ${fmt(sumKm(runs))} km`);

  L.push('Gym:');
  const wos = weekWorkouts(ws).filter((w) => w.sets.length);
  if (wos.length) wos.forEach((w) => L.push(gymLine(w)));
  else L.push('- keine Einheit eingetragen');

  L.push(`Schlaf Ø: ${W.schlaf || '__'} h | Stress (1–10): ${W.stress ?? '__'} | Beschwerden: ${W.beschwerden || '__'}`);
  L.push(`Nächste Woche: Termine/Besonderheiten: ${W.termine || '__'}`);

  const groups = [];
  for (const im of weekImages(ws)) if (im.idx === 1) groups.push(`${wdName(im.date)} ${dm(im.date)} – ${im.kind} (${im.n})`);
  L.push(`Angehängte Bilder: ${groups.join(', ') || 'keine'}`);
  return L.join('\n');
}

// ---------------------------------------------------------------- Bilder

const loadImg = (url) =>
  new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Bild nicht lesbar'));
    im.src = url;
  });
const canvasBlob = (c, type, q) => new Promise((res) => c.toBlob(res, type, q));

function drawScaled(img, maxEdge) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const k = Math.min(1, maxEdge / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// Speichert ein Bild als JPEG in voller Auflösung (lange Kante max. 3000 px) plus kleines Vorschaubild.
async function storeImage(file) {
  const id = uid();
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImg(url);
    const full = drawScaled(img, 3000);
    const blob = await canvasBlob(full, 'image/jpeg', 0.92);
    const thumb = drawScaled(img, 240).toDataURL('image/jpeg', 0.7);
    await db.put('images', { id, type: 'image/jpeg', w: full.width, h: full.height, buf: await blob.arrayBuffer() });
    return { id, thumb };
  } catch {
    // Format, das der Browser nicht anzeigen kann: unverändert speichern
    await db.put('images', { id, type: file.type || 'application/octet-stream', w: 0, h: 0, buf: await file.arrayBuffer() });
    return { id, thumb: '' };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function storeImages(fileList) {
  const out = [];
  for (const f of Array.from(fileList)) out.push(await storeImage(f));
  return out;
}

const THUMB_RE = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const thumbHtml = (im) =>
  THUMB_RE.test(im.thumb || '') ? `<img src="${im.thumb}" alt="">` : '<span class="nothumb">Bild</span>';

async function viewImage(id, onDelete) {
  const rec = await db.get('images', id);
  if (!rec) return toast('Bild nicht gefunden');
  const url = URL.createObjectURL(new Blob([rec.buf], { type: rec.type }));
  const v = document.createElement('div');
  v.id = 'viewer';
  v.innerHTML = `<div class="viewer-scroll"><img src="${url}" alt=""></div>
    <div class="viewer-bar">${onDelete ? '<button class="btn danger" data-v="del">Löschen</button>' : ''}<button class="btn" data-v="close">Schließen</button></div>`;
  v.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-v]');
    if (b && b.dataset.v === 'del') {
      if (!arm(b)) return;
      await onDelete();
    } else if (!b && e.target.tagName === 'IMG') return;
    URL.revokeObjectURL(url);
    v.remove();
  });
  document.body.appendChild(v);
}

// ---------------------------------------------------------------- Sheet, Toast, Bestätigen

let sheetCtx = null;

function openSheet(ctx) {
  sheetCtx = ctx;
  $('#sheet').innerHTML = ctx.html();
  $('#modal').hidden = false;
  document.body.classList.add('modal-open');
  $('#sheet').scrollTop = 0; // erst jetzt: solange das Blatt verborgen ist, wirkt das nicht
  mountFig(); // Figur im Blatt (Bibliothek) hat Vorrang vor der offenen Karte
}

function redrawSheet() {
  if (!sheetCtx) return;
  const el = $('#sheet');
  const y = el.scrollTop;
  el.innerHTML = sheetCtx.html();
  el.scrollTop = y;
}

function closeSheet(result) {
  const c = sheetCtx;
  sheetCtx = null;
  $('#modal').hidden = true;
  $('#sheet').innerHTML = '';
  mountFig();
  document.body.classList.remove('modal-open');
  if (c && c.onClose) c.onClose(result);
}

function ask({ title, text = '', ok = 'OK', cancel = 'Abbrechen', danger = false }) {
  return new Promise((resolve) =>
    openSheet({
      html: () => `<h3>${esc(title)}</h3>${text ? `<p class="mut">${esc(text)}</p>` : ''}
        <div class="sheet-btns">
          <button class="btn big ${danger ? 'danger' : 'primary'}" data-act="ok">${esc(ok)}</button>
          <button class="btn big" data-act="cancel">${esc(cancel)}</button>
        </div>`,
      acts: { ok: () => closeSheet(true), cancel: () => closeSheet(false) },
      onClose: (r) => resolve(!!r),
    }),
  );
}

// Zwei-Tipp-Bestätigung für Löschen-Buttons
function arm(el, label = 'Wirklich löschen?') {
  if (el.dataset.armed) return true;
  el.dataset.armed = '1';
  const orig = el.textContent;
  el.textContent = label;
  setTimeout(() => {
    if (el.isConnected) { delete el.dataset.armed; el.textContent = orig; }
  }, 3500);
  return false;
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    ta.remove();
    return ok;
  }
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// Datei übergeben: auf dem iPhone über das Teilen-Menü, sonst als Download.
// Muss direkt aus einem Tipp heraus aufgerufen werden.
// Ergebnis: true, wenn die Datei geteilt oder heruntergeladen wurde; false, wenn das Teilen-Menü abgebrochen wurde
function saveFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (isTouch && navigator.canShare && navigator.canShare({ files: [file] })) {
    return navigator.share({ files: [file] }).then(
      () => true,
      (e) => {
        if (e.name === 'AbortError') return false;
        download(blob, name);
        return true;
      },
    );
  }
  download(blob, name);
  return Promise.resolve(true);
}

// ---------------------------------------------------------------- Bildschirm anlassen

// Solange ein laufendes Training offen ist, soll sich der Bildschirm nicht abschalten (Wake Lock).
// Das Gerät gibt die Sperre von selbst frei, sobald die App in den Hintergrund geht; beim Zurückkommen
// und nach jedem Neuzeichnen wird neu geprüft. Abschaltbar in den Einstellungen (S.awake).
// Bleibt das Handy 20 Minuten unberührt liegen, darf es sich wieder abschalten (Akku); der nächste Tipp
// hält den Bildschirm wieder an.
const canWake = 'wakeLock' in navigator;
const WAKE_IDLE_MS = 20 * 60 * 1000;
let wakeLock = null;
let wakeBusy = false;
let lastTouch = Date.now();
const wantAwake = () =>
  S.awake && S.view === 'main' && S.tab === 'gym' && !!S.wo && !S.wo.finished && !isManual(S.wo) && !document.hidden && Date.now() - lastTouch < WAKE_IDLE_MS;
async function syncWake() {
  if (!canWake || wakeBusy) return;
  if (wantAwake() && !wakeLock) {
    wakeBusy = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
      wakeLock = lock;
    } catch {
      // z. B. Stromsparmodus: dann bleibt es beim normalen Verhalten des Geräts
    }
    wakeBusy = false;
    if (!wantAwake()) syncWake(); // inzwischen nicht mehr nötig
  } else if (!wantAwake() && wakeLock) {
    const lock = wakeLock;
    wakeLock = null;
    try { await lock.release(); } catch {}
  }
}
document.addEventListener('visibilitychange', syncWake);
document.addEventListener('pointerdown', () => {
  lastTouch = Date.now();
  if (!wakeLock) syncWake();
}, true);
if (canWake) setInterval(syncWake, 30000); // gibt die Sperre frei, wenn lange nichts angetippt wurde

// ---------------------------------------------------------------- Pausen-Countdown

let actx = null;
function unlockAudio() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch {}
}

function beep() {
  try {
    if (actx) {
      const t0 = actx.currentTime;
      [0, 0.28, 0.56].forEach((dt) => {
        const o = actx.createOscillator();
        const g = actx.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t0 + dt);
        g.gain.exponentialRampToValueAtTime(0.4, t0 + dt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.2);
        o.connect(g).connect(actx.destination);
        o.start(t0 + dt);
        o.stop(t0 + dt + 0.22);
      });
    }
  } catch {}
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch {}
}

function startRest(sec) {
  if (!sec) return;
  S.rest = { end: Date.now() + sec * 1000, total: sec, done: false };
  saveUi();
  tick();
}

function stopRest() {
  S.rest = null;
  saveUi();
  tick();
}

// Bleibt die App über Nacht offen, springt die Auswahl auf den neuen Tag.
function rollDay() {
  const t = today();
  if (t === S.dayStamp) return;
  if (S.weekStart === mondayOf(S.dayStamp)) S.weekStart = mondayOf(t);
  S.dayStamp = t;
  S.selDay = inWeek(t, S.weekStart) ? t : S.weekStart;
  if (!sheetCtx && !S.wo) render();
}

function tick() {
  rollDay();
  const t = $('#woTimer');
  if (t && S.wo) t.textContent = timerText(S.wo);

  const bar = $('#rest');
  if (!S.rest) {
    bar.hidden = true;
    document.body.classList.remove('has-rest');
    return;
  }
  const left = (S.rest.end - Date.now()) / 1000;
  bar.hidden = false;
  document.body.classList.add('has-rest');
  if (left <= 0) {
    if (!S.rest.done) {
      S.rest.done = true;
      if (left > -3) beep();
      saveUi();
    }
    if (left < -600) return stopRest();
    bar.classList.add('over');
    $('#restTime').textContent = `vorbei · +${mmss(-left)}`;
    $('.rest-fill', bar).style.width = '100%';
  } else {
    bar.classList.remove('over');
    $('#restTime').textContent = mmss(Math.ceil(left));
    $('.rest-fill', bar).style.width = `${Math.max(0, Math.min(100, (left / S.rest.total) * 100))}%`;
  }
}

// ---------------------------------------------------------------- Ansichten

function readyBanner() {
  const st = weekStatus(S.weekStart);
  if (!st.complete || S.weeks[S.weekStart]?.sent) return '';
  return `<button class="banner" data-act="openCheckin"><b>Woche komplett – Check-in bereit</b><span>Erstellen ›</span></button>`;
}

function dayStrip(info, selectable) {
  const t = today();
  return `<div class="strip">${weekDays(S.weekStart)
    .map((d, i) => {
      const m = info(d, i);
      const cls = ['day', d === t ? 'today' : '', selectable && d === S.selDay ? 'sel' : '', m.done ? 'done' : '', m.busy ? 'busy' : '']
        .filter(Boolean)
        .join(' ');
      return `<button class="${cls}" data-act="${m.act || 'selDay'}" data-date="${d}">
        <span class="wd">${WD[i]}</span><span class="dn">${parseYmd(d).getDate()}</span>
        <span class="tg">${m.done ? '✓' : esc(m.tag || '')}</span></button>`;
    })
    .join('')}</div>`;
}

// ----- Gym: Startseite

function viewGym() {
  const t = today();
  const wos = weekWorkouts(S.weekStart);
  const U = unitsOf(S.plan, S.weekStart);
  const rule = weekRule(S.plan, S.weekStart);
  const strip = dayStrip((d, i) => {
    const unit = U.find((u) => u.tag === WD[i]);
    const dayWos = wos.filter((w) => w.date === d);
    return {
      tag: unit ? unit.kurz : '',
      done: dayWos.some((w) => w.finished),
      busy: dayWos.some((w) => !w.finished),
    };
  }, true);

  const planned = U.find((u) => u.tag === wdName(S.selDay));
  const cards = U
    .map((u) => {
      const w = pickWorkout(u.id);
      let status, cls = '';
      if (w && w.finished) {
        status = `✓ Erledigt · ${wdName(w.date)} ${dm(w.date)}${w.durationSec != null ? ` · ${Math.round(w.durationSec / 60)} min` : ''}`;
        cls = 'done';
      } else if (w) {
        status = `Läuft · ${w.sets.length}/${plannedTotal(w)} Sätze · ${wdName(w.date)} ${dm(w.date)}`;
        cls = 'busy';
      } else {
        status = `${u.uebungen.length} ${u.uebungen.length === 1 ? 'Übung' : 'Übungen'} · ${u.uebungen.reduce((a, e) => a + e.saetze, 0)} Sätze`;
      }
      const isPlanned = planned && planned.id === u.id && !w;
      const meta = [u.tag, u.untertitel, !u.pflicht && !/optional/i.test(u.untertitel) ? 'optional' : ''].filter(Boolean).join(' · ');
      return `<button class="unit ${cls} ${isPlanned ? 'planned' : ''}" data-act="openUnit" data-id="${esc(u.id)}">
        <span class="unit-main"><b>${esc(u.name)}</b><small>${esc(meta)}</small><em>${esc(status)}</em></span>
        <span class="unit-go">${w ? 'Öffnen' : 'Start'}</span></button>`;
    })
    .join('');

  // Einheiten dieser Woche, die es im aktuellen Plan nicht mehr gibt
  const orphans = wos
    .filter((w) => !S.plan.einheiten.some((u) => u.id === w.unitId))
    .map(
      (w) => `<button class="unit ${w.finished ? 'done' : 'busy'}" data-act="openWorkout" data-id="${w.id}">
        <span class="unit-main"><b>${esc(w.unit.name)}</b><small>früherer Plan</small><em>${wdName(w.date)} ${dm(w.date)} · ${w.sets.length} ${w.sets.length === 1 ? 'Satz' : 'Sätze'}</em></span>
        <span class="unit-go">Öffnen</span></button>`,
    )
    .join('');

  const title = `${wdName(S.selDay)}, ${dm(S.selDay)}${S.selDay === t ? ' · Heute' : ''}`;
  const hint = planned ? `Geplant: ${planned.name}` : 'Kein Gym geplant';
  const ruleHtml = rule && (rule.titel || rule.hinweis) ? `<p class="note"><b>${esc(rule.titel)}</b><br>${esc(rule.hinweis)}</p>` : '';
  return `${readyBanner()}${strip}${ruleHtml}
    <div class="sec-head"><h2>${title}</h2><span>${esc(hint)}</span></div>
    <div class="units">${cards}${orphans}</div>
    <div class="row"><button class="btn" data-act="library">Übungsbibliothek</button></div>`;
}

// Vorhandenes Training einer Einheit in der angezeigten Woche
function pickWorkout(unitId) {
  const list = weekWorkouts(S.weekStart).filter((w) => w.unitId === unitId);
  return list.find((w) => w.date === S.selDay) || list.find((w) => !w.finished) || list[list.length - 1] || null;
}

function openWorkout(wo) {
  S.wo = wo;
  S.entry = {};
  S.askedFinish = allDone(wo);
  S.openEx = firstOpenEx(wo);
  S.tab = 'gym';
  S.view = 'main';
  S.lastKey = '';
  render();
}

// ----- Gym: Trainingsansicht

function viewWorkout() {
  const wo = S.wo;
  const U = wo.unit.uebungen;
  const running = wo.startTs && !wo.finished;
  let html = `<div class="wo-head">
    <button class="ic" data-act="woBack" aria-label="Zurück">‹</button>
    <div class="wo-title"><b>${esc(wo.unit.name)}</b><small>${wdName(wo.date)} ${dm(wo.date)}${wo.finished ? ' · beendet' : isManual(wo) ? ' · Nachtrag ohne Uhr' : ''}</small></div>
    <div class="wo-timer ${running ? 'ticking' : ''}" id="woTimer">${timerText(wo)}</div>
  </div>`;
  if (wo.unit.hinweis) html += `<p class="note">${esc(wo.unit.hinweis)}</p>`;

  let i = 0;
  while (i < U.length) {
    const g = U[i].supersatz;
    if (g) {
      const idx = [];
      let j = i;
      while (j < U.length && U[j].supersatz === g) idx.push(j++);
      if (idx.length > 1) {
        html += `<div class="ss"><div class="ss-label">Supersatz · ${mmss(U[idx[idx.length - 1]].pauseSek)} Pause nach jedem Paar</div>${idx.map(exCard).join('')}</div>`;
        i = j;
        continue;
      }
    }
    html += exCard(i);
    i++;
  }

  if (!wo.finished) {
    html += `<button class="btn primary big" data-act="finish" ${wo.sets.length ? '' : 'disabled'}>Training beenden</button>`;
  } else {
    html += `<div class="card fin"><b>Training beendet</b>
      <span>Dauer: ${wo.durationSec != null ? `${Math.round(wo.durationSec / 60)} min` : '–'} · ${wo.sets.length} ${wo.sets.length === 1 ? 'Satz' : 'Sätze'}</span>
      <div class="row"><button class="btn" data-act="editDuration">Dauer ändern</button><button class="btn" data-act="reopen">Fortsetzen</button></div></div>`;
  }
  html += `<div class="wo-more">
    <label>Datum <input type="date" value="${wo.date}" data-in="woDate"></label>
    ${wo._draft ? '' : '<button class="link danger" data-act="deleteWorkout">Training löschen</button>'}
  </div>`;
  if (U.some((_, k) => figFor(exName(wo, k)))) html += `<p class="credit">Anatomie-Daten der Figur: ${esc(FIG_CREDIT)}</p>`;
  return html;
}

function entryFor(i) {
  if (!S.entry[i]) {
    const wo = S.wo;
    const name = exName(wo, i);
    const mine = setsOf(wo, i).filter((s) => s.name === name);
    const last = lastTime(name, wo);
    let weight = null;
    if (mine.length) weight = mine[mine.length - 1].weight;
    else if (last) weight = (suggestWeight(exOf(wo, i), last.sets) || {}).w ?? (last.sets[0] || {}).weight ?? null;
    S.entry[i] = { weight: weight == null ? '' : fmt(weight), reps: '', rir: null };
  }
  return S.entry[i];
}

// Vorschlag für die Wiederholungen: Wert vom letzten Mal im selben Satz, sonst unteres Ende des Bereichs
function repsDefault(i) {
  const wo = S.wo;
  const ex = wo.unit.uebungen[i];
  const last = lastTime(exName(wo, i), wo);
  const k = setsOf(wo, i).length;
  return last && last.sets[k] ? last.sets[k].reps : ex.wdhMin;
}

const rirButtons = (cur, act, i) =>
  [0, 1, 2, 3, 4]
    .map((v) => `<button class="${cur === v ? 'on' : ''}" data-act="${act}" data-v="${v}"${i != null ? ` data-i="${i}"` : ''}>${rirLabel(v)}</button>`)
    .join('');

function exCard(i) {
  const wo = S.wo;
  const ex = exOf(wo, i);
  const name = exName(wo, i);
  const sets = setsOf(wo, i);
  const k = sets.length;
  const open = S.openEx === i;
  const complete = k >= ex.saetze;
  const fig = figFor(name);
  const head = `<button class="ex-head" data-act="toggleEx" data-i="${i}">
    <span class="ex-n">${complete ? '✓' : i + 1}</span>
    ${fig ? `<img class="ex-thumb" src="${esc(fig.thumb)}" alt="" width="46" height="46" decoding="async">` : ''}
    <span class="ex-name"><b>${esc(name)}</b>${open ? '' : `<small>${esc(k ? fmtSets(sets, ex) : specText(ex))}</small>`}</span>
    <span class="ex-cnt">${k}/${ex.saetze}</span></button>`;
  if (!open) return `<section class="ex ${complete ? 'complete' : ''}" id="ex${i}">${head}</section>`;

  const e = entryFor(i);
  const last = lastTime(name, wo);
  const swapped = name !== wo.unit.uebungen[i].name;
  const lib = libFind(name, S.lib.own);
  const note = S.lib.notes[name];
  const setRows = sets
    .map(
      (s, n) => `<button class="set" data-act="editSet" data-id="${s.id}">
        <span class="set-n">${n + 1}</span>
        <span class="set-v">${esc(s.name !== name ? `${s.name}: ` : '')}${esc(fmtW(s.weight, ex))} × ${s.reps}</span>
        <span class="set-r">${s.rir != null ? `RIR ${rirLabel(s.rir)}` : ''}</span><span class="set-e">Ändern</span></button>`,
    )
    .join('');
  const wLabel = ex.koerpergewicht ? 'Zusatzgewicht (kg, optional)' : `Gewicht (kg${ex.kurzhantel ? ' pro Hand' : ''})`;
  // Bewegte Figur der Ausführung (figur.js hängt die Zeichenfläche nach dem Zeichnen in .fig-stage; bis dahin und
  // ohne 3D steht dort das Vorschaubild). Sie lässt sich ausblenden, wenn sie beim Eintragen stört.
  const guideBtn = fig ? `<button class="link" data-act="figGuide" data-fig="${esc(fig.id)}" data-i="${i}">Anleitung</button>` : '';
  const anim = !fig
    ? ''
    : S.anim
      ? `<figure class="ex-anim">
          <div class="fig-stage" data-fig="${esc(fig.id)}"><img class="fig-poster" src="${esc(fig.thumb)}" alt="Ausführung: ${esc(name)}" width="360" height="360" decoding="async"></div>
          <figcaption><span class="fig-legend"><span><i class="fig-dot prim"></i>Zielmuskel</span><span><i class="fig-dot sec"></i>Hilfsmuskel</span></span>
            <span class="fig-btns">${guideBtn}<button class="link" data-act="toggleAnim">Ausblenden</button></span></figcaption>
        </figure>`
      : `<div class="ex-animrow"><button class="link" data-act="toggleAnim">▶ Ausführung zeigen</button>${guideBtn}</div>`;

  // Reihenfolge: oben alles, was man für den nächsten Satz braucht, darunter Verlauf, Notiz, Hinweis und Figur
  return `<section class="ex open ${complete ? 'complete' : ''}" id="ex${i}">${head}
    <div class="ex-body">
      ${swapped ? `<div class="ex-swapnote">Heute statt: ${esc(wo.unit.uebungen[i].name)}</div>` : ''}
      <div class="ex-lastrow">
        <div class="ex-spec"><span>Vorgabe</span>${esc(specText(ex))}</div>
        <div class="ex-last"><span>Letztes Mal${last ? ` (${dm(last.w.date)})` : ''}</span>${last ? esc(fmtSets(last.sets, ex) + fmtRir(last.sets)) : 'noch kein Eintrag'}</div>
      </div>
      ${wo.finished || !last ? '' : adviceHtml(ex, last.sets)}
      ${note ? `<button class="ex-note" data-act="exNote" data-i="${i}"><span>Notiz</span>${esc(note)}</button>` : ''}
      ${setRows ? `<div class="sets">${setRows}</div>` : ''}
      <div class="entry">
        <div class="fld2">
        <div class="fld"><label for="w${i}">${wLabel}</label>
          <div class="stp"><button data-act="step" data-f="weight" data-d="-1" data-i="${i}" aria-label="Weniger Gewicht">−</button>
          <input id="w${i}" inputmode="decimal" autocomplete="off" value="${esc(e.weight)}" placeholder="${ex.koerpergewicht ? '0' : 'kg'}" data-in="entry" data-f="weight" data-i="${i}">
          <button data-act="step" data-f="weight" data-d="1" data-i="${i}" aria-label="Mehr Gewicht">+</button></div></div>
        <div class="fld"><label for="r${i}">Wiederholungen${ex.proSeite ? ' je Seite' : ''}</label>
          <div class="stp"><button data-act="step" data-f="reps" data-d="-1" data-i="${i}" aria-label="Weniger Wiederholungen">−</button>
          <input id="r${i}" inputmode="numeric" autocomplete="off" value="${esc(e.reps)}" placeholder="${repsDefault(i)}" data-in="entry" data-f="reps" data-i="${i}">
          <button data-act="step" data-f="reps" data-d="1" data-i="${i}" aria-label="Mehr Wiederholungen">+</button></div></div>
        </div>
        <div class="rir"><button class="rir-q" data-act="rirHelp" data-i="${i}" aria-label="Was bedeutet RIR?"><span>RIR<i>?</i></span><small>optional</small></button>${rirButtons(e.rir, 'rir', i)}</div>
        <button class="btn primary big" data-act="logSet" data-i="${i}">${k < ex.saetze ? `Satz ${k + 1} eintragen` : 'Zusatzsatz eintragen'}</button>
      </div>
      <div class="ex-links">
        ${last || k ? `<button class="link" data-act="history" data-i="${i}">Verlauf</button>` : ''}
        ${note ? '' : `<button class="link" data-act="exNote" data-i="${i}">+ Notiz</button>`}
        ${lib && lib.warm && !k && !wo.finished ? `<button class="link" data-act="warmup" data-i="${i}">Aufwärmsätze</button>` : ''}
        <button class="link" data-act="swap" data-i="${i}">⇄ Übung tauschen</button>
      </div>
      ${ex.hinweis ? `<p class="note">${esc(ex.hinweis)}</p>` : ''}
      ${anim}
    </div></section>`;
}

// Welche Übung ist nach einem Satz dran, und beginnt jetzt eine Pause?
function nextAfter(wo, i) {
  const U = wo.unit.uebungen;
  const cnt = (j) => setsOf(wo, j).length;
  const g = U[i].supersatz;
  if (g) {
    const members = U.map((_, j) => j).filter((j) => U[j].supersatz === g);
    // Partner im Supersatz ist noch nicht so weit -> direkt weiter, ohne Pause
    const later = members.find((j) => j > i && cnt(j) < cnt(i) && cnt(j) < U[j].saetze);
    if (later != null) return { next: later, rest: false };
    const open = members.find((j) => cnt(j) < U[j].saetze);
    if (open != null) return { next: open, rest: true };
  } else if (cnt(i) < U[i].saetze) {
    return { next: i, rest: true };
  }
  const order = U.map((_, j) => j);
  const nx = order.slice(i + 1).concat(order.slice(0, i + 1)).find((j) => cnt(j) < U[j].saetze);
  return { next: nx ?? i, rest: true };
}

async function logSet(i) {
  const wo = S.wo;
  const ex = exOf(wo, i);
  const e = entryFor(i);
  const reps = num(e.reps);
  const weight = num(e.weight);
  if (reps == null || reps < 0 || !Number.isInteger(reps)) {
    toast('Bitte Wiederholungen eintragen');
    $(`#r${i}`)?.focus();
    return;
  }
  if (e.weight.trim() !== '' && weight == null) return toast('Gewicht ist keine Zahl');
  if (weight == null && !ex.koerpergewicht) {
    toast('Bitte Gewicht eintragen');
    $(`#w${i}`)?.focus();
    return;
  }
  unlockAudio();
  const live = !wo.finished && !isManual(wo);
  if (live && !wo.startTs) wo.startTs = Date.now(); // Trainingsuhr startet mit dem ersten Satz
  wo.sets.push({ id: uid(), ex: i, name: exName(wo, i), weight, reps, rir: e.rir, ts: Date.now() });
  await saveWorkout(wo);
  delete S.entry[i];

  const done = allDone(wo);
  const { next, rest } = nextAfter(wo, i);
  S.openEx = next;
  // Ein neuer Satz beendet die laufende Pause; danach startet ggf. die nächste
  S.rest = null;
  if (live && rest && !done) startRest(ex.pauseSek);
  $('#toast').hidden = true; // ein Hinweis vom vorigen Satz gilt nicht mehr
  render();
  // Supersatz: Die App springt ohne Pause zur Partner-Übung. Kurz sagen, warum.
  if (!rest && !done && next !== i) toast(`Supersatz: weiter mit ${exName(wo, next)}${live ? ', Pause danach' : ''}`);
  if (done && !wo.finished && !S.askedFinish) {
    S.askedFinish = true;
    finishFlow(true);
  } else if (next !== i) {
    $(`#ex${next}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function finishFlow(auto) {
  const wo = S.wo;
  if (!wo || wo.finished) return;
  if (!wo.sets.length) return toast('Noch kein Satz eingetragen');
  const live = !!wo.startTs;
  const mins = live ? Math.max(1, Math.round((Date.now() - wo.startTs) / 60000)) : null;
  const open = plannedTotal(wo) - wo.unit.uebungen.reduce((a, ex, i) => a + Math.min(ex.saetze, setsOf(wo, i).length), 0);
  openSheet({
    html: () => `<h3>${auto ? 'Alle Sätze eingetragen' : 'Training beenden?'}</h3>
      <p class="mut">${auto ? 'Willst du das Training jetzt beenden?' : open ? `Noch offen: ${open} von ${plannedTotal(wo)} geplanten Sätzen.` : 'Alle geplanten Sätze sind eingetragen.'}</p>
      ${live
        ? `<p>Dauer: <b>${mins} min</b></p>`
        : `<label class="fl">Dauer in Minuten (optional)<input id="finMin" inputmode="numeric" value="${wo.durationSec != null ? Math.round(wo.durationSec / 60) : ''}"></label>`}
      <div class="sheet-btns">
        <button class="btn primary big" data-act="ok">Training beenden</button>
        <button class="btn big" data-act="cancel">Noch nicht</button>
      </div>`,
    acts: {
      ok: async () => {
        wo.finished = true;
        wo.endTs = Date.now();
        if (live) wo.durationSec = Math.round((wo.endTs - wo.startTs) / 1000);
        else {
          const m = num($('#finMin').value);
          wo.durationSec = m != null && m > 0 ? Math.round(m * 60) : null;
        }
        S.rest = null;
        await saveWorkout(wo);
        closeSheet();
        render();
        toast('Training gespeichert');
      },
      cancel: () => closeSheet(),
    },
  });
}

function openEditSet(id) {
  const wo = S.wo;
  const s = wo.sets.find((x) => x.id === id);
  if (!s) return;
  const k = setsOf(wo, s.ex).indexOf(s) + 1;
  let rir = s.rir;
  openSheet({
    html: () => `<h3>Satz ${k} bearbeiten</h3><p class="mut">${esc(s.name)}</p>
      <div class="grid2">
        <label class="fl">Gewicht (kg)<input id="esW" inputmode="decimal" value="${s.weight == null ? '' : fmt(s.weight)}"></label>
        <label class="fl">Wiederholungen<input id="esR" inputmode="numeric" value="${s.reps}"></label>
      </div>
      <div class="rir"><span>RIR<small>optional</small></span>${rirButtons(rir, 'esRir')}</div>
      <div class="sheet-btns">
        <button class="btn primary big" data-act="save">Speichern</button>
        <button class="btn big danger" data-act="del">Satz löschen</button>
        <button class="btn big" data-act="cancel">Abbrechen</button>
      </div>`,
    acts: {
      esRir: (el) => {
        const v = Number(el.dataset.v);
        rir = rir === v ? null : v;
        el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === rir));
      },
      save: async () => {
        const reps = num($('#esR').value);
        const wRaw = $('#esW').value.trim();
        const weight = num(wRaw);
        if (reps == null || reps < 0 || !Number.isInteger(reps)) return toast('Bitte Wiederholungen eintragen');
        if (wRaw !== '' && weight == null) return toast('Gewicht ist keine Zahl');
        if (weight == null && !exNamed(wo.unit.uebungen[s.ex], s.name).koerpergewicht) return toast('Bitte Gewicht eintragen');
        s.weight = weight;
        s.reps = reps;
        s.rir = rir;
        await saveWorkout(wo);
        closeSheet();
        render();
      },
      del: async (el) => {
        if (!arm(el)) return;
        wo.sets = wo.sets.filter((x) => x.id !== id);
        delete S.entry[s.ex];
        S.askedFinish = allDone(wo);
        await saveWorkout(wo);
        closeSheet();
        render();
      },
      cancel: () => closeSheet(),
    },
  });
}

// ---------------------------------------------------------------- Verlauf einer Übung

const HIST_MAX = 20; // so viele Einheiten zeigen Kurven und Liste höchstens
const HIST_W = 340;  // Breite der Kurven in SVG-Einheiten

// Alle Trainings, in denen die Übung (nach Namen) vorkam, älteste zuerst.
// top = bester Satz: der schwerste, bei gleichem Gewicht der mit den meisten Wiederholungen.
function historyOf(name) {
  const out = [];
  for (const w of S.workouts) {
    const sets = w.sets.filter((x) => x.name === name);
    if (!sets.length) continue;
    const top = sets.reduce((a, x) => {
      const wa = a.weight ?? -Infinity;
      const wx = x.weight ?? -Infinity;
      return wx > wa || (wx === wa && x.reps > a.reps) ? x : a;
    });
    out.push({ w, sets, top });
  }
  return out.sort((a, b) => byDate(a.w, b.w));
}

// Runde Achsenwerte, die lo und hi einschließen (etwa drei Schritte). mult: erlaubte Schrittweiten je Zehnerpotenz
function niceTicks(lo, hi, minStep, mult) {
  if (hi - lo < minStep) {
    lo -= minStep;
    hi += minStep;
  }
  const raw = (hi - lo) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(minStep, mult.map((m) => m * mag).find((v) => v >= raw - 1e-9));
  const t = [];
  for (let v = Math.floor(lo / step + 1e-9) * step; v < hi + step - 1e-9; v += step) t.push(Math.round(v * 1000) / 1000);
  return t;
}

// Datum mit Jahr, wenn es nicht das laufende ist: "21.12." bzw. "21.12.25"
const dmy = (d) => dm(d) + (d.slice(0, 4) !== today().slice(0, 4) ? d.slice(2, 4) : '');

// Lage der Einheiten auf der Zeitachse von 0 bis 1 (nach Datum, damit Lücken sichtbar bleiben)
function timePos(dates) {
  const t = dates.map((d) => parseYmd(d).getTime());
  const span = t[t.length - 1] - t[0];
  return t.map((v, k) => (span > 0 ? (v - t[0]) / span : t.length > 1 ? k / (t.length - 1) : 0.5));
}

// Beschriftungen auswählen, die sich waagerecht nicht überlappen. order: Reihenfolge nach Wichtigkeit
function pickLabels(xs, texts, order, charW) {
  const got = [];
  for (const k of order) {
    const half = (texts[k].length * charW) / 2 + 3;
    if (got.every((g) => Math.abs(xs[k] - g.x) >= half + g.half)) got.push({ k, x: xs[k], half });
  }
  return got.map((g) => g.k);
}

// Diagramm einer Reihe als SVG: Zeitachse mit Datum je Einheit, Wert direkt am Punkt (Farben: style.css, .hist-…).
// Zwei Messgrößen bekommen je ein eigenes Diagramm mit eigener Achse statt eines gemeinsamen mit zwei Skalen.
// dates, vals: Reihe; o.sel: gewählte Einheit (nur im Verlauf; ohne sel nicht bedienbar)
function histChart(title, dates, vals, o) {
  const n = vals.length;
  const live = o.sel != null;
  const dense = n > 25; // z. B. tägliche Wiegungen: nur der letzte Wert steht an der Linie
  const H = 158;
  const L = 36;   // Achse
  const X0 = 62;  // erster Punkt, eingerückt, damit sein Wert nicht auf der Achse steht
  const X1 = dense ? HIST_W - 60 : HIST_W - 30;
  const T = 30;
  const B = 28;
  const ticks = niceTicks(Math.min(...vals), Math.max(...vals), o.minStep, o.mult);
  const y0 = ticks[0];
  const y1 = ticks[ticks.length - 1];
  const r1 = (v) => Math.round(v * 10) / 10;
  const py = (v) => r1(T + (1 - (v - y0) / (y1 - y0)) * (H - T - B));
  const px = timePos(dates).map((f) => r1(X0 + f * (X1 - X0)));
  const P = vals.map((v, k) => [px[k], py(v)]);
  const z = n - 1;
  const all = vals.map((_, k) => k);
  const ft = o.fmt || fmt; // Zahl -> Text (Pace: Minuten und Sekunden)
  const vt = vals.map((v) => ft(v) + o.unit);
  const dt = dates.map(dmy);
  // Werte: zuletzt, zuerst, dann die Einheiten, in denen sich etwas geändert hat, dann der Rest
  const vk = dense ? [] : pickLabels(px, vt, [z, 0, ...all.filter((k) => k && vals[k] !== vals[k - 1]), ...all], 6.6);
  const dk = pickLabels(px, dt, [z, 0, ...all], 6.2);
  return `<figure class="hist-fig"><figcaption>${esc(title)}</figcaption>
    <svg class="hist-svg${dense ? ' dense' : ''}" viewBox="0 0 ${HIST_W} ${H}" role="img" ${live ? 'tabindex="0"' : ''} aria-label="${esc(o.a11y)}" data-xs="${px.join(',')}">
      ${ticks.map((t) => `<line class="hist-grid" x1="${L}" x2="${HIST_W - 4}" y1="${py(t)}" y2="${py(t)}"/><text class="hist-tick y" x="${L - 7}" y="${py(t) + 4}" text-anchor="end">${ft(t)}</text>`).join('')}
      <path class="hist-axis" d="M${L} ${T - 12}V${H - B}H${HIST_W - 4}"/>
      ${(dense ? dk : all).map((k) => `<line class="hist-axis" x1="${px[k]}" x2="${px[k]}" y1="${H - B}" y2="${H - B + 5}"/>`).join('')}
      ${dk.map((k) => `<text class="hist-tick x" x="${px[k]}" y="${H - 8}" text-anchor="middle">${esc(dt[k])}</text>`).join('')}
      ${live ? `<line class="hist-cross" x1="${px[o.sel]}" x2="${px[o.sel]}" y1="${T - 12}" y2="${H - B}"/>` : ''}
      <polyline class="hist-line" points="${P.map((q) => q.join(',')).join(' ')}"/>
      ${P.map((q, k) => `<circle class="hist-dot${(live ? k === o.sel : dense && k === z) ? ' on' : ''}" cx="${q[0]}" cy="${q[1]}" r="${live && k === o.sel ? 5.5 : 4}"/>`).join('')}
      ${dense
        ? `<text class="hist-end" x="${px[z] + 9}" y="${P[z][1] + 4}">${esc(vt[z])}</text>`
        : vk.map((k) => `<text class="hist-val${k === z ? ' hist-end' : ''}" x="${px[k]}" y="${P[k][1] - 11}" text-anchor="middle">${esc(vt[k])}</text>`).join('')}
    </svg></figure>`;
}

// ---------------------------------------------------------------- Gewichts-Diagramme im Training

// "+5 kg", "−1,5 kg" oder "unverändert"
function diffText(d, unit) {
  const v = Math.round(d * 100) / 100;
  return v === 0 ? 'unverändert' : `${v > 0 ? '+' : '−'}${fmt(Math.abs(v))}${unit}`;
}

// Diagramm mit Vergleich "erste Einheit → letzte Einheit"
function sparkBody(q, title) {
  const z = q.vals.length - 1;
  const v = (k) => `<b>${esc(fmt(q.vals[k]) + q.unit)}</b> <small>${dmy(q.dates[k])}</small>`;
  const kg = q.unit === ' kg';
  return `<span class="spark-row"><span>${z ? `${v(0)} → ` : ''}${v(z)}</span><small>${z ? esc(diffText(q.vals[z] - q.vals[0], q.unit)) : 'erste Einheit'}</small></span>
    ${histChart(title, q.dates, q.vals, { unit: kg ? ' kg' : '', minStep: q.minStep || 1, mult: kg ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10], a11y: `${title}: ${q.vals.map((x, k) => `${dmy(q.dates[k])} ${fmt(x)}`).slice(-HIST_MAX).join(', ')}` })}`;
}

// Körpergewicht (aus dem Ernährungs-Tab): Wiegungen der letzten 90 Tage
function bodySeries() {
  const from = addDays(today(), -90);
  const dates = Object.keys(S.days).filter((d) => d >= from && d <= today() && S.days[d].weight != null).sort();
  return { dates, vals: dates.map((d) => S.days[d].weight), unit: ' kg' };
}

// Karte im Tab „Verlauf“, ab zwei Wiegungen
function bodyCard() {
  const q = { ...bodySeries(), minStep: 0.5 };
  return q.vals.length < 2 ? '' : `<button class="spark-b" data-act="bodyHist"><span class="spark-n">Körpergewicht</span>${sparkBody(q, 'Morgengewicht in kg')}</button>`;
}

function openBodyHist() {
  const { dates, vals } = bodySeries();
  const n = vals.length;
  if (n < 2) return;
  const o = { from: dmy(dates[0]), to: dmy(dates[n - 1]) };
  const read = (k) => `${wdName(dates[k])} ${dmy(dates[k])} · ${fmt(vals[k], 1)} kg`;
  const tiles = [['Zuletzt', `${fmt(vals[n - 1], 1)} kg`, dmy(dates[n - 1])], ['Veränderung', diffText(vals[n - 1] - vals[0], ' kg'), `seit ${o.from}`], ['Wiegungen', String(n), 'letzte 90 Tage']];
  openSheet({
    hist: { n, sel: n - 1, read },
    html: () => `<h3>Körpergewicht</h3>
      <div class="hist-tiles">${tiles.map(([l, v, sub]) => `<div class="hist-tile"><small>${l}</small><b>${esc(v)}</b><span>${esc(sub)}</span></div>`).join('')}</div>
      <p class="hist-read" id="histRead" aria-live="polite">${esc(read(n - 1))}</p>
      ${histChart('Körpergewicht in kg', dates, vals, { sel: n - 1, unit: ' kg', minStep: 0.5, mult: [1, 2, 5, 10], a11y: `Körpergewicht, ${n} Wiegungen vom ${o.from} bis ${o.to}, zuletzt ${fmt(vals[n - 1], 1)} kg` })}
      <p class="mut small">Über die Kurve tippen oder ziehen zeigt die einzelne Wiegung.</p>
      <div class="hist-list"><div class="hist-h">Wiegungen</div>${dates.map((_, k) => n - 1 - k).map((k) => `<div><span>${wdName(dates[k])} ${dmy(dates[k])}</span><span>${fmt(vals[k], 1)} kg</span></div>`).join('')}</div>
      <div class="sheet-btns"><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: { cancel: () => closeSheet() },
  });
}

function openHistory(i) {
  const wo = S.wo;
  const base = wo.unit.uebungen[i];
  const name = exName(wo, i);
  showHistory(name, exNamed(base, name));
}

// Verlauf nach Übungsname; die Vorgabe dazu kommt aus der letzten Einheit mit dieser Übung
function openHistoryOf(name) {
  const l = historyOf(name).pop();
  if (l) showHistory(name, exNamed(l.w.unit.uebungen[l.sets[0].ex], name));
}

function showHistory(name, ex) {
  const all = historyOf(name);
  const rows = all.slice(-HIST_MAX);
  const n = rows.length;
  if (!n) return toast('Noch kein Eintrag für diese Übung');
  const hasW = all.some((r) => r.top.weight != null);
  const read = (k) => `${wdName(rows[k].w.date)} ${dmy(rows[k].w.date)} · ${fmtSets(rows[k].sets, ex, true)}${fmtRir(rows[k].sets)}`;

  // Bestwerte über alle Einheiten
  const bestW = hasW ? all.reduce((a, r) => (r.top.weight > a.top.weight || (r.top.weight === a.top.weight && r.top.reps > a.top.reps) ? r : a)) : null;
  let bestR = null;
  for (const r of all) for (const x of r.sets) if (!bestR || x.reps > bestR.x.reps || (x.reps === bestR.x.reps && (x.weight ?? 0) > (bestR.x.weight ?? 0))) bestR = { r, x };
  const tiles = [
    bestW ? ['Höchstes Gewicht', fmtW(bestW.top.weight, ex, true), `× ${bestW.top.reps} · ${dmy(bestW.w.date)}`] : null,
    ['Meiste Wdh.', String(bestR.x.reps), `${hasW ? `${bestR.x.weight == null ? 'ohne Gewicht' : `bei ${fmtW(bestR.x.weight, ex)}`} · ` : ''}${dmy(bestR.r.w.date)}`],
    ['Einheiten', String(all.length), `seit ${dmy(all[0].w.date)}`],
  ].filter(Boolean);

  const dates = rows.map((r) => r.w.date);
  const wTitle = ex.koerpergewicht ? 'Zusatzgewicht' : ex.kurzhantel ? 'Gewicht je Hand' : 'Gewicht';
  const era = n > 1 ? `${n} Einheiten vom ${dmy(dates[0])} bis ${dmy(dates[n - 1])}` : `eine Einheit am ${dmy(dates[0])}`;
  const charts =
    (hasW
      ? histChart(`${wTitle} · bester Satz`, dates, rows.map((r) => r.top.weight ?? 0), { sel: n - 1, unit: ' kg', minStep: 1, mult: [1, 2, 2.5, 5, 10], a11y: `${wTitle} im besten Satz, ${era}, zuletzt ${fmt(rows[n - 1].top.weight ?? 0)} kg` })
      : '') +
    histChart(`Wiederholungen · ${hasW ? 'bester Satz' : 'bester Satz der Einheit'}`, dates, rows.map((r) => r.top.reps), { sel: n - 1, unit: '', minStep: 1, mult: [1, 2, 5, 10], a11y: `Wiederholungen im besten Satz, ${era}, zuletzt ${rows[n - 1].top.reps}` }) +
    `<p class="mut small">${hasW ? 'Bester Satz = schwerster Satz der Einheit. ' : ''}${n > 1 ? 'Über ein Diagramm tippen oder ziehen zeigt die Einheit.' : 'Ab der zweiten Einheit entsteht eine Linie.'}</p>`;

  openSheet({
    hist: { n, sel: n - 1, read },
    html: () => `<h3>Verlauf</h3>
      <p class="mut">${esc(name)}</p>
      <div class="hist-tiles">${tiles.map(([l, v, sub]) => `<div class="hist-tile"><small>${l}</small><b>${esc(v)}</b><span>${esc(sub)}</span></div>`).join('')}</div>
      ${n > 1 ? `<p class="hist-read" id="histRead" aria-live="polite">${esc(read(n - 1))}</p>` : ''}
      ${charts}
      <div class="hist-list"><div class="hist-h">${all.length > n ? `Letzte ${n} Einheiten` : n === 1 ? 'Einheit' : 'Alle Einheiten'}</div>
        ${rows.map((_, k) => n - 1 - k).map((k) => `<div><span>${wdName(rows[k].w.date)} ${dmy(rows[k].w.date)}</span><span>${esc(fmtSets(rows[k].sets, ex, true) + fmtRir(rows[k].sets))}</span></div>`).join('')}
      </div>
      <div class="sheet-btns"><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: { cancel: () => closeSheet() },
  });
}

// Einheit k im Verlauf wählen: Fadenkreuz und Punkt in beiden Kurven, Text darüber
function histSelect(k) {
  const h = sheetCtx && sheetCtx.hist;
  if (!h || k < 0 || k >= h.n || k === h.sel) return;
  h.sel = k;
  for (const svg of document.querySelectorAll('#sheet .hist-svg[tabindex]')) {
    const x = svg.dataset.xs.split(',')[k];
    const cross = svg.querySelector('.hist-cross');
    cross.setAttribute('x1', x);
    cross.setAttribute('x2', x);
    svg.querySelectorAll('.hist-dot').forEach((c, j) => {
      c.classList.toggle('on', j === k);
      c.setAttribute('r', j === k ? 5.5 : 4);
    });
  }
  const out = $('#histRead');
  if (out) out.textContent = h.read(k);
}

// Tippen, Ziehen oder Zeigen über einer Kurve wählt die nächstgelegene Einheit; Pfeiltasten gehen eine weiter
function histPoint(e) {
  const svg = sheetCtx && sheetCtx.hist && e.target.closest ? e.target.closest('.hist-svg[tabindex]') : null;
  if (!svg) return;
  const r = svg.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * HIST_W;
  const xs = svg.dataset.xs.split(',').map(Number);
  let best = 0;
  xs.forEach((v, k) => { if (Math.abs(v - x) < Math.abs(xs[best] - x)) best = k; });
  histSelect(best);
}
document.addEventListener('pointerdown', histPoint);
document.addEventListener('pointermove', histPoint);
document.addEventListener('keydown', (e) => {
  const h = sheetCtx && sheetCtx.hist;
  if (!h || !e.target.classList || !e.target.classList.contains('hist-svg')) return;
  if (e.key === 'ArrowLeft') histSelect(h.sel - 1);
  else if (e.key === 'ArrowRight') histSelect(h.sel + 1);
  else return;
  e.preventDefault();
});

// ---------------------------------------------------------------- Erklärung RIR

function openRirHelp(i) {
  const ex = S.wo.unit.uebungen[i];
  openSheet({
    html: () => `<h3>Was bedeutet RIR?</h3>
      <p><b>Reps in Reserve</b>, also Wiederholungen in Reserve: wie viele saubere Wiederholungen du am Ende des Satzes noch geschafft hättest.</p>
      <ul class="help-list">
        <li><b>0</b><span>keine einzige mehr</span></li>
        <li><b>1–2</b><span>ein bis zwei wären noch gegangen</span></li>
        <li><b>4+</b><span>noch viel Luft</span></li>
      </ul>
      <p class="mut">${ex.rir
        ? `Vorgabe für diese Übung: RIR ${esc(ex.rir)}. Wähle das Gewicht so, dass im Bereich von ${range(ex)} Wiederholungen am Ende noch etwa so viele drin wären.`
        : 'Steht in der Vorgabe ein RIR-Wert, wählst du das Gewicht so, dass am Ende des Satzes noch etwa so viele Wiederholungen drin wären.'}</p>
      <p class="mut small">Die Angabe ist freiwillig. Sie steht später im Check-in.</p>
      <div class="sheet-btns"><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: { cancel: () => closeSheet() },
  });
}

// Muskeln und Kurzanleitung zur Übung (Texte aus fig/fig-text.js und fig/fig-guide.js)
const GUIDE_PARTS = [['prep', 'Vorbereitung'], ['focus', 'Darauf achten'], ['avoid', 'Auf keinen Fall']];
const guideHtml = (t) => `${GUIDE_PARTS.map(([k, title]) => `<section class="fig-g ${k}"><h4>${title}</h4><ul>${t.guide[k].map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')}
      <p class="mut small">Allgemeine Technik-Hinweise. Bei Schmerzen abbrechen.</p>`;
async function openGuide(id, name) {
  let t = null;
  try { t = await figText(id); } catch {}
  if (!t) return toast('Anleitung gerade nicht verfügbar');
  openSheet({
    html: () => `<h3>${esc(name)}</h3>
      <div class="fig-musc">
        <div><i class="fig-dot prim"></i><span><b>Zielmuskel:</b> ${esc(t.primText)}</span></div>
        <div><i class="fig-dot sec"></i><span><b>Hilfsmuskel:</b> ${esc(t.secText)}</span></div>
      </div>
      ${guideHtml(t)}
      <div class="sheet-btns"><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: { cancel: () => closeSheet() },
  });
}

// ---------------------------------------------------------------- Gewichtsvorschlag, Notiz, Aufwärmen

function adviceHtml(ex, sets) {
  const a = suggestWeight(ex, sets);
  if (!a) {
    const top = sets.length >= ex.saetze && sets.every((x) => x.reps >= ex.wdhMax);
    return top ? '<div class="ex-up">Letztes Mal überall das obere Ende geschafft: jetzt mehr Wiederholungen oder Zusatzgewicht</div>' : '';
  }
  const why = {
    up: `letztes Mal in allen Sätzen ${ex.wdhMax} Wdh. geschafft`,
    hold: ex.leicht ? 'leichte Woche: nicht steigern, lieber etwas weniger' : `steigern, bis alle Sätze ${ex.wdhMax} Wdh. haben`,
    down: `letztes Mal in allen Sätzen unter ${ex.wdhMin} Wdh.`,
  }[a.why];
  return `<div class="ex-up ${a.why}"><b>Heute ${esc(fmtW(a.w, ex, true))}</b><span>${why}</span></div>`;
}

const saveLib = () => db.kvSet('lib', S.lib);

function openNote(i) {
  const name = exName(S.wo, i);
  openSheet({
    html: () => `<h3>Notiz</h3><p class="mut">${esc(name)} · steht bei jedem Training mit dieser Übung wieder da</p>
      <label class="fl">Notiz<textarea id="exNoteIn" rows="3" maxlength="300" placeholder="z. B. Sitz auf Stufe 4">${esc(S.lib.notes[name] || '')}</textarea></label>
      <div class="sheet-btns"><button class="btn primary big" data-act="save">Speichern</button><button class="btn big" data-act="cancel">Abbrechen</button></div>`,
    acts: {
      save: async () => {
        const v = $('#exNoteIn').value.trim();
        if (v) S.lib.notes[name] = v;
        else delete S.lib.notes[name];
        await saveLib();
        closeSheet();
        render();
      },
      cancel: () => closeSheet(),
    },
  });
}

function openWarmup(i) {
  const name = exName(S.wo, i);
  const ex = exOf(S.wo, i);
  const w = num(entryFor(i).weight);
  if (w == null || w <= 0) return toast('Erst das Arbeitsgewicht eintragen');
  const rows = warmups(ex, libFind(name, S.lib.own), w);
  openSheet({
    html: () => `<h3>Aufwärmsätze</h3><p class="mut">${esc(name)} · Arbeitsgewicht ${esc(fmtW(w, ex, true))}</p>
      ${rows.length
        ? `<div class="warm">${rows.map((r, k) => `<div><span>${k + 1}</span><b>${esc(fmtW(r.w, ex, true))} × ${r.reps}</b><small>${r.bar ? 'leere Stange' : `${Math.round((r.w / w) * 100)} %`}</small></div>`).join('')}</div>`
        : '<p>Bei diesem Gewicht reicht ein leichter Satz zum Reinkommen.</p>'}
      <p class="mut small">Vorschlag zur Orientierung. Kurz pausieren, nie bis ans Limit gehen. Aufwärmsätze trägst du nicht ein, sie zählen nicht als Arbeitssätze.</p>
      <div class="sheet-btns"><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: { cancel: () => closeSheet() },
  });
}

// ---------------------------------------------------------------- Übungsbibliothek

const libAll = () => LIB.concat(S.lib.own);

function libRow(x, act) {
  const f = figFor(x.name);
  return `<button class="lib-b" data-act="${act}" data-n="${esc(x.name)}" data-g="${esc(x.g)}" data-q="${esc(libKey(`${x.name} ${x.g}`))}">
    ${f ? `<img class="ex-thumb" src="${esc(f.thumb)}" alt="" width="46" height="46" loading="lazy" decoding="async">` : '<span class="ex-thumb lib-no" aria-hidden="true">–</span>'}
    <span class="lib-n"><b>${esc(x.name)}</b><small>${esc(x.g)}${S.lib.own.includes(x) ? ' · eigene' : ''}</small></span></button>`;
}

// pick: null (nur ansehen) oder { i, perm } – dann wählt „Diese Übung nehmen" die Übung für die Karte i
function openLibrary(pick) {
  let g = pick ? (libFind(exName(S.wo, pick.i), S.lib.own) || {}).g || '' : '';
  let q = '';
  const filter = () => {
    let n = 0;
    document.querySelectorAll('#sheet .lib-b').forEach((b) => {
      b.hidden = !!((g && b.dataset.g !== g) || (q && !b.dataset.q.includes(q)));
      if (!b.hidden) n++;
    });
    $('#libNone').hidden = n > 0;
    document.querySelectorAll('#sheet .chip').forEach((c) => c.classList.toggle('on', c.dataset.g === g));
  };
  openSheet({
    html: () => `<h3>Übungsbibliothek</h3><p class="mut">${LIB.length} Übungen mit 3D-Figur und Anleitung${S.lib.own.length ? `, ${S.lib.own.length} eigene` : ''}</p>
      <input id="libQ" type="search" placeholder="Suchen" autocomplete="off" data-in="q" aria-label="Übung suchen">
      <div class="chips">${['', ...GROUPS].map((x) => `<button class="chip" data-act="grp" data-g="${x}">${x || 'Alle'}</button>`).join('')}</div>
      <div class="lib-list">${libAll().slice().sort((a, b) => GROUPS.indexOf(a.g) - GROUPS.indexOf(b.g)).map((x) => libRow(x, 'item')).join('')}</div>
      <p class="mut" id="libNone" hidden>Nichts gefunden.</p>
      <div class="sheet-btns"><button class="btn big" data-act="add">+ Eigene Übung</button><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: {
      grp: (el) => { g = el.dataset.g; filter(); },
      item: (el) => openLibItem(el.dataset.n, pick),
      add: () => openOwn($('#libQ').value.trim(), g, () => openLibrary(pick)),
      cancel: () => closeSheet(),
    },
    ins: { q: (el) => { q = libKey(el.value); filter(); } },
  });
  filter();
}

async function openLibItem(name, pick) {
  const x = libFind(name, S.lib.own);
  const f = figFor(name);
  let t = null;
  if (f) try { t = await figText(f.id); } catch {}
  const own = S.lib.own.includes(x);
  openSheet({
    html: () => `<h3>${esc(name)}</h3>
      ${f ? `<div class="ex-anim"><div class="fig-stage" data-fig="${esc(f.id)}"><img class="fig-poster" src="${esc(f.thumb)}" alt="Ausführung: ${esc(name)}" width="360" height="360"></div></div>` : ''}
      <div class="fig-musc"><div><i class="fig-dot prim"></i><span><b>Zielmuskel:</b> ${esc(t ? t.primText : x.g)}</span></div>
      ${t || x.h.length ? `<div><i class="fig-dot sec"></i><span><b>Hilfsmuskel:</b> ${esc(t ? t.secText : x.h.join(', '))}</span></div>` : ''}</div>
      ${t ? guideHtml(t) : '<p class="mut">Für diese Übung gibt es noch keine Figur und keine Anleitung.</p>'}
      ${S.lib.notes[name] ? `<p><b>Notiz:</b> ${esc(S.lib.notes[name])}</p>` : ''}
      <div class="sheet-btns">${pick ? '<button class="btn primary big" data-act="take">Diese Übung nehmen</button>' : ''}
        ${own ? '<button class="btn big" data-act="edit">Bearbeiten</button><button class="link danger" data-act="del">Aus der Sammlung löschen</button>' : ''}
        <button class="btn big" data-act="back">Zurück</button></div>`,
    acts: {
      take: () => applySwap(pick.i, name, pick.perm),
      edit: () => openOwn(name, x.g, () => openLibrary(pick), x),
      del: async () => {
        S.lib.own = S.lib.own.filter((y) => y !== x);
        await saveLib();
        toast('Gelöscht. Eingetragene Trainings bleiben erhalten.');
        openLibrary(pick);
      },
      back: () => openLibrary(pick),
    },
  });
}

// Eigene Übung anlegen oder (old) ändern; danach done()
function openOwn(name, g, done, old) {
  openSheet({
    html: () => `<h3>${old ? 'Übung bearbeiten' : 'Eigene Übung'}</h3>
      <label class="fl">Name<input id="ownN" maxlength="80" autocomplete="off" value="${esc(name || '')}" ${old ? 'disabled' : ''}></label>
      <label class="fl">Zielmuskel<select id="ownG"><option value="">Bitte wählen</option>${GROUPS.map((x) => `<option ${x === g ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="fl">Gewicht<select id="ownW">${[['', 'Maschine, Kabel oder Langhantel'], ['kh', 'Kurzhanteln (Gewicht je Hand)'], ['bw', 'Körpergewicht']].map(([v, l]) => `<option value="${v}" ${old && ((v === 'kh' && old.kh) || (v === 'bw' && old.bw)) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="sheet-btns"><button class="btn primary big" data-act="save">Speichern</button><button class="btn big" data-act="cancel">Abbrechen</button></div>`,
    acts: {
      save: async () => {
        const n = old ? old.name : $('#ownN').value.trim();
        const gg = $('#ownG').value;
        const w = $('#ownW').value;
        if (!n) return toast('Bitte einen Namen eingeben');
        if (!gg) return toast('Bitte den Zielmuskel wählen');
        if (!old && libFind(n, S.lib.own)) return toast('Diese Übung gibt es schon');
        const rec = { name: n, g: gg, h: old ? old.h : [], kh: w === 'kh', bw: w === 'bw' };
        S.lib.own = S.lib.own.filter((y) => y !== old).concat(rec);
        await saveLib();
        render();
        done(n);
      },
      cancel: () => closeSheet(),
    },
  });
}

// ---------------------------------------------------------------- Übung tauschen

// Platz der Übung i im aktuellen Plan (null, wenn der Plan inzwischen anders aussieht)
function planSlot(i) {
  const wo = S.wo;
  const u = S.plan.einheiten.find((x) => x.id === wo.unitId);
  if (!u) return null;
  const same = (x) => x && (x.name === wo.unit.uebungen[i].name || x.name === exName(wo, i));
  const j = same(u.uebungen[i]) ? i : u.uebungen.findIndex(same);
  return j < 0 ? null : { u, j };
}

async function applySwap(i, name, perm) {
  const wo = S.wo;
  const ex = wo.unit.uebungen[i];
  if (perm) {
    const p = planSlot(i);
    if (!p) return toast('Diese Übung steht nicht mehr im Plan');
    const old = p.u.uebungen[p.j];
    if (old.name !== name) {
      const n = { ...exNamed(old, name), name };
      for (const f of ['kurzhantel', 'koerpergewicht', 'proSeite']) if (!n[f]) delete n[f];
      delete n.hinweis; // galt der bisherigen Übung
      n.alternativen = [...new Set([old.name, ...(old.alternativen || [])])].filter((x) => x !== name);
      p.u.uebungen[p.j] = n;
      await db.kvSet('plan', S.plan);
    }
  }
  wo.swaps = wo.swaps || {};
  if (name === ex.name) delete wo.swaps[i];
  else wo.swaps[i] = name;
  delete S.entry[i];
  if (!wo._draft) await saveWorkout(wo);
  closeSheet();
  render();
  toast(perm ? `${name} steht jetzt im Plan` : `Heute: ${name}`);
}

function openSwap(i) {
  const wo = S.wo;
  const ex = wo.unit.uebungen[i];
  const cur = exName(wo, i);
  const canPerm = !!planSlot(i);
  let perm = false;
  const l = libFind(ex.name, S.lib.own) || libFind(cur, S.lib.own);
  const inUnit = new Set(wo.unit.uebungen.map((_, k) => exName(wo, k)));
  const first = [...new Set([ex.name, ...(ex.alternativen || [])])].filter((x) => x !== cur);
  // gleicher Zielmuskel; Übungen mit Figur zuerst, schon im Training enthaltene nicht
  const more = l
    ? libAll().filter((x) => x.g === l.g && x.name !== cur && !first.includes(x.name) && !inUnit.has(x.name))
        .sort((a, b) => (figFor(b.name) ? 1 : 0) - (figFor(a.name) ? 1 : 0)).slice(0, 6)
    : [];
  const row = (n) => libRow(libFind(n, S.lib.own) || { name: n, g: n === ex.name ? 'laut Plan' : 'Alternative', h: [] }, 'pick');
  openSheet({
    html: () => `<h3>Übung tauschen</h3>
      <p class="mut">Aktuell: <b>${esc(cur)}</b>. Sätze, Wiederholungen und Pause bleiben wie geplant.</p>
      ${canPerm ? `<div class="seg seg2" role="group" aria-label="Wie lange tauschen"><button class="${perm ? '' : 'on ja'}" data-act="perm" data-v="">Nur heute</button><button class="${perm ? 'on ja' : ''}" data-act="perm" data-v="1">Dauerhaft im Plan</button></div>` : ''}
      ${first.length ? `<div class="recent-h">Laut Plan</div><div class="lib-list">${first.map(row).join('')}</div>` : ''}
      ${more.length ? `<div class="recent-h">Gleicher Zielmuskel: ${esc(l.g)}</div><div class="lib-list">${more.map((x) => libRow(x, 'pick')).join('')}</div>` : ''}
      <div class="sheet-btns">
        <button class="btn big" data-act="all">Alle Übungen ansehen</button>
        <button class="btn big" data-act="own">+ Eigene Übung</button>
        <button class="btn big" data-act="cancel">Abbrechen</button>
      </div>`,
    acts: {
      perm: (el) => { perm = !!el.dataset.v; redrawSheet(); },
      pick: (el) => applySwap(i, el.dataset.n, perm),
      all: () => openLibrary({ i, perm }),
      own: () => openOwn('', l ? l.g : '', (n) => applySwap(i, n, perm)),
      cancel: () => closeSheet(),
    },
  });
}

// ---------------------------------------------------------------- Sätze pro Muskelgruppe und Woche

// Zielmuskel zählt 1 Satz, Hilfsmuskel einen halben
function addSets(sum, l, n) {
  sum[l.g] = (sum[l.g] || 0) + n;
  for (const h of l.h || []) sum[h] = (sum[h] || 0) + n / 2;
}

function openMuscles() {
  const wos = weekWorkouts(S.weekStart);
  const done = {};
  const plan = {};
  const unknown = {};
  for (const w of wos) for (const x of w.sets) {
    const l = libFind(x.name, S.lib.own);
    if (l) addSets(done, l, 1);
    else unknown[x.name] = (unknown[x.name] || 0) + 1;
  }
  for (const u of unitsOf(S.plan, S.weekStart)) if (u.tag || u.pflicht) for (const x of u.uebungen) {
    const l = libFind(x.name, S.lib.own);
    if (l) addSets(plan, l, x.saetze);
  }
  const max = Math.max(10, ...GROUPS.map((g) => Math.max(done[g] || 0, plan[g] || 0)));
  const pc = (v) => Math.round((v / max) * 1000) / 10;
  const opt = unitsOf(S.plan, S.weekStart).filter((u) => !u.pflicht && u.tag).map((u) => u.name);
  const names = Object.keys(unknown);
  openSheet({
    html: () => `<h3>Sätze pro Muskelgruppe</h3>
      <p class="mut">Woche ${dm(S.weekStart)}–${dm(addDays(S.weekStart, 6))} · erledigt / geplant</p>
      <div class="mus">${GROUPS.map((g) => {
        const d = done[g] || 0;
        const p = plan[g] || 0;
        return `<div class="mus-r"><span>${g}</span><b>${fmt(d)}<small> / ${fmt(p)}</small></b>
          <svg class="mus-bar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="p" width="${pc(p)}" height="10"/><rect class="d" width="${pc(d)}" height="10"/></svg>
          ${p < 10 && g !== 'Adduktoren' ? '<small class="mus-low">unter 10 geplant</small>' : ''}</div>`;
      }).join('')}</div>
      <div class="mus-leg"><span><i class="d"></i>erledigt</span><span><i class="p"></i>geplant</span></div>
      ${names.length ? `<div class="recent-h">Noch keinem Muskel zugeordnet</div>${names.map((n) => `<button class="lib-b" data-act="assign" data-n="${esc(n)}"><span class="lib-n"><b>${esc(n)}</b><small>${unknown[n]} ${unknown[n] === 1 ? 'Satz' : 'Sätze'} · antippen zum Zuordnen</small></span></button>`).join('')}` : ''}
      <p class="mut small">Der Zielmuskel zählt je Satz 1, ein Hilfsmuskel ½. Etwa 10 Sätze pro Muskel und Woche sind eine grobe Orientierung für Muskelaufbau, kein Muss.${opt.length ? ` Geplant enthält auch das optionale Training (${esc(opt.join(', '))}).` : ''}</p>
      <div class="sheet-btns"><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: { assign: (el) => openOwn(el.dataset.n, '', openMuscles), cancel: () => closeSheet() },
  });
}

function openEditDuration() {
  const wo = S.wo;
  openSheet({
    html: () => `<h3>Dauer ändern</h3>
      <label class="fl">Dauer in Minuten<input id="durMin" inputmode="numeric" value="${wo.durationSec != null ? Math.round(wo.durationSec / 60) : ''}"></label>
      <div class="sheet-btns"><button class="btn primary big" data-act="save">Speichern</button><button class="btn big" data-act="cancel">Abbrechen</button></div>`,
    acts: {
      save: async () => {
        const m = num($('#durMin').value);
        wo.durationSec = m != null && m > 0 ? Math.round(m * 60) : null;
        await saveWorkout(wo);
        closeSheet();
        render();
      },
      cancel: () => closeSheet(),
    },
  });
}

// ----- Läufe

function viewRuns() {
  const t = today();
  const runs = weekRuns(S.weekStart);
  const isRunDay = (i) => S.plan.lauftage.includes(WD[i]);
  const strip = dayStrip((d, i) => ({ tag: isRunDay(i) ? 'Lauf' : '', done: runs.some((r) => r.date === d), act: 'runDay' }), false);
  const rows = weekDays(S.weekStart)
    .map((d, i) => {
      const list = runs.filter((r) => r.date === d);
      const plan = S.plan.laeufe.find((l) => l.datum === d);
      if (!isRunDay(i) && !list.length && !plan) return '';
      return `<div class="card run-day">
        <div class="rd-head"><b>${WD[i]}, ${dm(d)}</b>${d === t ? '<span class="pill">Heute</span>' : ''}${isRunDay(i) ? '<span class="pill mute">Lauftag</span>' : ''}</div>
        ${plan ? `<p class="plan-run"><b>Geplant: ${esc(plan.titel)}</b>${esc(plan.inhalt)}</p>` : ''}
        ${list.map(runCard).join('') || `<button class="btn ghost" data-act="runDay" data-date="${d}">+ Lauf eintragen</button>`}
      </div>`;
    })
    .join('');
  return `${readyBanner()}${strip}${rows}<button class="btn primary big" data-act="addRun">Lauf hinzufügen</button>`;
}

function runCard(r) {
  const k = r.images.length;
  return `<button class="run" data-act="editRun" data-id="${r.id}">
    ${k ? `<div class="thumbs">${r.images.map(thumbHtml).join('')}</div>` : ''}
    ${r.km || r.sec
      ? `<div class="run-num">${[[r.km ? fmt(r.km) : '', 'km'], [r.sec ? mmss(r.sec) : '', r.sec >= 3600 ? 'Std.' : 'Min.'], [pace(r) ? mmss(pace(r)) : '', 'min/km'], [r.hr || '', 'Ø Puls']].filter((x) => x[0]).map(([v, l]) => `<span><b>${v}</b><small>${l}</small></span>`).join('')}</div>`
      : ''}
    <div class="run-meta">${r.feel ? `<span class="pill">Gefühl ${r.feel}/10</span>` : ''}${k ? `<span>${k} Screenshot${k === 1 ? '' : 's'}</span>` : ''}<span class="edit">Bearbeiten</span></div>
    ${r.note ? `<p>${esc(r.note)}</p>` : ''}</button>`;
}

// "5,2 km in 31:20 (6:02 min/km), Puls Ø 145, max. 160"; leer, wenn keine Zahlen eingetragen sind
function runText(r) {
  const p = pace(r);
  const a = [r.km ? `${fmt(r.km)} km` : '', r.sec ? `${mmss(r.sec)}${r.sec >= 3600 ? ' Std.' : ' min'}` : ''].filter(Boolean).join(' in ') + (p ? ` (${paceText(p)})` : '');
  const h = [r.hr ? `Ø ${r.hr}` : '', r.hrMax ? `max. ${r.hrMax}` : ''].filter(Boolean).join(', ');
  return [a, h ? `Puls ${h}` : ''].filter(Boolean).join(', ');
}
const sumKm = (runs) => Math.round(runs.reduce((a, r) => a + (r.km || 0), 0) * 100) / 100;

// Wochenkilometer: Diagramm der letzten acht Wochen (ab der ersten mit Kilometern)
function kmCard() {
  const first = S.runs.filter((r) => r.km && r.date <= today()).map((r) => r.date).sort()[0];
  if (!first) return '';
  const now = mondayOf(today());
  const weeks = Array.from({ length: 8 }, (_, k) => addDays(now, -7 * (7 - k))).filter((w) => w >= mondayOf(first));
  const vals = weeks.map((w) => sumKm(weekRuns(w)));
  const n = vals.length;
  return `<button class="spark-b" data-act="runHist"><span class="spark-n">Kilometer pro Woche</span>
    <span class="spark-row"><span><b>${fmt(vals[n - 1])} km</b> <small>diese Woche</small></span><small>${n > 1 ? `Vorwoche ${fmt(vals[n - 2])} km` : ''}</small></span>
    ${histChart('Kilometer · Datum = Montag', weeks, vals, { unit: '', minStep: 1, mult: [1, 2, 2.5, 5, 10], a11y: `Kilometer pro Woche: ${vals.map((v, k) => `ab ${dmy(weeks[k])} ${fmt(v)}`).join(', ')}` })}
    <small class="mut">Antippen zeigt Pace und Puls aller Läufe</small></button>`;
}

function openRunHist() {
  const all = S.runs.filter((r) => pace(r)).sort(byDate);
  const rows = all.slice(-HIST_MAX);
  const n = rows.length;
  if (!n) return toast('Dafür braucht mindestens ein Lauf Distanz und Zeit');
  const read = (k) => `${wdName(rows[k].date)} ${dmy(rows[k].date)} · ${runText(rows[k])}`;
  const far = S.runs.filter((r) => r.km).reduce((a, r) => (r.km > a.km ? r : a));
  const fast = all.reduce((a, r) => (pace(r) < pace(a) ? r : a));
  const tiles = [['Längster Lauf', `${fmt(far.km)} km`, dmy(far.date)], ['Schnellste Pace', mmss(pace(fast)), `${fmt(fast.km)} km · ${dmy(fast.date)}`], ['Gesamt', `${fmt(sumKm(S.runs))} km`, `${S.runs.filter((r) => r.km).length} Läufe`]];
  const hrs = rows.filter((r) => r.hr);
  const live = hrs.length === n; // nur dann passen die Punkte beider Kurven zueinander
  openSheet({
    hist: { n, sel: n - 1, read },
    html: () => `<h3>Lauf-Verlauf</h3>
      <div class="hist-tiles">${tiles.map(([l, v, sub]) => `<div class="hist-tile"><small>${l}</small><b>${esc(v)}</b><span>${esc(sub)}</span></div>`).join('')}</div>
      <p class="hist-read" id="histRead" aria-live="polite">${esc(read(n - 1))}</p>
      ${histChart('Pace in min/km · tiefer = schneller', rows.map((r) => r.date), rows.map((r) => Math.round(pace(r))), { sel: n - 1, unit: '', fmt: mmss, minStep: 15, mult: [1.5, 3, 6, 12], a11y: `Pace von ${n} Läufen, zuletzt ${paceText(pace(rows[n - 1]))}` })}
      ${hrs.length ? histChart('Durchschnittspuls', hrs.map((r) => r.date), hrs.map((r) => r.hr), { sel: live ? n - 1 : null, unit: '', minStep: 5, mult: [1, 2, 5, 10], a11y: `Durchschnittspuls von ${hrs.length} Läufen, zuletzt ${hrs[hrs.length - 1].hr}` }) : ''}
      <p class="mut small">Gleicher Puls bei schnellerer Pace spricht für bessere Ausdauer. Strecke, Wetter und Schlaf spielen mit hinein.</p>
      <div class="hist-list runs"><div class="hist-h">Läufe</div>${rows.map((_, k) => n - 1 - k).map((k) => `<div><span>${wdName(rows[k].date)} ${dmy(rows[k].date)}</span><span>${esc(runText(rows[k]))}</span></div>`).join('')}</div>
      <div class="sheet-btns"><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: { cancel: () => closeSheet() },
  });
}

function openRunSheet(run, date) {
  const isNew = !run;
  const d = isNew ? { id: uid(), date: date || today(), feel: null, note: '', images: [] } : clone(run);
  const added = [];
  let busy = false;
  // Eingaben als Text, damit beim Neuzeichnen nichts verloren geht
  const f = { km: fmt(d.km), time: d.sec ? mmss(d.sec) : '', hr: d.hr ? String(d.hr) : '', hrMax: d.hrMax ? String(d.hrMax) : '' };
  let paste = false;
  let pasted = '';
  const canRead = !!(navigator.clipboard && navigator.clipboard.readText);
  const paceLine = () => {
    const p = pace({ km: num(f.km), sec: parseTime(f.time) });
    return p ? `Pace: ${paceText(p)}` : f.time.trim() && !parseTime(f.time) ? 'Zeit bitte als Min:Sek, z. B. 35:20 (auch 35,20)' : 'Pace wird aus Distanz und Zeit berechnet';
  };
  const take = (text) => {
    if (!String(text || '').trim()) return toast('Bitte zuerst die Antwort von Claude einfügen');
    if (isPrompt(text)) return toast('Das ist noch der Prompt. Bitte die Antwort von Claude kopieren.');
    const r = parseRun(text);
    if (!r) return toast('Die Antwort war nicht lesbar. Bitte den ganzen Code-Block aus Claude kopieren.');
    if (r.run === false) return toast('Claude hat auf dem Screenshot keinen Lauf erkannt');
    if (r.km != null) f.km = fmt(r.km);
    if (r.sec != null) f.time = mmss(r.sec);
    if (r.hr != null) f.hr = String(r.hr);
    if (r.hrMax != null) f.hrMax = String(r.hrMax);
    paste = false;
    redrawSheet();
    toast('Werte übernommen – bitte kurz prüfen');
  };
  openSheet({
    html: () => `<h3>${isNew ? 'Lauf hinzufügen' : 'Lauf bearbeiten'}</h3>
      <label class="fl">Datum<input type="date" value="${d.date}" data-in="runDate"></label>
      <div class="grid2">
        <label class="fl">Distanz (km)<input data-in="rf" data-f="km" inputmode="decimal" autocomplete="off" placeholder="5,2" value="${esc(f.km)}"></label>
        <label class="fl">Zeit (Min:Sek)<input data-in="rf" data-f="time" inputmode="decimal" autocomplete="off" placeholder="35:20" value="${esc(f.time)}"></label>
        <label class="fl">Ø Puls<input data-in="rf" data-f="hr" inputmode="numeric" autocomplete="off" placeholder="optional" value="${esc(f.hr)}"></label>
        <label class="fl">Max. Puls<input data-in="rf" data-f="hrMax" inputmode="numeric" autocomplete="off" placeholder="optional" value="${esc(f.hrMax)}"></label>
      </div>
      <p class="mut small" id="runPace">${esc(paceLine())}</p>
      ${paste
        ? `<label class="fl">Antwort von Claude<textarea rows="4" data-in="runPaste" placeholder="Antwort hier einfügen" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(pasted)}</textarea></label>
          <div class="row">${canRead ? '<button class="btn" data-act="fromClip">Aus Zwischenablage</button>' : ''}<button class="btn" data-act="take">Übernehmen</button></div>`
        : `<div class="row"><a class="btn" href="${esc(claudeUrl(runPrompt()))}" target="_blank" rel="noopener" data-act="toClaude">Screenshot an Claude</a><button class="btn" data-act="paste">Antwort einfügen</button></div>`}
      <div class="fl">Screenshots (Zusammenfassung, Puls, Splits …)
        <div class="thumbs edit">
          ${d.images.map((im) => `<span class="th"><span data-act="viewImg" data-id="${im.id}">${thumbHtml(im)}</span><button data-act="rmImg" data-id="${im.id}" aria-label="Bild entfernen">×</button></span>`).join('')}
          <label class="th add"><input type="file" accept="image/*" multiple class="vh" data-in="runFiles">${busy ? '…' : '+'}</label>
        </div>
        ${busy ? '<small class="mut">Bilder werden gespeichert …</small>' : ''}
      </div>
      <div class="fl">Gefühl (optional)
        <div class="chips10">${Array.from({ length: 10 }, (_, k) => `<button class="${d.feel === k + 1 ? 'on' : ''}" data-act="feel" data-v="${k + 1}">${k + 1}</button>`).join('')}</div>
      </div>
      <label class="fl">Notiz (optional)<textarea rows="3" data-in="runNote" placeholder="z. B. Strecke, Wetter, wie es lief">${esc(d.note)}</textarea></label>
      <div class="sheet-btns">
        <button class="btn primary big" data-act="save">Speichern</button>
        ${isNew ? '' : '<button class="btn big danger" data-act="del">Lauf löschen</button>'}
        <button class="btn big" data-act="cancel">Abbrechen</button>
      </div>`,
    acts: {
      // Der Link öffnet Claude von selbst; der Prompt kommt zusätzlich in die Zwischenablage
      toClaude: () => {
        copyText(runPrompt()).then((ok) => toast(ok ? 'Prompt kopiert – in Claude den Screenshot anhängen' : 'Claude wird geöffnet'));
        setTimeout(() => { if (sheetCtx && sheetCtx.id === d.id && !paste) { paste = true; redrawSheet(); } }, 500);
      },
      paste: () => { paste = true; redrawSheet(); },
      fromClip: async () => {
        try {
          pasted = await navigator.clipboard.readText();
        } catch {
          return toast('Kein Zugriff auf die Zwischenablage. Bitte von Hand einfügen.');
        }
        take(pasted);
      },
      take: () => take(pasted),
      feel: (el) => {
        const v = Number(el.dataset.v);
        d.feel = d.feel === v ? null : v;
        redrawSheet();
      },
      viewImg: (el) => viewImage(el.dataset.id),
      rmImg: (el) => {
        d.images = d.images.filter((im) => im.id !== el.dataset.id);
        redrawSheet();
      },
      save: async () => {
        if (busy) return toast('Bilder werden noch gespeichert …');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return toast('Bitte ein Datum wählen');
        const v = { km: num(f.km), sec: parseTime(f.time), hr: num(f.hr), hrMax: num(f.hrMax) };
        const c = cleanRun(v);
        if (f.km.trim() && c.km == null) return toast('Bitte die Distanz in Kilometern eintragen, z. B. 5,2');
        if (f.time.trim() && c.sec == null) return toast('Bitte die Zeit als Min:Sek eintragen, z. B. 35:20');
        if ((f.hr.trim() && c.hr == null) || (f.hrMax.trim() && c.hrMax == null)) return toast('Bitte den Puls prüfen (30 bis 250)');
        if (c.hr && c.hrMax && c.hr > c.hrMax) return toast('Der Ø Puls ist höher als der maximale Puls');
        Object.assign(d, c);
        d.note = d.note.trim();
        const old = isNew ? [] : run.images.map((im) => im.id);
        const keep = new Set(d.images.map((im) => im.id));
        const idx = S.runs.findIndex((r) => r.id === d.id);
        if (idx >= 0) S.runs[idx] = d;
        else S.runs.push(d);
        await db.put('runs', d);
        for (const id of old.concat(added)) if (!keep.has(id)) await db.del('images', id);
        closeSheet('saved');
        render();
      },
      del: async (el) => {
        if (!arm(el)) return;
        S.runs = S.runs.filter((r) => r.id !== d.id);
        await db.del('runs', d.id);
        for (const id of new Set(run.images.map((im) => im.id).concat(added))) await db.del('images', id);
        closeSheet('saved');
        render();
      },
      cancel: () => closeSheet(),
    },
    ins: {
      runDate: (el) => { d.date = el.value; },
      rf: (el) => { f[el.dataset.f] = el.value; $('#runPace').textContent = paceLine(); },
      runPaste: (el) => { pasted = el.value; },
      runNote: (el) => { d.note = el.value; },
      runFiles: async (el, type) => {
        if (type !== 'change' || !el.files.length) return;
        busy = true;
        const files = Array.from(el.files);
        redrawSheet();
        try {
          const imgs = await storeImages(files);
          imgs.forEach((im) => { d.images.push(im); added.push(im.id); });
        } catch {
          toast('Bild konnte nicht gespeichert werden');
        }
        busy = false;
        if (sheetCtx && sheetCtx.id === d.id) redrawSheet();
      },
    },
    id: d.id,
    // Abbruch: neu hinzugefügte Bilder wieder entfernen
    onClose: (r) => { if (r !== 'saved') added.forEach((id) => db.del('images', id)); },
  });
}

// ----- Verlauf: alle Auswertungen an einer Stelle

const STATS = [['gym', 'Gym'], ['runs', 'Läufe'], ['body', 'Körper']];

function viewStats() {
  const seg = `<div class="seg seg3" role="group" aria-label="Bereich">${STATS.map(([k, l]) => `<button class="${S.stat === k ? 'on ja' : ''}" data-act="stat" data-v="${k}" aria-pressed="${S.stat === k}">${l}</button>`).join('')}</div>`;
  const empty = (t) => `<div class="card"><p class="mut">${t}</p></div>`;
  if (S.stat === 'runs') return seg + (kmCard() || empty('Sobald ein Lauf Kilometer hat, siehst du hier deine Wochenkilometer, Pace und Puls. Eintragen kannst du sie unter „Läufe“.'));
  if (S.stat === 'body') return seg + (bodyCard() || empty('Die Kurve erscheint ab zwei Wiegungen. Dein Morgengewicht trägst du unter „Ernährung“ ein.'));
  return `${seg}<button class="btn" data-act="muscles">Sätze pro Muskel, KW ${isoWeek(S.weekStart)}</button>${
    statExercises() || empty('Nach deinem ersten eingetragenen Satz steht hier jede Übung mit ihrem Verlauf.')}`;
}

// Alle eingetragenen Übungen nach Muskelgruppe, mit erstem und letztem Bestwert; antippen öffnet den Verlauf
function statExercises() {
  const names = [...new Set(S.workouts.flatMap((w) => w.sets.map((x) => x.name)))];
  const groups = new Map();
  for (const name of names) {
    const rows = historyOf(name);
    const a = rows[0].top;
    const z = rows[rows.length - 1].top;
    const n = rows.length;
    const kg = rows.some((r) => r.top.weight != null);
    const v = (x) => (kg ? x.weight ?? 0 : x.reps);
    const unit = kg ? ' kg' : ' Wdh.';
    const f = figFor(name);
    const g = (libFind(name, S.lib.own) || {}).g || 'Ohne Zuordnung';
    const html = `<button class="lib-b" data-act="exHist" data-n="${esc(name)}">
      ${f ? `<img class="ex-thumb" src="${esc(f.thumb)}" alt="" width="46" height="46" loading="lazy" decoding="async">` : '<span class="ex-thumb lib-no" aria-hidden="true">–</span>'}
      <span class="lib-n"><b>${esc(name)}</b><small>${n} ${n === 1 ? 'Einheit' : 'Einheiten'} · zuletzt ${dmy(rows[n - 1].w.date)}</small></span>
      <span class="recent-k">${esc(fmt(v(z)) + unit)}<small>${n > 1 ? esc(diffText(v(z) - v(a), unit)) : 'erste Einheit'}</small></span></button>`;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push({ name, html });
  }
  const pos = (g) => (GROUPS.includes(g) ? GROUPS.indexOf(g) : 99);
  return [...groups]
    .sort((x, y) => pos(x[0]) - pos(y[0]))
    .map(([g, l]) => `<div class="recent-h">${esc(g)}</div><div class="lib-list">${l.sort((x, y) => x.name.localeCompare(y.name, 'de')).map((x) => x.html).join('')}</div>`)
    .join('');
}

// ----- Ernährung & Gewicht

const PROTEIN = [['ja', 'ja'], ['teilweise', 'teilw.'], ['nein', 'nein']];
const MACROS = [['protein', 'Protein'], ['carbs', 'Kohlenhydrate'], ['fat', 'Fett']];
const CAT_ICON = {
  fruehstueck: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  mittag: '<path d="M7 3v18M4.500 3v5a2.500 2.500 0 0 0 5 0V3M17 21V3c-2.200 1.800-3.500 4.400-3.500 8H17"/>',
  abend: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
  snack: '<path d="M12 8c-2-2-7-1.500-7 4.500C5 17 8 21 10 21c1 0 1.200-.500 2-.500s1 .500 2 .500c2 0 5-4 5-8.500C19 6.500 14 6 12 8zM12 8c0-2 1-4 3-5"/>',
};
const ICON = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M6 12h12"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  star: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>',
};
const svg = (path, cls = '') => `<svg viewBox="0 0 24 24"${cls ? ` class="${cls}"` : ''} aria-hidden="true">${path}</svg>`;
const catName = (k) => MEAL_CATS.find((c) => c[0] === k)[1];
const dayName = (d) => (d === today() ? 'heute' : `am ${wdName(d)}, ${dm(d)}`);
const portionText = (f) => `${PORTIONS.find((p) => p[0] === f)[1]} ${f > 1 ? 'Portionen' : 'Portion'}`;
// Steht ein Nährwert nicht bei jeder Mahlzeit, ist die Summe nur eine Untergrenze
const atLeast = (tot, k) => (tot.part[k] ? '≥ ' : '');
const gram = (v) => `${Math.round(v)} g`;

// Balken als SVG (feste Stile im HTML lässt die Sicherheitsregel der Seite nicht zu): Teile [Klasse, Anteil 0–1]
function barSvg(parts) {
  let x = 0;
  const rects = parts.map(([cls, q]) => {
    const w = Math.max(0, Math.min(100 - x, q * 100));
    const r = `<rect class="${cls}" x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="10"/>`;
    x += w;
    return r;
  });
  return `<svg class="fbar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">${rects.join('')}</svg>`;
}

function ringHtml(tot) {
  const goal = S.food.goals.kcal;
  const over = goal != null && tot.kcal > goal;
  const q = goal ? Math.min(1, tot.kcal / goal) : 0;
  const c = 2 * Math.PI * 62;
  const big = goal == null ? tot.kcal : Math.abs(goal - tot.kcal);
  return `<div class="ring ${over ? 'over' : ''}"><svg viewBox="0 0 148 148" aria-hidden="true"><circle class="ring-b" cx="74" cy="74" r="62"/>${
    q > 0 ? `<circle class="ring-f" cx="74" cy="74" r="62" stroke-dasharray="${(c * q).toFixed(1)} ${(c + 1).toFixed(1)}" transform="rotate(-90 74 74)"/>` : ''
  }</svg><div><b>${kc(big)}</b><small>${goal == null ? 'kcal gegessen' : over ? 'kcal drüber' : 'kcal übrig'}</small></div></div>`;
}

function foodDayHtml(d) {
  const r = S.days[d] || {};
  const meals = r.meals || [];
  const imgs = r.images || [];
  const g = S.food.goals;
  const any = GOALS.some(([k]) => g[k] != null);
  const tot = sumMeals(meals) || { kcal: 0, protein: 0, carbs: 0, fat: 0, part: {}, est: false };

  const bars = MACROS.map(([k, l]) => {
    const v = tot[k] ?? 0; // null: bei keiner Mahlzeit angegeben
    return `<div class="mb"><div><span>${l}</span><span><b>${tot[k] == null ? '–' : atLeast(tot, k) + Math.round(v)}</b>${g[k] != null ? ` / ${g[k]}` : ''} g</span></div>${g[k] != null ? barSvg([[`f-${k}`, v / g[k]]]) : ''}</div>`;
  }).join('');
  const hero = `<section class="card hero">${ringHtml(tot)}<div class="mbs">${bars}
      <button class="goal-b" data-act="openGoals">${g.kcal != null ? `${tot.est ? 'ca. ' : ''}${kc(tot.kcal)} von ${kc(g.kcal)} kcal` : any ? 'Ziele ändern' : 'Tagesziele festlegen'}</button></div></section>`;

  let pm = '';
  if (g.meals != null && g.mealP != null) {
    const n = proteinMeals(meals, g.mealP);
    const left = g.protein != null ? Math.round(g.protein - (tot.protein ?? 0)) : null;
    pm = `<section class="card pm"><div><b>${n} von ${g.meals} Protein-Mahlzeiten</b><small>je mindestens ${g.mealP} g${left == null ? '' : left > 0 ? ` · noch ${left} g ${dayName(d)}` : ' · Protein-Ziel erreicht'}</small></div>
      <span class="dots" aria-hidden="true">${Array.from({ length: g.meals }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></section>`;
  }

  const list = MEAL_CATS.map(([k, name]) => {
    const ms = meals.filter((m) => mealCat(m) === k);
    const s = sumMeals(ms);
    const good = s && g.mealP != null && proteinMeals(ms, g.mealP) > 0;
    const info = `<span class="cat-i">${svg(CAT_ICON[k])}</span><span class="cat-n"><b>${name}</b><small>${s ? esc(ms.map((m) => m.name).join(', ')) : 'noch nichts eingetragen'}</small></span>${
      s ? `<span class="cat-k"><b>${kc(s.kcal)}</b>${s.protein != null ? `<small class="${good ? 'good' : ''}">${atLeast(s, 'protein')}${gram(s.protein)} Protein</small>` : '<small>kcal</small>'}</span>` : ''}`;
    return `<div class="cat"><button class="cat-b" data-act="${s ? 'openCat' : 'addMeal'}" data-date="${d}" data-cat="${k}">${info}</button>
      <button class="plus" data-act="addMeal" data-date="${d}" data-cat="${k}" aria-label="${name}: Mahlzeit hinzufügen">${svg(ICON.plus)}</button></div>`;
  }).join('');

  const auto = r.protein ? null : proteinAuto(sumMeals(meals), g);
  return `${hero}${pm}<section class="cats">${list}</section>
    <section class="minis">
      <label class="card mini"><small>Morgengewicht</small><span class="food-w"><input inputmode="decimal" autocomplete="off" placeholder="–" value="${r.weight != null ? fmt(r.weight, 1) : ''}" data-in="weight" data-date="${d}" aria-label="Morgengewicht ${wdName(d)} in kg"><span>kg</span></span></label>
      <button class="card mini kr ${r.kreatin ? 'on' : ''}" data-act="kreatin" data-date="${d}" aria-pressed="${!!r.kreatin}"><span><small>Kreatin</small><b>${r.kreatin ? 'genommen' : 'noch offen'}</b></span><i>${svg(ICON.check)}</i></button>
    </section>
    <section class="card more">
      <div class="more-h"><b>Protein-Ziel erreicht?</b>${auto ? '<small>automatisch</small>' : ''}</div>
      <div class="seg" role="group" aria-label="Protein-Ziel erreicht">
        ${PROTEIN.map(([v, l]) => `<button class="${r.protein === v ? `on ${v}` : auto === v ? `auto ${v}` : ''}" data-act="protein" data-date="${d}" data-v="${v}" aria-pressed="${(r.protein || auto) === v}">${l}</button>`).join('')}
      </div>
      <div class="food-bot">
        <label class="btn ghost sm"><input type="file" accept="image/*" multiple class="vh" data-in="foodFiles" data-date="${d}">Foto${imgs.length ? ` (${imgs.length})` : ''}</label>
        <input class="food-note" placeholder="Notiz zum Tag" autocomplete="off" value="${esc(r.note || '')}" data-in="foodNote" data-date="${d}" aria-label="Notiz ${wdName(d)}">
      </div>
      ${imgs.length ? `<div class="thumbs">${imgs.map((im) => `<span data-act="foodImg" data-date="${d}" data-id="${im.id}">${thumbHtml(im)}</span>`).join('')}</div>` : ''}
    </section>`;
}

// Kalorien der sieben Tage als Säulen, Ziel als gestrichelte Linie
function kcalChart(days) {
  const goal = S.food.goals.kcal;
  const t = today();
  const vals = days.map((d) => dayTotals(d)?.kcal ?? null);
  const H = 104;
  const max = Math.max(goal || 0, ...vals.map((v) => v || 0), 1) * 1.08;
  const y = (v) => H - (v / max) * H;
  const cols = vals.map((v, i) => {
    if (v == null) return '';
    const h = Math.max(2, H - y(v));
    const x = i * 47 + 6.5;
    return `<g data-act="foodDay" data-date="${days[i]}"><rect class="kcol ${days[i] === t ? 'now' : ''}" x="${x}" y="${(H - h).toFixed(1)}" width="35" height="${h.toFixed(1)}" rx="5"/><text class="${h > 18 ? 'in' : ''}" x="${x + 17.5}" y="${(h > 18 ? H - h + 13 : H - h - 4).toFixed(1)}" text-anchor="middle">${kc(v)}</text></g>`;
  }).join('');
  const a11y = days.map((d, i) => `${WD[i]} ${vals[i] == null ? 'nichts erfasst' : `${kc(vals[i])} kcal`}`).join(', ');
  return `<svg class="kchart" viewBox="0 0 329 ${H + 1}" role="img" aria-label="Kalorien pro Tag: ${a11y}${goal ? `, Ziel ${kc(goal)} kcal` : ''}"><path class="kbase" d="M0 ${H + 0.5}H329"/>${cols}${goal ? `<path class="kgoal" d="M0 ${y(goal).toFixed(1)}H329"/>` : ''}</svg>
    <div class="kdays">${days.map((d, i) => `<button class="${d === t ? 'on' : ''}" data-act="foodDay" data-date="${d}" aria-label="${WD[i]}, ${dm(d)} öffnen">${WD[i]}</button>`).join('')}</div>`;
}

// Gewicht der 14 Tage bis end: Wiegungen, Trend und Veränderung pro Woche (erst ab genug Wiegungen)
function weight14(end) {
  const pts = Array.from({ length: 14 }, (_, i) => [i, S.days[addDays(end, i - 13)]?.weight ?? null]).filter((p) => p[1] != null);
  const tr = pts.length >= 4 ? trend(pts) : null;
  const solid = tr && pts.length >= 7 && pts[pts.length - 1][0] - pts[0][0] >= 9;
  return { pts, tr, perWeek: solid ? Math.round(tr.k * 70) / 10 : null };
}

function weightChart({ pts, tr }, end) {
  const vals = pts.map((p) => p[1]);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  const pad2 = Math.max(0, (1 - (hi - lo)) / 2); // mindestens 1 kg hoch, damit normale Schwankungen nicht dramatisch aussehen
  lo -= pad2;
  hi += pad2;
  const X = (i) => 40 + (i / 13) * 282;
  const Y = (v) => 62 - ((v - lo) / (hi - lo)) * 52;
  const a = pts[0][0];
  const b = pts[pts.length - 1][0];
  return `<svg class="wchart" viewBox="0 0 329 72" role="img" aria-label="Morgengewicht der letzten 14 Tage, zuletzt ${fmt(vals[vals.length - 1], 1)} kg">
      <path class="hist-grid" d="M34 10H329M34 62H329"/><text x="0" y="14">${fmt(hi, 1)}</text><text x="0" y="66">${fmt(lo, 1)}</text>
      ${pts.map(([i, v]) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="2.8"/>`).join('')}
      ${tr ? `<path class="wtrend" d="M${X(a).toFixed(1)} ${Y(tr.at(a)).toFixed(1)}L${X(b).toFixed(1)} ${Y(tr.at(b)).toFixed(1)}"/>` : ''}</svg>
    <div class="wx"><span>${dm(addDays(end, -13))}</span><span>Punkte: Morgengewicht${tr ? ' · Linie: Trend' : ''}</span><span>${dm(end)}</span></div>`;
}

const signed = (v, dec) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt(Math.abs(v), dec)}`;
const KCAL_TOL = 200; // so weit dürfen die Kalorien vom Ziel abweichen und gelten noch als "im Ziel"

function foodWeekHtml(ws) {
  const t = today();
  const g = S.food.goals;
  const days = weekDays(ws);
  const end = addDays(ws, 6) < t ? addDays(ws, 6) : t;

  // Der laufende Tag zählt erst ab morgen in den Schnitt – außer er ist der einzige
  const logged = days.filter((d) => d <= t && dayTotals(d));
  const past = logged.filter((d) => d < t);
  const use = past.length ? past : logged;
  const tots = use.map(dayTotals);
  const avg = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const withP = tots.filter((x) => x.protein != null);
  const hit = g.kcal != null ? tots.filter((x) => Math.abs(x.kcal - g.kcal) <= KCAL_TOL).length : null;
  const tiles = [
    ['Ø Kalorien', tots.length ? kc(avg(tots.map((x) => x.kcal))) : '–'],
    ['Ø Protein', withP.length ? gram(avg(withP.map((x) => x.protein))) : '–'],
    hit == null ? ['Erfasst', `${tots.length} ${tots.length === 1 ? 'Tag' : 'Tage'}`] : ['Im Ziel', tots.length ? `${hit} von ${tots.length}` : '–'],
  ];
  const hints = [
    g.kcal != null ? `Gestrichelt: dein Ziel von ${kc(g.kcal)} kcal. „Im Ziel“ heißt höchstens ${KCAL_TOL} kcal daneben.` : '',
    past.length && logged.length > past.length ? 'Heute läuft noch und zählt nicht in den Schnitt.' : '',
    tots.some((x) => x.est) ? 'Werte aus Fotos sind geschätzt.' : '',
  ].filter(Boolean).join(' ');

  const w = weekAvg(ws);
  const pw = weekAvg(addDays(ws, -7));
  const w14 = weight14(end);
  const flat = w14.perWeek != null && Math.abs(w14.perWeek) < 0.2;
  const pill = w14.perWeek == null ? '' : `<span class="pill ${flat ? '' : 'mute'}">${flat ? 'stabil' : `${signed(w14.perWeek, 1)} kg/Woche`}</span>`;
  const wsub = w ? `${w.n} von 7 Tagen${pw ? ` · Vorwoche ${fmt(pw.avg, 1)} (${signed(Math.round((w.avg - pw.avg) * 10) / 10, 1)})` : ''}` : 'noch kein Gewicht eingetragen';

  // Gewichtstrend und gegessene Kalorien zusammen: nur mit genug vollständig wirkenden Tagen
  let sum = '';
  const full = Array.from({ length: 14 }, (_, i) => addDays(end, i - 13))
    .filter((d) => d < t)
    .map(dayTotals)
    .filter((x) => x && (g.kcal == null || x.kcal >= g.kcal * 0.7));
  if (w14.perWeek != null && full.length >= 7) {
    const k = Math.round(avg(full.map((x) => x.kcal)) / 50) * 50;
    sum = `<section class="card sum"><b>Gewicht ${flat ? 'stabil' : w14.perWeek > 0 ? 'steigt' : 'sinkt'} bei rund ${kc(k)} kcal</b>
      <p>${dm(addDays(end, -13))}–${dm(end)}: ${signed(w14.perWeek, 1)} kg pro Woche, Mahlzeiten an ${full.length} Tagen erfasst.</p></section>`;
  }

  const until = days.filter((d) => d <= t);
  const kr = until.filter((d) => S.days[d]?.kreatin).length;
  return `<section class="card"><div class="tiles3">${tiles.map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>
      ${logged.length || days.some(dayTotals) ? kcalChart(days) : '<p class="mut">In dieser Woche sind noch keine Mahlzeiten eingetragen.</p>'}
      ${hints && logged.length ? `<p class="mut small">${hints}</p>` : ''}</section>
    <section class="card"><div class="wh"><div><small>Ø Gewicht</small><b>${w ? `${fmt(w.avg, 1)} kg` : '–'}</b><span>${wsub}</span></div>${pill}</div>
      ${w14.pts.length >= 2 ? weightChart(w14, end) : ''}</section>
    ${sum}
    <section class="card"><div class="more-h"><b>Kreatin</b><small>${until.length ? `${kr} von ${until.length} ${until.length === 1 ? 'Tag' : 'Tagen'}` : ''}</small></div>
      <div class="krs">${days.map((d, i) => `<button class="${S.days[d]?.kreatin ? 'on' : ''}" data-act="kreatin" data-date="${d}" aria-pressed="${!!S.days[d]?.kreatin}" aria-label="Kreatin ${WD[i]}" ${d > t ? 'disabled' : ''}><i>${svg(ICON.check)}</i>${WD[i]}</button>`).join('')}</div></section>`;
}

function viewFood() {
  const d = S.selDay;
  const t = today();
  const wk = S.foodView === 'week';
  const goal = S.food.goals.kcal;
  const strip = `<div class="strip fstrip">${weekDays(S.weekStart).map((x, i) => {
    const tot = dayTotals(x);
    return `<button class="day ${x === t ? 'today' : ''} ${x === d ? 'sel' : ''}" data-act="selDay" data-date="${x}" aria-pressed="${x === d}"><span class="wd">${WD[i]}</span><span class="dn">${parseYmd(x).getDate()}</span>${barSvg([['f-protein', tot ? (goal ? tot.kcal / goal : 1) : 0]])}</button>`;
  }).join('')}</div>`;
  return `${readyBanner()}<div class="sw" role="group" aria-label="Ansicht">
      <button class="${wk ? '' : 'on'}" data-act="foodView" data-v="day" aria-pressed="${!wk}">${d === t ? 'Heute' : `${wdName(d)}, ${dm(d)}`}</button>
      <button class="${wk ? 'on' : ''}" data-act="foodView" data-v="week" aria-pressed="${wk}">Woche</button></div>
    ${wk ? foodWeekHtml(S.weekStart) : strip + foodDayHtml(d)}`;
}

// Tagesziele eintragen oder ändern. Sie liegen nur auf diesem Gerät (und im Backup).
function openGoals() {
  const v = Object.fromEntries(GOALS.map(([k]) => [k, S.food.goals[k] == null ? '' : String(S.food.goals[k])]));
  const field = ([k, l, u]) => `<label class="fl">${l} (${u})<input data-in="goal" data-f="${k}" inputmode="numeric" autocomplete="off" placeholder="kein Ziel" value="${esc(v[k])}"></label>`;
  openSheet({
    html: () => `<h3>Tagesziele</h3>
      <p class="mut">Leere Felder heißen: kein Ziel. Die Werte bleiben auf diesem Gerät.</p>
      <div class="grid2">${GOALS.slice(0, 4).map(field).join('')}</div>
      <p class="mut small">Protein auf Mahlzeiten verteilen, z. B. 3 Mahlzeiten mit je mindestens 30 g:</p>
      <div class="grid2">${GOALS.slice(4).map(field).join('')}</div>
      <div class="sheet-btns"><button class="btn primary big" data-act="save">Speichern</button><button class="btn big" data-act="cancel">Abbrechen</button></div>`,
    acts: {
      save: async () => {
        const goals = {};
        for (const [k, l, u, lo, hi] of GOALS) {
          const raw = v[k].trim();
          const n = raw === '' ? null : kcalNum(raw);
          if (raw !== '' && (n == null || n < lo || n > hi)) return toast(`${l}: bitte ${kc(lo)} bis ${kc(hi)}${u === 'pro Tag' ? '' : ` ${u}`} eintragen`);
          goals[k] = n == null ? null : Math.round(n);
        }
        if ((goals.meals == null) !== (goals.mealP == null)) return toast('Bitte Anzahl und Protein je Mahlzeit zusammen eintragen');
        if (!(await saveFood({ ...S.food, goals }))) return;
        closeSheet();
        render();
        toast('Tagesziele gespeichert');
      },
      cancel: () => closeSheet(),
    },
    ins: { goal: (el) => { v[el.dataset.f] = el.value; } },
  });
}

// Alle Einträge einer Mahlzeit (z. B. Snack) zum Bearbeiten
function openCat(date, cat) {
  const list = (S.days[date]?.meals || []).filter((m) => mealCat(m) === cat);
  if (list.length === 1) return openMealSheet(date, list[0]);
  openSheet({
    html: () => `<h3>${catName(cat)}</h3><p class="mut">${wdName(date)}, ${dm(date)} · Antippen zum Bearbeiten</p>
      <div class="meals">${list.map((m) => mealRow(m)).join('')}</div>
      <div class="sheet-btns"><button class="btn primary big" data-act="add">Mahlzeit hinzufügen</button><button class="btn big" data-act="toMenu">Als Menü speichern</button><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: {
      editMeal: (el) => {
        const m = list.find((x) => x.id === el.dataset.id);
        if (m) openMealSheet(date, m);
      },
      add: () => openMealSheet(date, null, cat),
      toMenu: () => openMealSheet(date, null, cat, list),
      cancel: () => closeSheet(),
    },
  });
}

function mealRow(m) {
  const sub = [m.portion ? portionText(portionOf(m)) : '', m.source === 'foto' ? 'geschätzt' : '', m.protein != null ? `${fmt(m.protein)} g Protein` : ''].filter(Boolean).join(' · ');
  return `<button class="meal" data-act="editMeal" data-id="${esc(m.id)}">
    <span class="meal-n"><b>${esc(m.name)}</b>${sub ? `<small>${sub}</small>` : ''}</span>
    <span class="meal-k">${kc(m.kcal)} kcal</span></button>`;
}

// ----- Mahlzeiten: Schätzung über die Claude-App (Prompt hinüber, Antwort zurück) oder von Hand

// Ohne meal: neue Mahlzeit (über Claude oder von Hand). Mit meal: bearbeiten oder löschen.
// Zuletzt eingetragene Mahlzeiten zum schnellen Wiederholen: jede (nach Namen) nur einmal, neueste zuerst
function recentMeals(max) {
  const all = Object.values(S.days).flatMap((d) => d.meals || []);
  all.sort((a, b) => b.ts - a.ts);
  const seen = new Set();
  const out = [];
  for (const x of all) {
    const key = x.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(x);
    if (out.length >= max) break;
  }
  return out;
}

// from: Einträge, aus denen gleich ein neues Menü entstehen soll
function openMealSheet(date, meal, cat, from) {
  const isNew = !meal;
  const recent = isNew ? recentMeals(8) : [];
  const wasFav = meal ? favOf(meal.name) : null;
  const mf = (v) => (v == null ? '' : fmt(v));
  const m = isNew
    ? { name: '', kcal: '', protein: '', carbs: '', fat: '', note: '', cat: cat || catByTime(Date.now()) }
    : { name: meal.name, kcal: String(meal.kcal), protein: mf(meal.protein), carbs: mf(meal.carbs), fat: mf(meal.fat), note: meal.note || '', cat: mealCat(meal) };
  let mode = isNew ? 'pick' : 'form'; // pick | portion | fav | menu | menuEdit | paste | form
  // Liste in „pick“: fav | menu | recent. Gibt es für diese Mahlzeit schon ein Menü, steht es gleich da.
  let tab = S.food.menus.some((x) => x.cat === m.cat) ? 'menu' : S.food.favs.length ? 'fav' : S.food.menus.length ? 'menu' : 'recent';
  let all = false;                    // alle Favoriten zeigen, nicht nur die ersten
  let sel = null;                     // gewähltes Gericht für „portion“, Werte für eine Portion
  let factor = 1;
  let fv = null;                      // Eingaben beim Ändern eines Favoriten
  let menu = null;                    // gewähltes Menü für „menu“
  let mv = null;                      // Eingaben für „menuEdit“: { id (null = neu), name, cat, items }
  let favOn = !!wasFav;               // Haken „Als Favorit“ im Formular
  let est = isNew ? null : meal;      // Schätzung: Spanne, Sicherheit, Bestandteile
  let fresh = false;                  // gerade aus einer eingefügten Antwort übernommen
  let hint = '';
  let pasted = '';
  let saving = false;
  const canRead = !!(navigator.clipboard && navigator.clipboard.readText);

  const dayLine = `${wdName(date)}, ${dm(date)}${date === today() ? ' · Heute' : ''}`;

  const show = (md) => {
    mode = md;
    if (sheetCtx !== ctx) return;
    redrawSheet();
    $('#sheet').scrollTop = 0;
  };

  // Link zu Claude mit vorbereitetem Prompt. Beim Antippen wird die Adresse mit dem aktuellen Hinweis neu gesetzt.
  const claudeLink = (cls, label, sub) =>
    `<a class="btn ${cls}" href="${esc(claudeUrl(buildPrompt(hint)))}" target="_blank" rel="noopener" data-act="toClaude">${label}${sub ? `<small>${sub}</small>` : ''}</a>`;

  // Eingefügte Antwort aus dem Chat prüfen und ins Formular übernehmen
  const take = (text) => {
    if (!String(text || '').trim()) return toast('Bitte zuerst die Antwort von Claude einfügen');
    if (isPrompt(text)) return toast('Das ist noch der Prompt. Bitte die Antwort von Claude kopieren.');
    const r = parseAnswer(text);
    if (!r) return toast('Die Antwort war nicht lesbar. Bitte den ganzen Code-Block aus Claude kopieren.');
    if (!r.food) return toast(r.note ? `Kein Essen erkannt: ${r.note}` : 'Claude hat auf dem Foto kein Essen erkannt');
    est = r;
    fresh = true;
    Object.assign(m, { name: r.name, kcal: String(r.kcal), protein: mf(r.protein), carbs: mf(r.carbs), fat: mf(r.fat), note: r.note });
    show('form');
  };

  const estHtml = () => {
    const rng = est && est.min != null && est.max != null ? `${kc(est.min)}–${kc(est.max)} kcal` : '';
    const conf = est && est.conf ? `Sicherheit: ${esc(est.conf)}` : '';
    const items = (est && est.items) || [];
    if (!rng && !conf && !items.length) return '';
    return `<div class="est">
        <div class="est-t"><small>Schätzung von Claude</small>${rng ? `<b>${rng}</b>` : ''}${conf ? `<span>${conf}</span>` : ''}</div>
      </div>
      ${items.length
        ? `<ul class="items">${items.map((x) => `<li><span>${esc(x.name)}</span><span>${x.g != null ? `${kc(x.g)} g` : ''}</span><span>${x.kcal != null ? `${kc(x.kcal)} kcal` : ''}</span></li>`).join('')}</ul>`
        : ''}`;
  };

  const formHtml = () =>
    `<h3>${fresh ? 'Schätzung prüfen' : isNew ? 'Mahlzeit eintragen' : 'Mahlzeit bearbeiten'}</h3>
      <p class="mut">${dayLine}${fresh ? ' · Werte sind geschätzt, du kannst sie anpassen' : ''}</p>
      ${estHtml()}
      <div class="fl">Mahlzeit
        <div class="seg seg4" role="group" aria-label="Art der Mahlzeit">
          ${MEAL_CATS.map(([k, , short]) => `<button type="button" class="${m.cat === k ? 'on' : ''}" data-act="cat" data-v="${k}" aria-pressed="${m.cat === k}">${short}</button>`).join('')}
        </div>
      </div>
      <label class="fl">Name<input data-in="mf" data-f="name" value="${esc(m.name)}" placeholder="z. B. Hähnchen mit Reis" autocomplete="off" maxlength="120"></label>
      <div class="grid2">
        <label class="fl">Kalorien (kcal)<input data-in="mf" data-f="kcal" inputmode="numeric" autocomplete="off" value="${esc(m.kcal)}"></label>
        ${MACROS.map(([f, l]) => `<label class="fl">${l} (g)<input data-in="mf" data-f="${f}" inputmode="decimal" autocomplete="off" placeholder="optional" value="${esc(m[f])}"></label>`).join('')}
      </div>
      <label class="chk"><input type="checkbox" data-in="favOn" ${favOn ? 'checked' : ''}><span>Als Favorit merken</span></label>
      <label class="fl">${est && est.source !== 'manuell' ? 'Notiz · größte Unsicherheit der Schätzung' : 'Notiz (optional)'}<textarea rows="2" data-in="mf" data-f="note" maxlength="500">${esc(m.note)}</textarea></label>
      <div class="sheet-btns">
        <button class="btn primary big" data-act="save">Speichern</button>
        ${fresh ? '<button class="btn big" data-act="paste">Andere Antwort einfügen</button>' : ''}
        ${isNew ? '' : '<button class="btn big danger" data-act="del">Mahlzeit löschen</button>'}
        <button class="btn big" data-act="cancel">${fresh ? 'Verwerfen' : 'Abbrechen'}</button>
      </div>`;

  // Eine oder mehrere Mahlzeiten (Menü) zusammen eintragen: entweder alle oder keine
  const insert = async (...outs) => {
    if (saving) return false; // doppelter Tipp
    saving = true;
    const r = dayRec(date);
    const before = r.meals;
    try {
      r.meals = [...before, ...outs];
      await saveDay(date);
    } catch {
      // z. B. Speicher voll: nichts halb übernehmen, das Sheet bleibt offen
      r.meals = before;
      saving = false;
      toast(outs.length > 1 ? 'Menü konnte nicht gespeichert werden' : 'Mahlzeit konnte nicht gespeichert werden');
      return false;
    }
    closeSheet();
    render();
    return true;
  };
  const portioned = (base, f) => {
    const out = { note: '', ...scaleMeal(clone(base), f), id: uid(), ts: Date.now(), cat: m.cat };
    if (f !== 1) out.portion = f;
    return out;
  };
  const addDish = async (base, f) => {
    const out = portioned(base, f);
    if (await insert(out)) toast(`${out.name} eingetragen${f === 1 ? '' : ` (${portionText(f)})`}`);
  };
  // ----- Menüs: mehrere Gerichte, die zusammen eingetragen werden
  const menuOuts = (x) => x.items.map((it) => portioned(it, portionOf(it)));
  const addMenu = async (x) => {
    const outs = menuOuts(x);
    if (await insert(...outs)) toast(`${x.name} eingetragen (${nDishes(outs.length)})`);
  };
  const nDishes = (n) => `${n} ${n === 1 ? 'Gericht' : 'Gerichte'}`;
  const menus = () => [...S.food.menus].sort((a, b) => (b.cat === m.cat) - (a.cat === m.cat) || a.name.localeCompare(b.name, 'de'));
  const menuSum = (x) => sumMeals(x.items.map(menuItem));
  const kcalP = (t) => `<span class="cat-k"><b>${kc(t.kcal)} kcal</b>${t.protein != null ? `<small>${atLeast(t, 'protein')}${gram(t.protein)} Protein</small>` : ''}</span>`;
  // Gericht für ein Menü übernehmen: nur die Nährwerte für 1 Portion, die Portion steht daneben
  const asItem = (x) => {
    const b = onePortion(x);
    const out = { name: b.name, kcal: b.kcal, source: b.source };
    for (const [k] of MACROS) out[k] = b[k] ?? null;
    if (portionOf(x) !== 1) out.portion = portionOf(x);
    return out;
  };
  // Auswahl beim Zusammenstellen: Favoriten, dann zuletzt Gegessenes, jedes Gericht nur einmal
  const choices = () => [
    ...[...S.food.favs].sort((a, b) => (b.cat === m.cat) - (a.cat === m.cat) || a.name.localeCompare(b.name, 'de')),
    ...recent.filter((x) => !favOf(x.name)).map(onePortion),
  ];

  const menuListHtml = () => {
    const list = menus();
    return `${list.length
      ? `<div class="dishes">${list.map((x) => `<div class="dish"><button class="dish-b" data-act="menu" data-id="${esc(x.id)}"><span class="cat-n"><b>${esc(x.name)}</b><small>${esc(x.items.map((it) => it.name).join(', '))}</small></span>${kcalP(menuSum(x))}</button>
          <button class="plus" data-act="menuQuick" data-id="${esc(x.id)}" aria-label="${esc(x.name)}: alles eintragen">${svg(ICON.plus)}</button></div>`).join('')}</div>
        <p class="mut small">Plus trägt alle Gerichte des Menüs sofort ein. Auf den Namen tippen, um es anzusehen oder zu ändern.</p>`
      : '<p class="mut">Ein Menü trägt mehrere Gerichte auf einmal ein, z. B. dein ganzes Frühstück.</p>'}
      <button class="btn big" data-act="menuNew">Neues Menü zusammenstellen</button>`;
  };

  const menuHtml = () => {
    const outs = menu.items.map(menuItem);
    const t = sumMeals(outs);
    return `<h3>${esc(menu.name)}</h3>
      <p class="mut">${catName(m.cat)} · ${dayLine}</p>
      <div class="dishes">${outs.map((x) => `<div class="dish flat"><span class="cat-n"><b>${esc(x.name)}</b><small>${portionText(portionOf(x))}</small></span>${kcalP(sumMeals([x]))}</div>`).join('')}</div>
      <div class="pv"><b>${kc(t.kcal)}</b><span>kcal</span></div>
      ${macroRow(t)}
      ${afterHtml(outs)}
      <div class="sheet-btns">
        <button class="btn primary big" data-act="addMenu">Alles eintragen</button>
        <button class="btn big" data-act="menuEdit">Menü ändern</button>
        <button class="btn big" data-act="pick">Zurück</button>
      </div>`;
  };

  const menuEditHtml = () => {
    const list = choices();
    const shown = all ? list : list.slice(0, 8);
    const t = sumMeals(mv.items.map(menuItem));
    return `<h3>${mv.id ? 'Menü ändern' : 'Neues Menü'}</h3>
      <label class="fl">Name<input data-in="mn" value="${esc(mv.name)}" placeholder="z. B. Mein Frühstück" autocomplete="off" maxlength="60"></label>
      <div class="fl">Steht oben bei
        <div class="seg seg4" role="group" aria-label="Mahlzeit">${MEAL_CATS.map(([k, , short]) => `<button type="button" class="${mv.cat === k ? 'on' : ''}" data-act="menuCat" data-v="${k}" aria-pressed="${mv.cat === k}">${short}</button>`).join('')}</div>
      </div>
      <div class="more-h"><b>Im Menü</b><small>${t ? `${kc(t.kcal)} kcal${t.protein != null ? ` · ${atLeast(t, 'protein')}${gram(t.protein)} Protein` : ''}` : ''}</small></div>
      ${mv.items.length
        ? `<div class="dishes">${mv.items.map((x, i) => `<div class="dish flat"><span class="cat-n"><b>${esc(x.name)}</b><small>${kc(menuItem(x).kcal)} kcal</small></span>
            <button class="pbtn" data-act="menuPortion" data-i="${i}" aria-label="${esc(x.name)}: ${portionText(portionOf(x))}, antippen zum Ändern">${PORTIONS.find(([f]) => f === portionOf(x))[1]}×</button>
            <button class="ic" data-act="menuDrop" data-i="${i}" aria-label="${esc(x.name)} entfernen">${svg(ICON.minus)}</button></div>`).join('')}</div>
          <p class="mut small">Auf 1× tippen, um die Portion zu ändern.</p>`
        : '<p class="mut">Noch leer. Füge unten Gerichte hinzu.</p>'}
      <b>Hinzufügen</b>
      ${list.length
        ? `<div class="dishes">${shown.map((x) => `<div class="dish flat"><span class="cat-n"><b>${esc(x.name)}</b><small>${kc(x.kcal)} kcal${x.protein != null ? ` · ${gram(x.protein)} Protein` : ''}</small></span>
            <button class="plus" data-act="menuPut" data-id="${esc(x.id)}" aria-label="${esc(x.name)} ins Menü">${svg(ICON.plus)}</button></div>`).join('')}</div>
          ${shown.length < list.length ? `<button class="link" data-act="all">Alle ${list.length} Gerichte zeigen</button>` : ''}`
        : ''}
      <p class="mut small">Hier stehen deine Favoriten und zuletzt gegessene Gerichte. Fehlt eines, trag es zuerst einmal als Mahlzeit ein.</p>
      <div class="sheet-btns">
        <button class="btn primary big" data-act="menuSave">Menü speichern</button>
        ${mv.id ? '<button class="btn big danger" data-act="menuDel">Menü löschen</button>' : ''}
        <button class="btn big" data-act="menuBack">${from ? 'Abbrechen' : 'Zurück'}</button>
      </div>`;
  };

  // Liste in „pick“: Favoriten (passende Art zuerst) oder zuletzt Gegessenes, immer auf eine Portion gerechnet
  const dishes = () =>
    tab === 'fav'
      ? [...S.food.favs].sort((a, b) => (b.cat === m.cat) - (a.cat === m.cat) || a.name.localeCompare(b.name, 'de'))
      : recent.map(onePortion);
  const dish = (id) => dishes().find((x) => x.id === id);

  const leftText = () => {
    const g = S.food.goals;
    const tot = dayTotals(date) || { kcal: 0, protein: 0 };
    const k = g.kcal == null ? '' : g.kcal >= tot.kcal ? `noch ${kc(g.kcal - tot.kcal)} kcal` : `${kc(tot.kcal - g.kcal)} kcal über dem Ziel`;
    const p = g.protein == null || g.protein <= (tot.protein ?? 0) ? '' : `${k ? '' : 'noch '}${gram(g.protein - (tot.protein ?? 0))} Protein`;
    return [k, p].filter(Boolean).join(k.startsWith('noch') ? ' und ' : ' · noch ');
  };

  const pickHtml = () => {
    const list = dishes();
    const shown = tab === 'fav' && !all ? list.slice(0, 5) : list;
    const left = leftText();
    const empty = tab === 'fav'
      ? 'Noch keine Favoriten. Tippe unter „Zuletzt“ auf ein Gericht und dann auf den Stern.'
      : 'Noch nichts eingetragen.';
    return `<h3>${catName(m.cat)}</h3>
        <p class="mut">${dayLine}${left ? ` · ${left}` : ''}</p>
        ${S.food.favs.length || recent.length || S.food.menus.length
          ? `<div class="sw sw3" role="group" aria-label="Liste">${[['menu', 'Menüs'], ['fav', 'Favoriten'], ['recent', 'Zuletzt']].map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" data-act="list" data-v="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>
            ${tab === 'menu' ? menuListHtml() : shown.length
              ? `<div class="dishes">${shown.map((x) => `<div class="dish"><button class="dish-b" data-act="dish" data-id="${esc(x.id)}">${svg(ICON.star, favOf(x.name) ? 'star on' : 'star')}<span class="cat-n"><b>${esc(x.name)}</b><small>1 Portion</small></span><span class="cat-k"><b>${kc(x.kcal)} kcal</b>${x.protein != null ? `<small>${gram(x.protein)} Protein</small>` : ''}</span></button>
                  <button class="plus" data-act="quick" data-id="${esc(x.id)}" aria-label="${esc(x.name)}: 1 Portion eintragen">${svg(ICON.plus)}</button></div>`).join('')}</div>
                ${shown.length < list.length ? `<button class="link" data-act="all">Alle ${list.length} Favoriten zeigen</button>` : ''}
                <p class="mut small">Plus trägt 1 Portion sofort ein. Auf den Namen tippen, um die Menge zu wählen.</p>`
              : `<p class="mut">${empty}</p>`}`
          : ''}
        <label class="fl">Neues Gericht: Hinweis für die Schätzung (optional)<input data-in="hint" value="${esc(hint)}" placeholder="z. B. ca. 200 g Reis, mit Öl gebraten" autocomplete="off" maxlength="300"></label>
        <div class="sheet-btns">
          ${claudeLink('primary big two', 'Foto in Claude schätzen', 'Prompt wird kopiert, Claude öffnet sich')}
          <button class="btn big" data-act="paste">Antwort von Claude einfügen</button>
          <button class="btn big" data-act="manual">Von Hand eintragen</button>
          <button class="btn big" data-act="cancel">Abbrechen</button>
        </div>
        <p class="mut small">So geht es: In Claude das Foto anhängen und senden, dann die Antwort (Code-Block) kopieren und hier einfügen. Für einen Inkognito-Chat in Claude zuerst das Geist-Symbol antippen und den Prompt aus der Zwischenablage einfügen.</p>`;
  };

  const macroRow = (x) => `<div class="p3">${MACROS.map(([k, l]) => `<div><b>${x[k] == null ? '–' : `${x.part ? atLeast(x, k) : ''}${gram(x[k])}`}</b><small>${l}</small></div>`).join('')}</div>`;
  // Kasten „Danach heute“: wie der Tag mit diesen Mahlzeiten aussieht
  const afterHtml = (outs) => {
    const g = S.food.goals;
    const add = outs.map((x) => ({ ...x, cat: m.cat }));
    const meals = S.days[date]?.meals || [];
    const was = sumMeals(meals) || { kcal: 0 };
    const now = sumMeals([...meals, ...add]);
    const line = [
      g.kcal == null ? `${kc(now.kcal)} kcal` : g.kcal >= now.kcal ? `noch ${kc(g.kcal - now.kcal)} kcal` : `${kc(now.kcal - g.kcal)} kcal über dem Ziel`,
      now.protein == null ? '' : g.protein == null ? `${gram(now.protein)} Protein` : g.protein > now.protein ? `noch ${gram(g.protein - now.protein)} Protein` : 'Protein-Ziel erreicht',
    ];
    const n = g.meals != null && g.mealP != null ? proteinMeals([...meals, ...add], g.mealP) : 0;
    const counts = n > 0 && n > proteinMeals(meals, g.mealP);
    return `<div class="after"><small>Danach ${dayName(date)}</small>
        ${g.kcal != null ? barSvg([['f-was', was.kcal / g.kcal], ['f-protein', (now.kcal - was.kcal) / g.kcal]]) : ''}
        <p><b>${line[0]}</b>${line[1] ? ` · ${line[1]}` : ''}</p>
        ${counts ? `<p class="good">${svg(ICON.check)}zählt als ${n}. Protein-Mahlzeit</p>` : ''}</div>`;
  };

  const portionHtml = () => {
    const out = portioned(sel, factor);
    const fav = favOf(sel.name);
    return `<div class="ph"><h3>${esc(sel.name)}</h3><button class="ic" data-act="star" aria-pressed="${!!fav}" aria-label="${fav ? 'Aus den Favoriten entfernen' : 'Als Favorit merken'}">${svg(ICON.star, fav ? 'star on' : 'star')}</button></div>
      <p class="mut">${catName(m.cat)} · ${dayLine}</p>
      <div class="portions" role="group" aria-label="Portionen">${PORTIONS.map(([f, l]) => `<button class="${f === factor ? 'on' : ''}" data-act="factor" data-v="${f}" aria-pressed="${f === factor}" aria-label="${portionText(f)}">${l}</button>`).join('')}</div>
      <div class="pv"><b>${kc(out.kcal)}</b><span>kcal</span></div>
      ${macroRow(out)}
      ${afterHtml([out])}
      <div class="sheet-btns">
        <button class="btn primary big" data-act="addPortion">Eintragen</button>
        ${fav ? '<button class="btn big" data-act="favEdit">Werte des Favoriten ändern</button>' : ''}
        <button class="btn big" data-act="pick">Zurück</button>
      </div>`;
  };

  const favHtml = () => `<h3>Favorit ändern</h3>
      <p class="mut">Werte für 1 Portion. Schon eingetragene Mahlzeiten bleiben, wie sie sind.</p>
      <label class="fl">Name<input data-in="fv" data-f="name" value="${esc(fv.name)}" autocomplete="off" maxlength="120"></label>
      <div class="grid2">
        <label class="fl">Kalorien (kcal)<input data-in="fv" data-f="kcal" inputmode="numeric" autocomplete="off" value="${esc(fv.kcal)}"></label>
        ${MACROS.map(([f, l]) => `<label class="fl">${l} (g)<input data-in="fv" data-f="${f}" inputmode="decimal" autocomplete="off" placeholder="optional" value="${esc(fv[f])}"></label>`).join('')}
      </div>
      <div class="sheet-btns"><button class="btn primary big" data-act="favSave">Speichern</button><button class="btn big" data-act="favBack">Zurück</button></div>`;

  // Eingaben eines Formulars prüfen: geprüfte Werte oder null (dann steht die Meldung schon da)
  const readValues = (x) => {
    const name = x.name.trim().slice(0, 120);
    const kcal = kcalNum(x.kcal);
    if (!name) return toast('Bitte einen Namen eintragen'), null;
    if (kcal == null || kcal < 0 || kcal > 20000) return toast('Bitte die Kalorien als Zahl eintragen'), null;
    const out = { name, kcal: Math.round(kcal) };
    for (const [f, l] of MACROS) {
      const raw = x[f].trim();
      const v = num(raw);
      if (raw !== '' && (v == null || v < 0 || v > 2000)) return toast(`${l}: bitte Gramm als Zahl eintragen`), null;
      out[f] = v == null ? null : Math.round(v * 10) / 10;
    }
    return out;
  };
  const asFav = (x) => ({ id: uid(), name: x.name, kcal: x.kcal, protein: x.protein ?? null, carbs: x.carbs ?? null, fat: x.fat ?? null, cat: x.cat || m.cat, source: x.source });
  const addFav = (x) => saveFood({ ...S.food, favs: [...S.food.favs, asFav(x)] });
  const dropFav = (f) => saveFood({ ...S.food, favs: S.food.favs.filter((y) => y.id !== f.id) });

  const ctx = {
    html: () => {
      if (mode === 'form') return formHtml();
      if (mode === 'portion') return portionHtml();
      if (mode === 'fav') return favHtml();
      if (mode === 'menu') return menuHtml();
      if (mode === 'menuEdit') return menuEditHtml();
      if (mode === 'paste') {
        return `<h3>Antwort einfügen</h3>
          <p class="mut">${dayLine} · In Claude die Antwort kopieren (Code-Block) und hier einfügen</p>
          <label class="fl">Antwort von Claude<textarea rows="5" data-in="paste" placeholder="Antwort hier einfügen" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(pasted)}</textarea></label>
          <div class="sheet-btns">
            ${canRead ? '<button class="btn primary big" data-act="fromClip">Aus Zwischenablage einfügen</button>' : ''}
            <button class="btn ${canRead ? '' : 'primary '}big" data-act="take">Übernehmen</button>
            ${claudeLink('big', 'Claude noch einmal öffnen')}
            <button class="btn big" data-act="pick">Zurück</button>
          </div>`;
      }
      return pickHtml();
    },
    acts: {
      // Der Link öffnet Claude von selbst; hier kommt der Prompt zusätzlich in die Zwischenablage
      toClaude: (el) => {
        const p = buildPrompt(hint);
        el.href = claudeUrl(p);
        copyText(p).then((ok) => toast(ok ? 'Prompt kopiert – in Claude das Foto anhängen' : 'Claude wird geöffnet'));
        // Erst nach dem Öffnen umschalten, sonst verschwindet der Link unter dem Finger
        if (mode === 'pick') setTimeout(() => show('paste'), 500);
      },
      list: (el) => { tab = el.dataset.v; redrawSheet(); },
      all: () => { all = true; redrawSheet(); },
      dish: (el) => {
        sel = dish(el.dataset.id);
        factor = 1;
        if (sel) show('portion');
      },
      quick: (el) => {
        const x = dish(el.dataset.id);
        if (x) return addDish(x, 1);
      },
      factor: (el) => { factor = Number(el.dataset.v); redrawSheet(); },
      addPortion: () => addDish(sel, factor),
      star: async () => {
        const f = favOf(sel.name);
        if (!(await (f ? dropFav(f) : addFav(sel))) || sheetCtx !== ctx) return;
        redrawSheet();
        toast(f ? 'Aus den Favoriten entfernt' : 'Als Favorit gemerkt');
      },
      favEdit: () => {
        const f = favOf(sel.name);
        fv = { id: f.id, name: f.name, kcal: String(f.kcal), protein: mf(f.protein), carbs: mf(f.carbs), fat: mf(f.fat) };
        show('fav');
      },
      favBack: () => show('portion'),
      favSave: async () => {
        const v = readValues(fv);
        if (!v) return;
        const other = favOf(v.name);
        if (other && other.id !== fv.id) return toast('Einen Favoriten mit diesem Namen gibt es schon');
        const favs = S.food.favs.map((y) => (y.id === fv.id ? { ...y, ...v } : y));
        if (!(await saveFood({ ...S.food, favs })) || sheetCtx !== ctx) return;
        sel = { ...favs.find((y) => y.id === fv.id) };
        show('portion');
        toast('Favorit geändert');
      },
      menuQuick: (el) => {
        const x = S.food.menus.find((y) => y.id === el.dataset.id);
        if (x) return addMenu(x);
      },
      addMenu: () => addMenu(menu),
      menu: (el) => {
        menu = S.food.menus.find((y) => y.id === el.dataset.id);
        if (menu) show('menu');
      },
      menuNew: () => {
        mv = { id: null, name: '', cat: m.cat, items: [] };
        all = false;
        show('menuEdit');
      },
      menuEdit: () => {
        mv = clone(menu);
        all = false;
        show('menuEdit');
      },
      menuCat: (el) => { mv.cat = el.dataset.v; redrawSheet(); },
      menuPut: (el) => {
        const x = choices().find((y) => y.id === el.dataset.id);
        if (!x) return;
        if (mv.items.length >= MENU_MAX) return toast(`Höchstens ${MENU_MAX} Gerichte je Menü`);
        mv.items.push(asItem(x));
        // Die Liste darüber wächst: mitrollen, damit die Plus-Knöpfe unter dem Finger stehen bleiben
        const sh = $('#sheet');
        const h = sh.scrollHeight;
        redrawSheet();
        sh.scrollTop += sh.scrollHeight - h;
        toast('Hinzugefügt');
      },
      menuPortion: (el) => {
        const x = mv.items[Number(el.dataset.i)];
        const fs = PORTIONS.map(([f]) => f);
        const f = fs[(fs.indexOf(portionOf(x)) + 1) % fs.length];
        if (f === 1) delete x.portion;
        else x.portion = f;
        redrawSheet();
      },
      menuDrop: (el) => { mv.items.splice(Number(el.dataset.i), 1); redrawSheet(); },
      menuSave: async () => {
        const name = mv.name.trim().slice(0, 60);
        if (!name) return toast('Bitte einen Namen eintragen');
        if (!mv.items.length) return toast('Bitte mindestens ein Gericht hinzufügen');
        if (S.food.menus.some((y) => y.id !== mv.id && favKey(y.name) === favKey(name))) return toast('Ein Menü mit diesem Namen gibt es schon');
        if (!mv.id && S.food.menus.length >= 50) return toast('Höchstens 50 Menüs');
        if (saving) return; // doppelter Tipp
        saving = true;
        const x = { ...mv, id: mv.id || uid(), name };
        const ok = await saveFood({ ...S.food, menus: mv.id ? S.food.menus.map((y) => (y.id === x.id ? x : y)) : [...S.food.menus, x] });
        saving = false;
        if (!ok || sheetCtx !== ctx) return;
        toast('Menü gespeichert');
        // Aus den Einträgen des Tages entstanden: Die Gerichte stehen dort schon
        if (from) return closeSheet();
        tab = 'menu';
        menu = x;
        show(mv.id ? 'menu' : 'pick');
      },
      menuDel: async (el) => {
        if (!arm(el)) return;
        if (!(await saveFood({ ...S.food, menus: S.food.menus.filter((y) => y.id !== mv.id) })) || sheetCtx !== ctx) return;
        show('pick');
        toast('Menü gelöscht');
      },
      menuBack: () => (from ? closeSheet() : show(mv.id ? 'menu' : 'pick')),
      paste: () => show('paste'),
      pick: () => show('pick'),
      fromClip: async () => {
        let t = '';
        try {
          t = await navigator.clipboard.readText();
        } catch {
          return toast('Kein Zugriff auf die Zwischenablage. Bitte von Hand einfügen.');
        }
        if (!t.trim()) return toast('Die Zwischenablage ist leer');
        pasted = t;
        if (mode === 'paste' && sheetCtx === ctx) redrawSheet();
        take(t);
      },
      take: () => take(pasted),
      // Art der Mahlzeit umstellen (ohne das Sheet neu zu zeichnen, damit Eingaben und Position bleiben)
      cat: (el) => {
        m.cat = el.dataset.v;
        for (const b of el.parentElement.children) {
          b.classList.toggle('on', b === el);
          b.setAttribute('aria-pressed', b === el ? 'true' : 'false');
        }
      },
      manual: () => {
        // Werte einer verworfenen Schätzung nicht als eigene Eingabe übernehmen
        if (est) Object.assign(m, { name: '', kcal: '', protein: '', carbs: '', fat: '', note: '' }); // die gewählte Art bleibt
        est = null;
        fresh = false;
        show('form');
      },
      save: async () => {
        const v = readValues(m);
        if (!v) return;
        const out = { id: isNew ? uid() : meal.id, ts: isNew ? Date.now() : meal.ts, ...v };
        if (saving) return; // doppelter Tipp
        saving = true;
        out.note = m.note.trim().slice(0, 500);
        out.cat = m.cat;
        out.source = isNew ? (est ? 'foto' : 'manuell') : meal.source;
        // Die Angabe der Portionen gilt nur, solange die Kalorien dazu passen
        if (!isNew && meal.portion && meal.kcal === out.kcal) out.portion = meal.portion;
        // Angaben der Schätzung bleiben an der Mahlzeit
        for (const k of ['min', 'max', 'conf', 'items']) if (est && est[k] != null) out[k] = est[k];
        const r = dayRec(date);
        const before = r.meals;
        try {
          r.meals = isNew ? [...before, out] : before.map((x) => (x.id === out.id ? out : x));
          await saveDay(date);
        } catch {
          // z. B. Speicher voll: nichts halb übernehmen, das Sheet bleibt offen
          r.meals = before;
          saving = false;
          return toast('Mahlzeit konnte nicht gespeichert werden');
        }
        // Haken „Als Favorit merken“: neu gesetzt = anlegen, entfernt = löschen. Ein vorhandener Favorit behält seine Werte.
        if (favOn && !favOf(out.name)) await addFav(onePortion(out));
        else if (!favOn && wasFav) await dropFav(wasFav);
        closeSheet();
        render();
        toast('Mahlzeit gespeichert');
      },
      del: async (el) => {
        if (!arm(el)) return;
        const r = dayRec(date);
        r.meals = r.meals.filter((x) => x.id !== meal.id);
        await saveDay(date);
        closeSheet();
        render();
      },
      cancel: () => closeSheet(),
    },
    ins: {
      hint: (el) => { hint = el.value; },
      paste: (el) => { pasted = el.value; },
      mf: (el) => { m[el.dataset.f] = el.value; },
      fv: (el) => { fv[el.dataset.f] = el.value; },
      mn: (el) => { mv.name = el.value; },
      favOn: (el) => { favOn = el.checked; },
    },
  };
  if (from) {
    mv = { id: null, name: '', cat: m.cat, items: from.slice(0, MENU_MAX).map(asItem) };
    mode = 'menuEdit';
    if (from.length > MENU_MAX) toast(`Ein Menü fasst höchstens ${MENU_MAX} Gerichte`);
  }
  openSheet(ctx);
}

// ----- Check-in

function viewCheckin() {
  const ws = S.weekStart;
  const st = weekStatus(ws);
  const W = weekRec(ws);
  return `<div class="page-head"><button class="ic" data-act="back" aria-label="Zurück">‹</button><h1>Check-in KW ${isoWeek(ws)}</h1></div>
  <div class="card status ${st.complete ? 'ok' : ''}">
    <b>${st.complete ? 'Woche komplett – Check-in bereit' : 'Woche noch nicht komplett'}</b>
    <ul>${st.items.map((it) => `<li class="${it.ok ? 'ok' : ''}"><i>${it.ok ? '✓' : '○'}</i>${esc(it.label)}</li>`).join('')}</ul>
    ${st.complete ? '' : '<small>Du kannst den Check-in trotzdem jederzeit erstellen.</small>'}
  </div>
  <div class="card">
    <h2>Noch ausfüllen</h2>
    <label class="fl">Schlaf Ø (Stunden)<input inputmode="decimal" autocomplete="off" placeholder="z. B. 7,5" value="${esc(W.schlaf)}" data-in="ci" data-f="schlaf"></label>
    <div class="fl">Stress (1–10)
      <div class="chips10">${Array.from({ length: 10 }, (_, k) => `<button class="${W.stress === k + 1 ? 'on' : ''}" data-act="stress" data-v="${k + 1}">${k + 1}</button>`).join('')}</div>
    </div>
    <label class="fl">Beschwerden<textarea rows="2" placeholder="z. B. keine" data-in="ci" data-f="beschwerden">${esc(W.beschwerden)}</textarea></label>
    <label class="fl">Termine nächste Woche<textarea rows="2" placeholder="Termine, Besonderheiten" data-in="ci" data-f="termine">${esc(W.termine)}</textarea></label>
  </div>
  <div class="card"><h2>Vorschau</h2><pre id="ciText">${esc(buildCheckinText(ws))}</pre></div>
  <button class="btn primary big two" data-act="share">Check-in teilen<small id="shareSub"></small></button>
  <div class="row"><button class="btn big" data-act="pdf">Als PDF exportieren</button><button class="btn big" data-act="copy">Text kopieren</button></div>
  <p class="mut small">Kommt der Text beim Teilen in der anderen App nicht an: erst „Text kopieren“, dann teilen und dort einfügen.</p>
  ${(() => {
    // Erinnerung ans Backup: Die Daten liegen nur auf diesem Gerät
    const b = backupAge();
    return b.due
      ? `<div class="card bk"><b>Backup fällig</b><p class="mut">Letztes Backup: ${b.text}. Alle Daten liegen nur auf diesem Gerät.</p><button class="btn big" data-act="exportBackup">Backup exportieren</button></div>`
      : '';
  })()}
  <div class="card sent">
    ${W.sent
      ? `<b>✓ Als gesendet markiert${W.sentAt ? ` (${dm(W.sentAt)})` : ''}</b><button class="btn" data-act="toggleSent">Zurücknehmen</button>`
      : '<button class="btn big" data-act="toggleSent">Als gesendet markieren</button>'}
    <small>Die Daten bleiben in jedem Fall gespeichert.</small>
  </div>`;
}

function shareUi() {
  const el = $('#shareSub');
  if (!el) return;
  if (!S.share || !S.share.ready) el.textContent = 'Bilder werden vorbereitet …';
  else {
    const k = S.share.files.length;
    el.textContent = k ? `Text + ${k} Bild${k === 1 ? '' : 'er'}` : 'nur Text (keine Bilder in dieser Woche)';
  }
}

// Lädt die Bilder der Woche vorab. Teilen muss direkt aus dem Tipp heraus passieren,
// deshalb dürfen die Dateien dann nicht erst geladen werden.
async function prepareShare() {
  const ws = S.weekStart;
  const token = uid();
  S.share = { ws, token, ready: false, files: [], imgs: [] };
  shareUi();
  const files = [];
  const imgs = [];
  const kw = isoWeek(ws);
  for (const it of weekImages(ws)) {
    const rec = await db.get('images', it.id);
    if (!rec) continue;
    const d = parseYmd(it.date);
    const ext = rec.type === 'image/jpeg' ? 'jpg' : (rec.type.split('/')[1] || 'bin').replace(/[^a-z0-9]/gi, '');
    const kind = it.kind === 'Lauf' ? 'Lauf' : 'Ernaehrung';
    const name = `KW${kw}_${wdName(it.date)}-${pad(d.getDate())}-${pad(d.getMonth() + 1)}_${kind}_${it.idx}.${ext}`;
    files.push(new File([rec.buf], name, { type: rec.type }));
    imgs.push({
      label: `${wdName(it.date)} ${dm(it.date)} – ${it.kind} (${it.idx}/${it.n})`,
      bytes: new Uint8Array(rec.buf),
      w: rec.w,
      h: rec.h,
      jpeg: rec.type === 'image/jpeg' && rec.w > 0 && rec.h > 0,
    });
  }
  if (!S.share || S.share.token !== token) return;
  S.share = { ws, token, ready: true, files, imgs };
  shareUi();
}

function askSent() {
  const W = weekRec(S.weekStart);
  if (W.sent) return;
  ask({ title: 'Check-in gesendet?', text: 'Woche als „gesendet“ markieren? Die Daten bleiben gespeichert.', ok: 'Ja, gesendet', cancel: 'Noch nicht' }).then(async (yes) => {
    if (!yes) return;
    W.sent = true;
    W.sentAt = today();
    await db.put('weeks', W);
    render();
  });
}

function doShare() {
  const text = buildCheckinText(S.weekStart);
  if (!S.share || !S.share.ready) return toast('Bilder werden noch vorbereitet …');
  if (!navigator.share) {
    copyText(text).then((ok) => toast(ok ? 'Teilen geht hier nicht – Text wurde kopiert' : 'Teilen wird hier nicht unterstützt'));
    return;
  }
  const data = { text };
  const files = S.share.files;
  let dropped = false;
  if (files.length) {
    if (navigator.canShare && navigator.canShare({ files })) data.files = files;
    else dropped = true;
  }
  navigator.share(data).then(
    () => {
      if (dropped) toast('Bilder konnten nicht mitgeteilt werden – bitte PDF nutzen');
      askSent();
    },
    (err) => {
      if (err && err.name === 'AbortError') return;
      copyText(text).then((ok) => toast(ok ? 'Teilen fehlgeschlagen – Text wurde kopiert' : 'Teilen fehlgeschlagen'));
    },
  );
}

function doPdf() {
  if (!S.share || !S.share.ready) return toast('Bilder werden noch vorbereitet …');
  const ws = S.weekStart;
  const lines = buildCheckinText(ws).split('\n');
  const title = lines.shift();
  const usable = S.share.imgs.filter((im) => im.jpeg);
  const skipped = S.share.imgs.length - usable.length;
  if (skipped) lines.push('', `Hinweis: ${skipped} Bild(er) konnten nicht ins PDF übernommen werden.`);
  let blob;
  try {
    blob = buildPdf({ title, text: lines.join('\n'), images: usable });
  } catch (e) {
    return toast('PDF konnte nicht erstellt werden');
  }
  saveFile(blob, `Check-in_KW${isoWeek(ws)}_${parseYmd(ws).getFullYear()}.pdf`);
}

// ----- Einstellungen

function viewSettings() {
  const units = S.plan.einheiten
    .map((u) => `${esc(u.name)} (${u.tag || '–'}${u.pflicht ? '' : ', optional'}, ${u.uebungen.length} ${u.uebungen.length === 1 ? 'Übung' : 'Übungen'})`)
    .join('<br>');
  const nImg =
    S.runs.reduce((a, r) => a + r.images.length, 0) +
    Object.values(S.days).reduce((a, d) => a + d.images.length, 0);
  return `<div class="page-head"><button class="ic" data-act="back" aria-label="Zurück">‹</button><h1>Einstellungen</h1></div>
  <div class="card">
    <h2>Trainingsplan</h2>
    <p class="mut">Aktuell: <b>${esc(S.plan.name)}</b><br>${units}</p>
    <label class="fl">Neuen Plan als JSON einfügen
      <textarea id="planIn" rows="7" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder='{ "name": "…", "einheiten": [ … ] }'></textarea></label>
    <div id="planMsg"></div>
    <button class="btn primary big" data-act="importPlan">Plan importieren</button>
    <div class="row"><button class="btn" data-act="copyPlan">Plan kopieren</button><button class="btn" data-act="resetPlan">Standardplan</button></div>
    <details><summary>JSON-Format (Kurzfassung)</summary>
      <pre>{
  "name": "Phase 2",
  "lauftage": ["Do", "So"],
  "einheiten": [
    {
      "id": "ok-a",
      "name": "Oberkörper A",
      "kurz": "OK A",
      "untertitel": "Brust/Schulter",
      "tag": "Mo",
      "pflicht": true,
      "uebungen": [
        { "name": "Bankdrücken (Langhantel)",
          "saetze": 3, "wdhMin": 6, "wdhMax": 10,
          "rir": "2", "pauseSek": 150 }
      ]
    }
  ]
}</pre>
      <p class="mut small">Optional pro Übung: "supersatz": "A" (gleicher Buchstabe = ein Supersatz), "kurzhantel": true, "koerpergewicht": true, "proSeite": true, "alternativen": ["…"], "hinweis": "…". Die ids ok-a, ok-b, uk, ok-c sollten gleich bleiben. Die vollständige Beschreibung steht in der Datei Plan-Format.md.</p>
    </details>
  </div>
  <div class="card">
    <h2>Ernährung</h2>
    <p class="mut">${GOALS.some(([k]) => S.food.goals[k] != null)
      ? `Tagesziele: ${GOALS.slice(0, 4).filter(([k]) => S.food.goals[k] != null).map(([k, l, u]) => `${l} ${kc(S.food.goals[k])} ${u}`).join(' · ') || 'nur Protein-Mahlzeiten'}`
      : 'Noch keine Tagesziele festgelegt.'}<br>Favoriten: ${S.food.favs.length} · Menüs: ${S.food.menus.length}</p>
    <button class="btn" data-act="openGoals">Tagesziele ändern</button>
  </div>
  <div class="card">
    <h2>Datensicherung</h2>
    <p class="mut">Alle Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei, z. B. in „Dateien“ oder iCloud Drive.</p>
    <button class="btn big" data-act="exportBackup">Backup exportieren</button>
    <label class="btn big"><input type="file" class="vh" accept=".json,application/json" data-in="backupFile">Backup importieren</label>
    <p class="mut small">Gespeichert: Trainings ${S.workouts.length} · Läufe ${S.runs.length} · Ernährungstage ${Object.keys(S.days).length} · Bilder ${nImg}</p>
    <p class="mut small">Letztes Backup: ${backupAge().text}</p>
  </div>
  <div class="card">
    <h2>Training</h2>
    <label class="chk"><input type="checkbox" data-in="awake" ${S.awake && canWake ? 'checked' : ''} ${canWake ? '' : 'disabled'}><span>Bildschirm anlassen, solange ein Training läuft${canWake ? '' : ' (auf diesem Gerät nicht möglich)'}</span></label>
  </div>
  <div class="card">
    <h2>App</h2>
    <p class="mut">Version ${APP_VERSION}</p>
    <p class="mut small">${esc(displayInfo())}</p>
    <p class="mut small">Anatomie-Daten der Übungs-Figur: ${esc(FIG_CREDIT)}</p>
    <button class="btn" data-act="reloadApp">Neu laden und aktualisieren</button>
  </div>`;
}

// Angaben zur Darstellung auf diesem Gerät. Hilft, Anzeigeprobleme aus der Ferne einzugrenzen.
function displayInfo() {
  const probe = document.createElement('div');
  probe.style.position = 'fixed';
  probe.style.visibility = 'hidden';
  probe.style.paddingTop = 'env(safe-area-inset-top, 0px)';
  probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const top = Math.round(parseFloat(cs.paddingTop) || 0);
  const bottom = Math.round(parseFloat(cs.paddingBottom) || 0);
  probe.remove();
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const os = (navigator.userAgent.match(/OS (\d+[_.]\d+)/) || [])[1];
  return [
    `Anzeige: ${standalone ? 'Home-Bildschirm-App' : 'Browser'}`,
    `Fenster ${window.innerWidth}×${window.innerHeight}`,
    `Bildschirm ${screen.width}×${screen.height}`,
    `Rand oben ${top}, unten ${bottom}`,
    os ? `iOS ${os.replace('_', '.')}` : '',
  ].filter(Boolean).join(' · ');
}

function b64(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}

function unb64(str) {
  const s = atob(str);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}

async function exportBackup() {
  toast('Backup wird erstellt …');
  const images = await db.getAll('images');
  const head = {
    app: 'trainings-tracker',
    format: 1,
    exportedAt: new Date().toISOString(),
    plan: S.plan,
    lib: S.lib,
    food: S.food,
    workouts: S.workouts,
    runs: S.runs,
    days: Object.values(S.days),
    weeks: Object.values(S.weeks),
  };
  const parts = [JSON.stringify(head).slice(0, -1), ',"images":['];
  images.forEach((im, i) => parts.push((i ? ',' : '') + JSON.stringify({ id: im.id, type: im.type, w: im.w, h: im.h, data: b64(im.buf) })));
  parts.push(']}');
  const blob = new Blob(parts, { type: 'application/json' });
  const name = `tracker-backup-${today()}.json`;
  const mb = blob.size / 1048576;
  $('#toast').hidden = true;
  // Eigener Tipp zum Sichern, weil das Teilen-Menü nur direkt aus einem Tipp heraus öffnen darf
  openSheet({
    html: () => `<h3>Backup ist fertig</h3>
      <p class="mut">${esc(name)} · ${fmt(mb < 0.1 ? 0.1 : mb, 1)} MB · Bilder: ${images.length}</p>
      <div class="sheet-btns"><button class="btn primary big" data-act="ok">Datei sichern</button><button class="btn big" data-act="cancel">Schließen</button></div>`,
    acts: {
      ok: async () => {
        if (!(await saveFile(blob, name))) return; // Teilen abgebrochen: das Sheet bleibt für einen zweiten Versuch offen
        S.backupAt = Date.now();
        closeSheet();
        render();
        toast('Backup gesichert');
      },
      cancel: () => closeSheet(),
    },
  });
}

// Wie alt ist das letzte Backup? due: Erinnerung zeigen (noch nie oder älter als eine Woche, und es gibt Daten)
function backupAge() {
  const has = S.workouts.length > 0 || S.runs.length > 0 || Object.keys(S.days).length > 0;
  if (!S.backupAt) return { text: 'noch nie', due: has };
  const days = Math.floor((Date.now() - S.backupAt) / 86400000);
  const when = days <= 0 ? 'heute' : days === 1 ? 'gestern' : `vor ${days} Tagen`;
  return { text: `${when} (${dm(ymd(new Date(S.backupAt)))})`, due: has && days >= 7 };
}

// ----- Backup prüfen: Eine Backup-Datei ist fremde Eingabe. Es wird nur übernommen, was dem
// erwarteten Aufbau entspricht; alles andere wird verworfen.
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const sStr = (v, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : '');
const sNum = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const sInt = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const sArr = (v) => (Array.isArray(v) ? v : []);
const sImgs = (a) =>
  sArr(a)
    .filter((im) => im && ID_RE.test(im.id))
    .map((im) => ({ id: im.id, thumb: THUMB_RE.test(im.thumb || '') ? im.thumb : '' }));

const sRange = (v, lo, hi) => (sNum(v) != null && v >= lo && v <= hi ? v : null);
const sMeals = (a) =>
  sArr(a)
    .filter((m) => m && typeof m.id === 'string' && ID_RE.test(m.id) && sRange(m.kcal, 0, 20000) != null)
    .slice(0, 200)
    .map((m) => {
      const out = {
        id: m.id,
        ts: sNum(m.ts) || 0,
        name: sStr(m.name, 120) || 'Mahlzeit',
        kcal: Math.round(m.kcal),
        protein: sRange(m.protein, 0, 2000),
        carbs: sRange(m.carbs, 0, 2000),
        fat: sRange(m.fat, 0, 2000),
        note: sStr(m.note, 500),
        source: m.source === 'foto' ? 'foto' : 'manuell',
      };
      if (m.portion !== 1 && portionOf(m) === m.portion) out.portion = m.portion;
      if (MEAL_CATS.some(([k]) => k === m.cat)) out.cat = m.cat; // sonst wird nach Uhrzeit eingeordnet
      if (sRange(m.min, 0, 20000) != null) out.min = Math.round(m.min);
      if (sRange(m.max, 0, 20000) != null) out.max = Math.round(m.max);
      if (['hoch', 'mittel', 'niedrig'].includes(m.conf)) out.conf = m.conf;
      const items = sArr(m.items)
        .filter((x) => x && sStr(x.name, 80))
        .slice(0, 12)
        .map((x) => ({ name: sStr(x.name, 80), g: sRange(x.g, 0, 5000), kcal: sRange(x.kcal, 0, 20000) }));
      if (items.length) out.items = items;
      return out;
    });

function cleanBackup(data) {
  const np = data.plan ? normalizePlan(data.plan) : null;
  const workouts = sArr(data.workouts)
    .map((w) => {
      if (!w || !ID_RE.test(w.id) || !DATE_RE.test(w.date) || !w.unit) return null;
      const un = normalizePlan({ einheiten: [w.unit] });
      const unit = un.plan && un.plan.einheiten[0];
      if (!unit) return null;
      const n = unit.uebungen.length;
      const swaps = {};
      for (const [k, v] of Object.entries(w.swaps || {})) {
        if (/^\d+$/.test(k) && Number(k) < n && typeof v === 'string' && v.trim()) swaps[k] = v.slice(0, 200);
      }
      const out = {
        id: w.id,
        date: w.date,
        unitId: sStr(w.unitId, 100) || unit.id,
        unit,
        startTs: sNum(w.startTs),
        endTs: sNum(w.endTs),
        durationSec: sNum(w.durationSec),
        finished: w.finished === true,
        swaps,
        sets: sArr(w.sets)
          .filter((x) => x && ID_RE.test(x.id) && sInt(x.ex, 0, n - 1) != null && sInt(x.reps, 0, 10000) != null)
          .map((x) => ({
            id: x.id,
            ex: x.ex,
            name: sStr(x.name, 200) || unit.uebungen[x.ex].name,
            weight: sNum(x.weight),
            reps: x.reps,
            rir: sInt(x.rir, 0, 4),
            ts: sNum(x.ts) || 0,
          })),
      };
      if (typeof w.manual === 'boolean') out.manual = w.manual;
      return out;
    })
    .filter(Boolean);
  const runs = sArr(data.runs)
    .filter((r) => r && ID_RE.test(r.id) && DATE_RE.test(r.date))
    .map((r) => ({ id: r.id, date: r.date, ...cleanRun(r), feel: sInt(r.feel, 1, 10), note: sStr(r.note), images: sImgs(r.images) }));
  const days = sArr(data.days)
    .filter((d) => d && DATE_RE.test(d.date))
    .map((d) => ({
      date: d.date,
      weight: sNum(d.weight) != null && d.weight >= 20 && d.weight <= 300 ? d.weight : null,
      protein: ['ja', 'teilweise', 'nein'].includes(d.protein) ? d.protein : null,
      note: sStr(d.note),
      images: sImgs(d.images),
      meals: sMeals(d.meals),
      ...(d.kreatin === true ? { kreatin: true } : {}),
    }));
  const weeks = sArr(data.weeks)
    .filter((w) => w && DATE_RE.test(w.start))
    .map((w) => ({
      start: w.start,
      schlaf: sStr(w.schlaf, 20),
      stress: sInt(w.stress, 1, 10),
      beschwerden: sStr(w.beschwerden),
      termine: sStr(w.termine),
      sent: w.sent === true,
      sentAt: DATE_RE.test(w.sentAt || '') ? w.sentAt : null,
    }));
  const images = sArr(data.images)
    .filter((im) => im && ID_RE.test(im.id) && typeof im.data === 'string' && /^[A-Za-z0-9+/=]*$/.test(im.data))
    .map((im) => ({
      id: im.id,
      type: /^image\/[a-z0-9.+-]{1,30}$/.test(im.type || '') ? im.type : 'application/octet-stream',
      w: sInt(im.w, 0, 20000) || 0,
      h: sInt(im.h, 0, 20000) || 0,
      buf: unb64(im.data),
    }));
  return { plan: np && np.plan, lib: cleanLib(data.lib), food: data.food ? cleanFood(data.food) : null, workouts, runs, days, weeks, images };
}

async function importBackup(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return toast('Datei ist nicht lesbar');
  }
  if (!data || data.app !== 'trainings-tracker' || !Array.isArray(data.workouts)) return toast('Das ist kein Backup dieser App');
  // Erst vollständig prüfen, dann erst die vorhandenen Daten ersetzen
  let clean;
  try {
    clean = cleanBackup(data);
  } catch {
    return toast('Backup ist beschädigt und wurde nicht eingespielt');
  }
  const yes = await ask({
    title: 'Backup einspielen?',
    text: `Backup vom ${String(data.exportedAt || '').slice(0, 10)}: Trainings ${clean.workouts.length}, Läufe ${clean.runs.length}, Bilder ${clean.images.length}. Alle Daten auf diesem Gerät werden dadurch ersetzt.`,
    ok: 'Ersetzen',
    danger: true,
  });
  if (!yes) return;
  let ok = true;
  try {
    for (const st of STORES) await db.clear(st);
    if (clean.plan) await db.kvSet('plan', clean.plan);
    await db.kvSet('lib', clean.lib);
    // Backups vor Version 2.7 enthalten keine Ziele und Favoriten, vor 2.8 keine Menüs: dann bleiben die vorhandenen
    await db.kvSet('food', clean.food ? { ...clean.food, menus: data.food.menus ? clean.food.menus : S.food.menus } : S.food);
    await db.putAll('workouts', clean.workouts);
    await db.putAll('runs', clean.runs);
    await db.putAll('days', clean.days);
    await db.putAll('weeks', clean.weeks);
    for (const im of clean.images) await db.put('images', im);
  } catch {
    ok = false;
  }
  await loadData();
  S.wo = null;
  S.rest = null;
  render();
  toast(ok ? 'Backup eingespielt' : 'Import fehlgeschlagen');
}

// ---------------------------------------------------------------- Rendern

function render() {
  const key = `${S.view}|${S.tab}|${S.tab === 'stats' ? S.stat : S.tab === 'food' ? S.foodView : S.wo ? 'wo' : ''}`;
  const keepY = key === S.lastKey ? window.scrollY : 0;
  S.lastKey = key;

  let html;
  if (S.view === 'checkin') html = viewCheckin();
  else if (S.view === 'settings') html = viewSettings();
  else if (S.tab === 'gym') html = S.wo ? viewWorkout() : viewGym();
  else if (S.tab === 'runs') html = viewRuns();
  else if (S.tab === 'stats') html = viewStats();
  else html = viewFood();
  $('#main').innerHTML = html;
  mountFig(); // bewegte Figur wieder in die offene Übungskarte hängen (oder anhalten, wenn keine offen ist)
  syncWake(); // Bildschirm anlassen, solange ein laufendes Training offen ist

  // Kopfzeile und Tab-Leiste
  const ws = S.weekStart;
  const cur = ws === mondayOf(today());
  const lbl = $('#weekLabel');
  lbl.innerHTML = `<b>KW ${isoWeek(ws)}</b><small>${dm(ws)}–${dm(addDays(ws, 6))}</small>`;
  lbl.classList.toggle('other', !cur);
  const st = weekStatus(ws);
  $('#btnCheckin').classList.toggle('ready', st.complete && !S.weeks[ws]?.sent);
  $('#btnCheckin').classList.toggle('on', S.view === 'checkin');
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', S.view === 'main' && b.dataset.tab === S.tab));

  window.scrollTo(0, keepY);
  if (S.view === 'checkin') shareUi();
  saveUi();
  tick();
}

function setWeek(ws) {
  S.weekStart = ws;
  const t = today();
  S.selDay = inWeek(t, ws) ? t : ws;
  S.wo = null;
  if (S.view === 'checkin') prepareShare();
  render();
}

// ---------------------------------------------------------------- Aktionen (Tipps)

const ACT = {
  tab: (el) => {
    S.tab = el.dataset.tab;
    S.view = 'main';
    render();
  },
  weekPrev: () => setWeek(addDays(S.weekStart, -7)),
  weekNext: () => setWeek(addDays(S.weekStart, 7)),
  weekToday: () => setWeek(mondayOf(today())),
  openCheckin: () => {
    S.view = 'checkin';
    prepareShare();
    render();
  },
  openSettings: () => {
    S.view = 'settings';
    render();
  },
  back: () => {
    S.view = 'main';
    render();
  },

  // Gym
  selDay: (el) => {
    S.selDay = el.dataset.date;
    render();
  },
  openUnit: (el) => {
    let unit = unitsOf(S.plan, S.weekStart).find((u) => u.id === el.dataset.id);
    if (!unit) return;
    const existing = pickWorkout(unit.id);
    if (existing) return openWorkout(existing);
    const t = today();
    const sel = S.selDay;
    const start = (date, manual) => {
      const same = S.workouts.find((w) => w.unitId === unit.id && w.date === date);
      if (!inWeek(date, S.weekStart)) S.weekStart = mondayOf(date);
      S.selDay = date;
      unit = unitsOf(S.plan, S.weekStart).find((u) => u.id === unit.id) || unit; // es zählt die Woche des Trainings
      openWorkout(
        same || {
          id: uid(), date, manual, unitId: unit.id, unit: clone(unit),
          startTs: null, endTs: null, durationSec: null, finished: false, swaps: {}, sets: [], _draft: true,
        },
      );
    };
    if (sel === t) return start(t, false);
    // Ein anderer Tag ist ausgewählt: nachfragen, statt stillschweigend ohne Uhr zu starten
    openSheet({
      html: () => `<h3>${esc(unit.name)} starten</h3>
        <p class="mut">Ausgewählt: ${wdName(sel)}, ${dm(sel)} · Heute: ${wdName(t)}, ${dm(t)}</p>
        <div class="sheet-btns">
          <button class="btn primary big two" data-act="now">Heute trainieren<small>${wdName(t)}, ${dm(t)} · mit Uhr und Pausen-Countdown</small></button>
          <button class="btn big two" data-act="other">Für ${wdName(sel)}, ${dm(sel)} eintragen<small>Nachtrag · ohne Uhr und Countdown</small></button>
          <button class="btn big" data-act="cancel">Abbrechen</button>
        </div>`,
      acts: {
        now: () => { closeSheet(); start(t, false); },
        other: () => { closeSheet(); start(sel, true); },
        cancel: () => closeSheet(),
      },
    });
  },
  openWorkout: (el) => {
    const w = S.workouts.find((x) => x.id === el.dataset.id);
    if (w) openWorkout(w);
  },
  woBack: () => {
    S.wo = null;
    render();
  },
  toggleEx: (el) => {
    const i = Number(el.dataset.i);
    S.openEx = S.openEx === i ? -1 : i;
    render();
  },
  toggleAnim: () => {
    S.anim = !S.anim;
    render();
  },
  figGuide: (el) => openGuide(el.dataset.fig, exName(S.wo, Number(el.dataset.i))),
  history: (el) => openHistory(Number(el.dataset.i)),
  stat: (el) => { S.stat = el.dataset.v; render(); },
  exHist: (el) => openHistoryOf(el.dataset.n),
  exNote: (el) => openNote(Number(el.dataset.i)),
  warmup: (el) => openWarmup(Number(el.dataset.i)),
  library: () => openLibrary(null),
  runHist: () => openRunHist(),
  muscles: () => openMuscles(),
  bodyHist: () => openBodyHist(),
  rirHelp: (el) => openRirHelp(Number(el.dataset.i)),
  step: (el) => {
    const i = Number(el.dataset.i);
    const d = Number(el.dataset.d);
    const ex = exOf(S.wo, i);
    const e = entryFor(i);
    if (el.dataset.f === 'weight') {
      let v = num(e.weight);
      const st = stepOf(ex, (v ?? 0) + (d < 0 ? -0.01 : 0));
      v = v == null ? (d > 0 ? st : 0) : Math.max(0, v + d * st);
      e.weight = fmt(v);
      $(`#w${i}`).value = e.weight;
    } else {
      let v = num(e.reps);
      v = v == null ? repsDefault(i) : Math.max(0, v + d);
      e.reps = String(v);
      $(`#r${i}`).value = e.reps;
    }
  },
  rir: (el) => {
    const e = entryFor(Number(el.dataset.i));
    const v = Number(el.dataset.v);
    e.rir = e.rir === v ? null : v;
    el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === e.rir));
  },
  logSet: (el) => logSet(Number(el.dataset.i)),
  editSet: (el) => openEditSet(el.dataset.id),
  swap: (el) => openSwap(Number(el.dataset.i)),
  finish: () => finishFlow(false),
  editDuration: () => openEditDuration(),
  reopen: async () => {
    const wo = S.wo;
    wo.finished = false;
    wo.endTs = null;
    // Uhr läuft dort weiter, wo sie stand (nicht bei Nachträgen)
    const manual = isManual(wo);
    wo.manual = manual;
    wo.startTs = manual ? null : Date.now() - (wo.durationSec || 0) * 1000;
    S.askedFinish = true;
    await saveWorkout(wo);
    render();
  },
  deleteWorkout: async () => {
    const wo = S.wo;
    const yes = await ask({
      title: 'Training löschen?',
      text: `${wo.unit.name} vom ${wdName(wo.date)} ${dm(wo.date)} mit ${wo.sets.length} Sätzen wird endgültig gelöscht.`,
      ok: 'Löschen',
      danger: true,
    });
    if (!yes) return;
    S.workouts = S.workouts.filter((w) => w.id !== wo.id);
    await db.del('workouts', wo.id);
    S.wo = null;
    S.rest = null;
    render();
  },
  restAdd: () => {
    if (!S.rest) return;
    S.rest.end = Math.max(S.rest.end, Date.now()) + 30000;
    S.rest.total = Math.max(S.rest.total, Math.round((S.rest.end - Date.now()) / 1000));
    S.rest.done = false;
    saveUi();
    tick();
  },
  restSkip: () => stopRest(),

  // Läufe
  addRun: () => openRunSheet(null, inWeek(today(), S.weekStart) ? today() : S.weekStart),
  runDay: (el) => {
    const r = S.runs.find((x) => x.date === el.dataset.date);
    openRunSheet(r || null, el.dataset.date);
  },
  editRun: (el) => {
    const r = S.runs.find((x) => x.id === el.dataset.id);
    if (r) openRunSheet(r);
  },

  // Ernährung
  protein: async (el) => {
    const r = dayRec(el.dataset.date);
    r.protein = r.protein === el.dataset.v ? null : el.dataset.v;
    await saveDay(el.dataset.date);
    render();
  },
  addMeal: (el) => openMealSheet(el.dataset.date, null, el.dataset.cat),
  openCat: (el) => openCat(el.dataset.date, el.dataset.cat),
  openGoals: () => openGoals(),
  foodView: (el) => {
    S.foodView = el.dataset.v === 'week' ? 'week' : 'day';
    render();
  },
  foodDay: (el) => {
    S.selDay = el.dataset.date;
    S.foodView = 'day';
    render();
  },
  kreatin: async (el) => {
    const r = dayRec(el.dataset.date);
    if (r.kreatin) delete r.kreatin;
    else r.kreatin = true;
    await saveDay(el.dataset.date);
    render();
  },
  foodImg: (el) => {
    const { date, id } = el.dataset;
    viewImage(id, async () => {
      const r = dayRec(date);
      r.images = r.images.filter((im) => im.id !== id);
      await saveDay(date);
      await db.del('images', id);
      render();
    });
  },

  // Check-in
  stress: async (el) => {
    const W = weekRec(S.weekStart);
    const v = Number(el.dataset.v);
    W.stress = W.stress === v ? null : v;
    await db.put('weeks', W);
    render();
  },
  share: () => doShare(),
  pdf: () => doPdf(),
  copy: async () => {
    const ok = await copyText(buildCheckinText(S.weekStart));
    toast(ok ? 'Text kopiert' : 'Kopieren nicht möglich');
  },
  toggleSent: async () => {
    const W = weekRec(S.weekStart);
    W.sent = !W.sent;
    W.sentAt = W.sent ? today() : null;
    await db.put('weeks', W);
    render();
  },

  // Einstellungen
  importPlan: async () => {
    const { plan, errors } = parsePlanText($('#planIn').value);
    const msg = $('#planMsg');
    if (!plan) {
      msg.innerHTML = `<div class="err"><b>Plan nicht übernommen:</b><ul>${errors.slice(0, 8).map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
      return;
    }
    // Ab jetzt gilt der importierte Plan: Mit dem heutigen Stand ersetzt ihn upgradePlan() beim nächsten Start nicht
    // durch den eingebauten. Erst ein später veröffentlichter Plan ist wieder neuer.
    plan.stand = today();
    S.plan = plan;
    await db.kvSet('plan', plan);
    render();
    toast(`Plan „${plan.name}“ importiert`);
  },
  copyPlan: async () => {
    const ok = await copyText(JSON.stringify(S.plan, null, 2));
    toast(ok ? 'Plan als JSON kopiert' : 'Kopieren nicht möglich');
  },
  resetPlan: async () => {
    const yes = await ask({ title: 'Standardplan wiederherstellen?', text: 'Der aktuelle Plan wird durch den mitgelieferten Plan ersetzt. Eingetragene Trainings bleiben erhalten.', ok: 'Wiederherstellen' });
    if (!yes) return;
    S.plan = normalizePlan(DEFAULT_PLAN).plan;
    await db.kvSet('plan', S.plan);
    render();
    toast('Standardplan aktiv');
  },
  exportBackup: () => exportBackup(),
  reloadApp: async () => {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.update();
    } catch {}
    location.reload();
  },
};

// ---------------------------------------------------------------- Eingaben

let ciTimer;
let noteTimer;
const IN = {
  awake: (el) => {
    S.awake = el.checked;
    saveUi();
    syncWake();
  },
  entry: (el) => {
    entryFor(Number(el.dataset.i))[el.dataset.f] = el.value;
  },
  woDate: async (el, type) => {
    if (type !== 'change' || !/^\d{4}-\d{2}-\d{2}$/.test(el.value)) return;
    const wo = S.wo;
    wo.date = el.value;
    if (!wo._draft) await saveWorkout(wo);
    render();
  },
  weight: async (el, type) => {
    if (type !== 'change') return;
    const date = el.dataset.date;
    const raw = el.value.trim();
    const v = num(raw);
    if (raw !== '' && (v == null || v < 20 || v > 300)) {
      toast('Bitte ein Gewicht in kg eingeben, z. B. 78,4');
      el.value = S.days[date]?.weight != null ? fmt(S.days[date].weight, 1) : '';
      return;
    }
    const r = dayRec(date);
    r.weight = v == null ? null : Math.round(v * 10) / 10;
    el.value = r.weight != null ? fmt(r.weight, 1) : '';
    await saveDay(date);
    render2Chrome();
  },
  foodNote: (el, type) => {
    const date = el.dataset.date;
    dayRec(date).note = el.value.trim();
    clearTimeout(noteTimer);
    if (type === 'change') saveDay(date);
    else noteTimer = setTimeout(() => saveDay(date), 400);
  },
  foodFiles: async (el, type) => {
    if (type !== 'change' || !el.files.length) return;
    const date = el.dataset.date;
    toast('Bilder werden gespeichert …');
    try {
      const imgs = await storeImages(el.files);
      dayRec(date).images.push(...imgs);
      await saveDay(date);
      toast(imgs.length === 1 ? 'Bild gespeichert' : `${imgs.length} Bilder gespeichert`);
    } catch {
      toast('Bild konnte nicht gespeichert werden');
    }
    render();
  },
  ci: (el) => {
    const W = weekRec(S.weekStart);
    W[el.dataset.f] = el.value.trim();
    $('#ciText').textContent = buildCheckinText(S.weekStart);
    clearTimeout(ciTimer);
    ciTimer = setTimeout(() => db.put('weeks', W), 400);
  },
  backupFile: (el, type) => {
    if (type !== 'change' || !el.files.length) return;
    const f = el.files[0];
    el.value = '';
    importBackup(f);
  },
};

// Nur der Punkt am Check-in-Button, ohne die Ansicht neu aufzubauen
function render2Chrome() {
  const st = weekStatus(S.weekStart);
  $('#btnCheckin').classList.toggle('ready', st.complete && !S.weeks[S.weekStart]?.sent);
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) {
    if (e.target.id === 'modal') closeSheet();
    return;
  }
  const act = el.dataset.act;
  if (sheetCtx && el.closest('#sheet')) {
    if (sheetCtx.acts && sheetCtx.acts[act]) sheetCtx.acts[act](el, e);
    return;
  }
  if (ACT[act]) ACT[act](el, e);
});

function onInput(e) {
  const el = e.target.closest && e.target.closest('[data-in]');
  if (!el) return;
  const k = el.dataset.in;
  const h = sheetCtx && el.closest('#sheet') ? sheetCtx.ins && sheetCtx.ins[k] : IN[k];
  if (h) h(el, e.type, e);
}
document.addEventListener('input', onInput);
document.addEventListener('change', onInput);

// Enter in einem Zahlenfeld der Satz-Eingabe trägt den Satz ein
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const el = e.target;
  if (el.dataset && el.dataset.in === 'entry') {
    e.preventDefault();
    el.blur();
    logSet(Number(el.dataset.i));
  } else if (el.tagName === 'INPUT' && el.type !== 'file') el.blur();
});

// Vorschaubild einer Übung nicht ladbar: ausblenden statt eine Lücke zu zeigen.
// "error" steigt nicht auf, deshalb in der Capture-Phase abfangen.
document.addEventListener('error', (e) => {
  const el = e.target;
  if (!el || el.tagName !== 'IMG') return;
  if (el.classList.contains('ex-thumb') || el.classList.contains('fig-poster')) el.hidden = true;
}, true);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') tick();
  // Beim Verlassen der App das aktive Feld abschließen, damit die Eingabe gespeichert wird
  else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
});

// ---------------------------------------------------------------- Start

// Eigene Übungen und Notizen prüfen (Speicher und Backup)
function cleanLib(x) {
  const own = [];
  for (const o of Array.isArray(x && x.own) ? x.own : []) {
    const name = o && typeof o.name === 'string' ? o.name.trim().slice(0, 80) : '';
    if (!name || !GROUPS.includes(o.g) || libFind(name, own)) continue;
    own.push({ name, g: o.g, h: (Array.isArray(o.h) ? o.h : []).filter((h) => GROUPS.includes(h)), kh: o.kh === true, bw: o.bw === true });
  }
  const notes = Object.create(null);
  for (const [k, v] of Object.entries((x && x.notes) || {})) if (typeof v === 'string' && v.trim()) notes[k.slice(0, 200)] = v.slice(0, 300);
  return { own, notes };
}

async function loadData() {
  const [plan, workouts, runs, days, weeks, lib, food] = await Promise.all([
    db.kvGet('plan'), db.getAll('workouts'), db.getAll('runs'), db.getAll('days'), db.getAll('weeks'), db.kvGet('lib'), db.kvGet('food'),
  ]);
  S.lib = cleanLib(lib);
  S.food = cleanFood(food);
  S.plan = (plan && normalizePlan(plan).plan) || normalizePlan(DEFAULT_PLAN).plan;
  const newer = upgradePlan(S.plan);
  if (newer) {
    S.plan = newer;
    await db.kvSet('plan', newer);
  }
  S.workouts = workouts;
  S.runs = runs.map((r) => ({ ...r, images: r.images || [] }));
  // Ältere Tages-Einträge haben noch keine Mahlzeiten
  S.days = Object.fromEntries(days.map((d) => [d.date, { ...d, images: d.images || [], meals: d.meals || [] }]));
  S.weeks = Object.fromEntries(weeks.map((w) => [w.start, w]));
}

async function init() {
  try {
    await loadData();
  } catch (e) {
    $('#main').innerHTML = `<div class="card"><h2>Speicher nicht verfügbar</h2><p class="mut">Die App kann nicht auf den lokalen Speicher zugreifen. Im privaten Modus von Safari funktioniert sie nicht.</p></div>`;
    return;
  }
  loadUi();
  render();
  setInterval(tick, 500);
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}

  // Offline-Modus. Beim Entwickeln auf localhost nur mit ?sw, damit Änderungen sofort sichtbar sind.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && (!local || location.search.includes('sw'))) {
    // Neue Version im Hintergrund geladen: einmal neu starten, damit sie sofort aktiv ist.
    // Nicht mitten in einer Eingabe – dann gilt sie ab dem nächsten Öffnen.
    if (navigator.serviceWorker.controller) {
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded) return;
        reloaded = true;
        const el = document.activeElement;
        const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
        if (sheetCtx || typing) toast('Neue Version geladen – aktiv ab dem nächsten Öffnen');
        else location.reload();
      });
    }
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // Modell der Übungs-Figur einmal im Hintergrund holen, damit sie im Gym auch ohne Netz da ist
  setTimeout(prefetchFig, 2500);
}

init();
