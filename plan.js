// Trainingsplan: Standardplan und Prüfung beim Import.
// Das Format ist in Plan-Format.md beschrieben.

import { WD } from './util.js';

export const DEFAULT_PLAN = {
  name: 'Phase 1: Aufbau (17.12.2026–19.01.2027)',
  stand: '2026-12-26',
  lauftage: ['Do', 'So'],
  einheiten: [
    {
      id: 'ok-a',
      name: 'Oberkörper A',
      kurz: 'OK A',
      untertitel: 'Brust/Schulter',
      tag: 'Mo',
      pflicht: true,
      uebungen: [
        { name: 'Bankdrücken (Langhantel)', saetze: 3, wdhMin: 6, wdhMax: 10, rir: '2', pauseSek: 150 },
        { name: 'Latzug (Obergriff)', saetze: 3, wdhMin: 8, wdhMax: 12, rir: '1–2', pauseSek: 120 },
        { name: 'Schrägbankdrücken KH (30°)', saetze: 3, wdhMin: 8, wdhMax: 12, rir: '1–2', pauseSek: 120, kurzhantel: true },
        { name: 'Rudern am Kabel, sitzend', saetze: 3, wdhMin: 8, wdhMax: 12, rir: '1–2', pauseSek: 120 },
        { name: 'Seitheben KH', saetze: 3, wdhMin: 12, wdhMax: 20, rir: '0–1', pauseSek: 90, supersatz: 'A', kurzhantel: true },
        { name: 'Bizeps-Curl KH', saetze: 3, wdhMin: 8, wdhMax: 12, rir: '1', pauseSek: 90, supersatz: 'A', kurzhantel: true },
        { name: 'Cable Crunch', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 60 },
      ],
    },
    {
      id: 'uk',
      name: 'Unterkörper + Bauch',
      kurz: 'UK',
      untertitel: 'Beine/Bauch',
      hinweis: 'Aufwärmen: 5 min Rad oder Crosstrainer, dann 2 leichte Sätze Hack-Squat. Danach die Übungen in dieser Reihenfolge.',
      tag: 'Di',
      pflicht: true,
      uebungen: [
        { name: 'Hack-Squat (Maschine)', saetze: 3, wdhMin: 6, wdhMax: 10, rir: '2', pauseSek: 150 },
        { name: 'Rückenstrecker 45° mit Gewicht', saetze: 2, wdhMin: 8, wdhMax: 12, rir: '2', pauseSek: 90 },
        { name: 'Beinbeuger liegend', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 90, supersatz: 'A' },
        { name: 'Beinstrecker', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1–2', pauseSek: 90, supersatz: 'A' },
        { name: 'Wadenheben', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 90, supersatz: 'B' },
        { name: 'Ab-Wheel', alternativen: ['Cable Crunch', 'Crunch (Maschine)'], saetze: 3, wdhMin: 8, wdhMax: 15, rir: '1', pauseSek: 90, supersatz: 'B', koerpergewicht: true },
        { name: 'Adduktoren (Maschine)', saetze: 2, wdhMin: 12, wdhMax: 20, rir: '1', pauseSek: 60, supersatz: 'C', optional: true },
        { name: 'Abduktoren (Maschine)', saetze: 2, wdhMin: 12, wdhMax: 20, rir: '1', pauseSek: 60, supersatz: 'C', optional: true },
      ],
    },
    {
      id: 'ok-c',
      name: 'Oberkörper C',
      kurz: 'OK C',
      untertitel: 'optional',
      tag: 'Mi',
      pflicht: false,
      uebungen: [
        { name: 'Schrägbank-Brustpresse (Maschine)', alternativen: ['Kabel-Flys'], saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 90 },
        { name: 'Latzug einarmig am Kabel', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 60, proSeite: true },
        { name: 'Reverse Flys', alternativen: ['Face Pulls'], saetze: 3, wdhMin: 12, wdhMax: 20, rir: '1', pauseSek: 60 },
        { name: 'Seitheben Kabel', saetze: 3, wdhMin: 12, wdhMax: 20, rir: '0–1', pauseSek: 60, supersatz: 'A' },
        { name: 'Hammer-Curls', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '0–1', pauseSek: 60, supersatz: 'A', kurzhantel: true },
        { name: 'Cable Crunch', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 60 },
      ],
    },
    {
      id: 'ok-b',
      name: 'Oberkörper B',
      kurz: 'OK B',
      untertitel: 'Rücken/Bizeps',
      tag: 'Fr',
      pflicht: true,
      uebungen: [
        { name: 'Klimmzüge (ggf. assistiert)', alternativen: ['Latzug eng/neutral'], saetze: 3, wdhMin: 6, wdhMax: 10, rir: '2', pauseSek: 150, koerpergewicht: true },
        { name: 'Brustpresse (Maschine)', saetze: 3, wdhMin: 8, wdhMax: 12, rir: '1–2', pauseSek: 120 },
        { name: 'Rudern brustgestützt (Maschine/T-Bar)', saetze: 3, wdhMin: 8, wdhMax: 12, rir: '1–2', pauseSek: 120 },
        { name: 'Schulterdrücken KH, sitzend', saetze: 2, wdhMin: 8, wdhMax: 12, rir: '2', pauseSek: 120, kurzhantel: true },
        { name: 'Seitheben Kabel', saetze: 3, wdhMin: 12, wdhMax: 20, rir: '0–1', pauseSek: 90, supersatz: 'A' },
        { name: 'Trizeps über Kopf am Seil', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 90, supersatz: 'A' },
        { name: 'Bizeps-Curl am Kabel', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 60, supersatz: 'B' },
        { name: 'Hanging Knee Raises', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 60, supersatz: 'B', koerpergewicht: true },
      ],
    },
  ],
  // Wochen, die vom normalen Plan abweichen (ab = Montag). saetze = höchstens so viele Sätze je Übung,
  // tage = anderer Tag je Einheit (null: entfällt), hinweise = Zusatz je Einheit
  wochen: [
    {
      ab: '2026-12-28',
      titel: 'Rückkehrwoche',
      hinweis: 'Nur, wenn du beschwerdefrei bist. 2 Sätze pro Übung, RIR 3, Oberkörper C entfällt.',
      saetze: 2,
      rir: '3',
      tage: { 'ok-c': null, 'ok-b': 'Sa' },
      hinweise: { 'ok-a': 'Mit den neuen Gewichten arbeiten, z. B. Bankdrücken 55 kg und Seitheben eine Stufe leichter.', uk: 'Startwerte erfassen.' },
    },
    {
      ab: '2027-01-04',
      hinweise: { uk: 'Falls am Sonntag der Schwellentest ansteht: Hack-Squat und Beinstrecker mit RIR 3.' },
    },
    {
      ab: '2027-01-11',
      hinweise: {
        'ok-a': 'Bei guter Erholung ab jetzt 1 Satz Seitheben mehr.',
        'ok-b': 'Bei guter Erholung ab jetzt 1 Satz Seitheben mehr.',
        uk: 'Donnerstag ist Zone-2-Benchmark: Hack-Squat und Beinstrecker mit RIR 3.',
      },
    },
  ],
  laeufe: [
    { datum: '2026-12-20', titel: 'Wiedereinstieg', inhalt: '16 min locker + 11,5 min schnell' },
    { datum: '2026-12-31', titel: 'Wiedereinstieg', inhalt: '20–25 min locker, flach (nur wenn seit mindestens 2 Tagen beschwerdefrei)' },
    { datum: '2027-01-03', titel: 'locker', inhalt: '30 min, Anstieg gehen, keine Steigerungen. Puls bis 156' },
    { datum: '2027-01-07', titel: 'locker + Steigerungen', inhalt: '25–30 min, danach 4 × 20 s Steigerung, dazwischen 60–90 s gehen. Puls bis 156' },
    { datum: '2027-01-10', titel: 'Schwellentest oder 35 min locker', inhalt: 'Test nur, wenn die Rückkehrwoche beschwerdefrei lief und sich die Läufe normal anfühlten: 30 min so schnell, wie gleichmäßig durchhaltbar, bei Minute 10 doppelt tippen. Sonst Test am 17.01.' },
    { datum: '2027-01-14', titel: 'Zone-2-Benchmark #1', inhalt: '30 min am Stück in Zone 2, flach (Spanne aus dem Test, sonst 142–156), bei Minute 5 und 25 doppelt tippen, danach 5 min gehen' },
    { datum: '2027-01-17', titel: '40–45 min locker + 4 Steigerungen oder Schwellentest', inhalt: 'Test, falls er am 10.01. nicht stattfand' },
  ],
};

const str = (v) => (v == null ? '' : String(v).trim());

const slug = (s) =>
  str(s)
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// "Oberkörper A" -> "OA" (Kürzel für die Wochenleiste, falls im Plan keins steht)
const initials = (s) =>
  str(s).split(/[^A-Za-zÄÖÜäöüß0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase()).join('').slice(0, 4);

const normTag = (v) => {
  const t = str(v).slice(0, 2).toLowerCase();
  return WD.find((w) => w.toLowerCase() === t) || null;
};

// "2:30" oder 150 -> Sekunden
function parsePause(x) {
  const v = x.pauseSek ?? x.pause;
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Math.round(v);
  const m = String(v).match(/^(\d+):(\d{1,2})$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n) : null;
}

// wdhMin/wdhMax oder wdh: "8–12" | "10" | [8, 12]
function parseWdh(x) {
  let lo = x.wdhMin, hi = x.wdhMax;
  if (lo == null && hi == null && x.wdh != null) {
    if (Array.isArray(x.wdh)) [lo, hi] = x.wdh;
    else {
      const m = String(x.wdh).match(/(\d+)\D+(\d+)/) || String(x.wdh).match(/(\d+)/);
      if (m) { lo = m[1]; hi = m[2] ?? m[1]; }
    }
  }
  lo = Number(lo); hi = Number(hi ?? lo);
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo < 1 || hi < lo) return null;
  return [Math.round(lo), Math.round(hi)];
}

// Prüft einen eingefügten Plan. Rückgabe: { plan, errors }
export function normalizePlan(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { plan: null, errors: ['Das ist kein gültiges JSON-Objekt.'] };
  }
  if (!Array.isArray(raw.einheiten) || !raw.einheiten.length) {
    return { plan: null, errors: ['„einheiten“ fehlt oder ist leer.'] };
  }
  const ids = new Set();
  const einheiten = raw.einheiten.map((u, i) => {
    u = u || {};
    const name = str(u.name);
    if (!name) errors.push(`Einheit ${i + 1}: „name“ fehlt.`);
    const id = str(u.id) || slug(name) || `einheit-${i + 1}`;
    if (ids.has(id)) errors.push(`Einheit „${name}“: id „${id}“ kommt doppelt vor.`);
    ids.add(id);
    const tag = u.tag == null || u.tag === '' ? null : normTag(u.tag);
    if (u.tag && !tag) errors.push(`Einheit „${name}“: „tag“ muss Mo, Di, Mi, Do, Fr, Sa oder So sein.`);
    const list = Array.isArray(u.uebungen) ? u.uebungen : [];
    if (!list.length) errors.push(`Einheit „${name}“: keine Übungen.`);
    const uebungen = list.map((x, j) => {
      x = x || {};
      const xn = str(x.name);
      const where = `Einheit „${name}“, Übung ${j + 1}${xn ? ` (${xn})` : ''}`;
      if (!xn) errors.push(`${where}: „name“ fehlt.`);
      const saetze = Math.round(Number(x.saetze));
      if (!Number.isFinite(saetze) || saetze < 1) errors.push(`${where}: „saetze“ fehlt oder ist keine Zahl.`);
      const wdh = parseWdh(x);
      if (!wdh) errors.push(`${where}: Wiederholungen fehlen (wdhMin und wdhMax).`);
      const pauseSek = parsePause(x);
      if (pauseSek == null || pauseSek < 0) errors.push(`${where}: „pauseSek“ fehlt (Pause in Sekunden).`);
      const out = {
        name: xn,
        saetze,
        wdhMin: wdh ? wdh[0] : 0,
        wdhMax: wdh ? wdh[1] : 0,
        rir: str(x.rir),
        pauseSek: pauseSek ?? 0,
      };
      if (x.supersatz != null && str(x.supersatz)) out.supersatz = str(x.supersatz);
      if (x.kurzhantel) out.kurzhantel = true;
      if (x.koerpergewicht) out.koerpergewicht = true;
      if (x.proSeite) out.proSeite = true;
      if (x.optional) out.optional = true;
      if (x.leicht) out.leicht = true;
      if (Array.isArray(x.alternativen)) {
        const alt = x.alternativen.map(str).filter(Boolean);
        if (alt.length) out.alternativen = alt;
      }
      const schritt = Number(x.schritt);
      if (Number.isFinite(schritt) && schritt > 0) out.schritt = schritt;
      if (str(x.hinweis)) out.hinweis = str(x.hinweis);
      return out;
    });
    const out = { id, name, kurz: str(u.kurz) || initials(name), untertitel: str(u.untertitel), tag, pflicht: u.pflicht !== false, uebungen };
    if (str(u.hinweis)) out.hinweis = str(u.hinweis);
    return out;
  });

  let lauftage = Array.isArray(raw.lauftage) ? raw.lauftage.map(normTag).filter(Boolean) : null;
  if (!lauftage) lauftage = ['Do', 'So'];

  const laeufe = (Array.isArray(raw.laeufe) ? raw.laeufe : [])
    .filter((l) => l && /^\d{4}-\d{2}-\d{2}$/.test(str(l.datum)))
    .map((l) => ({ datum: str(l.datum), titel: str(l.titel), inhalt: str(l.inhalt) }));

  const wochen = (Array.isArray(raw.wochen) ? raw.wochen : [])
    .filter((w) => w && /^\d{4}-\d{2}-\d{2}$/.test(str(w.ab)))
    .map((w) => {
      const out = { ab: str(w.ab), titel: str(w.titel), hinweis: str(w.hinweis), tage: {}, hinweise: {} };
      const n = Math.round(Number(w.saetze));
      if (n >= 1) out.saetze = n;
      if (str(w.rir)) out.rir = str(w.rir);
      for (const [k, v] of Object.entries(w.tage || {})) if (ids.has(k)) out.tage[k] = normTag(v);
      for (const [k, v] of Object.entries(w.hinweise || {})) if (ids.has(k) && str(v)) out.hinweise[k] = str(v);
      return out;
    });

  const plan = { name: str(raw.name) || 'Trainingsplan', lauftage, einheiten, laeufe, wochen };
  if (str(raw.stand)) plan.stand = str(raw.stand);
  return { plan: errors.length ? null : plan, errors };
}

