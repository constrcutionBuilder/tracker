// Trainingsplan: Standardplan und Prüfung beim Import.
// Das Format ist in Plan-Format.md beschrieben.

import { WD } from './util.js';

export const DEFAULT_PLAN = {
  name: 'Phase 1: Aufbau (17.12.2026–19.01.2027)',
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
        { name: 'Rudern am Kabel, sitzend', saetze: 3, wdhMin: 10, wdhMax: 12, rir: '1–2', pauseSek: 120 },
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
      tag: 'Di',
      pflicht: true,
      hinweis: 'RIR bei Kniebeuge und Kreuzheben bewusst höher, damit die Beine am Donnerstag laufen können.',
      uebungen: [
        { name: 'Kniebeuge (Langhantel)', alternativen: ['Hackenschmidt'], saetze: 3, wdhMin: 6, wdhMax: 10, rir: '2–3', pauseSek: 150 },
        { name: 'Rumänisches Kreuzheben', saetze: 3, wdhMin: 8, wdhMax: 10, rir: '2–3', pauseSek: 150 },
        { name: 'Beinpresse', saetze: 2, wdhMin: 10, wdhMax: 15, rir: '2', pauseSek: 120 },
        { name: 'Beinbeuger sitzend', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 90 },
        { name: 'Wadenheben', saetze: 3, wdhMin: 10, wdhMax: 15, rir: '1', pauseSek: 90, supersatz: 'A' },
        { name: 'Ab-Wheel', saetze: 3, wdhMin: 6, wdhMax: 12, rir: '1–2', pauseSek: 90, supersatz: 'A', koerpergewicht: true },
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
  laeufe: [
    { datum: '2026-12-20', titel: 'Wiedereinstieg', inhalt: '20–25 min locker, flach' },
    { datum: '2026-12-24', titel: 'locker', inhalt: '25 min flach (morgens)' },
    { datum: '2026-12-27', titel: 'locker', inhalt: '35 min Standardrunde' },
    { datum: '2026-12-31', titel: 'locker', inhalt: '30 min flach' },
    { datum: '2027-01-03', titel: 'locker', inhalt: '35 min Standardrunde' },
    { datum: '2027-01-07', titel: 'locker + Steigerungen', inhalt: '25 min, danach 4 × 20 s zügig (kein Sprint), 90 s gehen/traben dazwischen' },
    { datum: '2027-01-10', titel: 'Schwellentest (nur mit Brustgurt)', inhalt: '10 min einlaufen, 30 min Test, 5–10 min auslaufen, flach' },
    { datum: '2027-01-14', titel: 'Zone-2-Benchmark #1', inhalt: '30 min am Stück in Zone 2, flach, danach 5 min gehen' },
    { datum: '2027-01-17', titel: 'locker lang', inhalt: '45 min, Standardrunde mit Schlenker' },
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

  const plan = { name: str(raw.name) || 'Trainingsplan', lauftage, einheiten, laeufe };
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
