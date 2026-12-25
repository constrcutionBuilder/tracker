// Läufe: Zeit und Pace rechnen, Werte aus einem Screenshot über die Claude-App lesen (Ablauf wie in food.js:
// Prompt kopieren, Screenshot in Claude anhängen, Antwort hier einfügen – die App selbst spricht nicht mit Claude).
import { extractJson, toNum } from './food.js';
import { mmss } from './util.js';

// Eingabe -> Sekunden. "35:20", "1:02:10"; auch "35,20" und "35.20", weil die Zahlentastatur keinen Doppelpunkt hat;
// "35" = Minuten. null = leer oder nicht lesbar (z. B. "35:7" oder "35:75").
export function parseTime(v) {
  const p = String(v ?? '').trim().split(/[:.,]/);
  if (!/^\d{1,3}$/.test(p[0]) || p.length > 3 || p.slice(1).some((x) => !/^[0-5]\d$/.test(x))) return null;
  const n = p.map(Number);
  const s = n.length === 3 ? n[0] * 3600 + n[1] * 60 + n[2] : n[0] * 60 + (n[1] || 0);
  return s > 0 && s <= 86400 ? s : null;
}

export const pace = (r) => (r.km > 0 && r.sec > 0 ? r.sec / r.km : null); // Sekunden je Kilometer
export const paceText = (s) => `${mmss(s)} min/km`;

const between = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
// Werte eines Laufs prüfen (Speicher, Backup, Formular): { km, sec, hr, hrMax }, sonst jeweils null
export function cleanRun(r) {
  const km = between(r.km, 0.05, 500);
  const int = (v, lo, hi) => (between(v, lo, hi) == null ? null : Math.round(v));
  return { km: km == null ? null : Math.round(km * 100) / 100, sec: int(r.sec, 1, 86400), hr: int(r.hr, 30, 250), hrMax: int(r.hrMax, 30, 250) };
}

export const runPrompt = () => `Ich hänge einen oder mehrere Screenshots eines Laufs aus meiner Lauf-App an. Lies die Werte für meine Trainings-App ab. Falls kein Screenshot dabei ist, bitte mich zuerst darum.

Antworte nur mit einem einzigen Code-Block, der genau dieses JSON enthält, ohne Text davor oder danach:
{"lauf_erkannt": true, "distanz_km": 0.0, "zeit": "mm:ss oder h:mm:ss", "puls_schnitt": 0, "puls_max": 0}

Regeln: Nimm die reine Laufzeit (Trainingszeit oder Bewegungszeit), falls mehrere Zeiten da stehen. Lies nur ab, was wirklich zu sehen ist, und schätze nichts: Fehlt ein Wert, setze null. Ist kein Lauf zu erkennen, setze "lauf_erkannt" auf false.`;

// Antwort -> { km, sec, hr, hrMax }, { run: false } wenn kein Lauf erkannt wurde, null wenn nicht lesbar
export function parseRun(text) {
  const o = extractJson(text);
  if (!o) return null;
  if (o.lauf_erkannt === false || o.lauf_erkannt === 'false') return { run: false };
  const n = (v, hi) => (typeof v === 'string' && !/\d/.test(v) ? null : toNum(v, 0, hi));
  const r = cleanRun({ km: n(o.distanz_km, 500), sec: parseTime(o.zeit), hr: n(o.puls_schnitt, 250), hrMax: n(o.puls_max, 250) });
  return r.km == null && r.sec == null && r.hr == null && r.hrMax == null ? null : r;
}