// Text aus dem Import-Feld -> Plan. Codeblock-Zäune (```json) werden ignoriert.
export function parsePlanText(text) {
  const a = text.indexOf('{');
  const b = text.lastIndexOf('}');
  if (a < 0 || b <= a) return { plan: null, errors: ['Kein JSON gefunden. Der Plan muss mit { beginnen und mit } enden.'] };
  let raw;
  try {
    raw = JSON.parse(text.slice(a, b + 1));
  } catch (e) {
    return { plan: null, errors: [`JSON ist nicht lesbar: ${e.message}`] };
  }
  return normalizePlan(raw);
}

// Die Einheiten, wie sie in der Woche ab Montag `mon` gelten (Abweichungen aus plan.wochen eingerechnet)
export const weekRule = (plan, mon) => (plan.wochen || []).find((w) => w.ab === mon) || null;
export function unitsOf(plan, mon) {
  const w = weekRule(plan, mon);
  if (!w) return plan.einheiten;
  return plan.einheiten.map((u) => {
    const out = { ...u };
    if (u.id in w.tage) {
      out.tag = w.tage[u.id];
      if (!out.tag) { out.pflicht = false; out.untertitel = 'entfällt diese Woche'; }
    }
    const h = [w.saetze || w.rir ? [w.titel, w.hinweis].filter(Boolean).join(': ') : '', u.hinweis, w.hinweise[u.id]].filter(Boolean).join(' ');
    if (h) out.hinweis = h;
    if (w.saetze || w.rir) {
      out.uebungen = u.uebungen.map((x) => ({ ...x, saetze: w.saetze ? Math.min(x.saetze, w.saetze) : x.saetze, rir: w.rir || x.rir, leicht: true }));
    }
    return out;
  });
}

// Gespeicherter Stand von Phase 1 (z. B. nach einem dauerhaften Übungstausch) -> neuer Stand: Unterkörper, Läufe und
// Wochen kommen neu, Änderungen an den Oberkörper-Einheiten bleiben. Andere Pläne bleiben unberührt (null).
export function upgradePlan(plan) {
  const D = normalizePlan(DEFAULT_PLAN).plan;
  if (!/^Phase 1\b/.test(plan.name) || (plan.stand || '') >= D.stand || !plan.einheiten.some((u) => u.id === 'uk')) return null;
  const einheiten = plan.einheiten.map((u) => {
    if (u.id === 'uk') return D.einheiten.find((x) => x.id === 'uk');
    return { ...u, uebungen: u.uebungen.map((x) => (x.name === 'Rudern am Kabel, sitzend' && x.wdhMin === 10 && x.wdhMax === 12 ? { ...x, wdhMin: 8 } : x)) };
  });
  return { ...plan, einheiten, lauftage: D.lauftage, laeufe: D.laeufe, wochen: D.wochen, stand: D.stand };
}
