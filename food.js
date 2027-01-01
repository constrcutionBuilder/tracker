// Mahlzeiten schätzen mit der Claude-App.
//
// Die App selbst spricht NICHT mit Claude und braucht keinen Schlüssel: Sie baut nur einen Prompt,
// öffnet damit die Claude-App (bzw. claude.ai) und liest die Antwort, die du aus dem Chat kopierst
// und hier einfügst. Foto und Chat bleiben in deiner Claude-App.
//
// Ablauf: "In Claude schätzen" -> Prompt liegt in der Zwischenablage und steht im neuen Chat ->
// Foto anhängen und senden -> Antwort (Code-Block) kopieren -> hier einfügen.

const FORMAT = '{"essen_erkannt": true, "name": "kurzer deutscher Name der Mahlzeit", "bestandteile": [{"name": "Bestandteil", "gramm": 0, "kcal": 0}], "kcal": 0, "kcal_min": 0, "kcal_max": 0, "protein_g": 0, "kohlenhydrate_g": 0, "fett_g": 0, "sicherheit": "hoch", "hinweis": "ein kurzer Satz zur größten Unsicherheit"}';

// Prompt für den Chat. hint: optionale Angaben zu Menge oder Zubereitung.
export function buildPrompt(hint) {
  const h = String(hint || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  return `Ich hänge ein Foto meiner Mahlzeit an. Schätze die Nährwerte für meine Ernährungs-App. Falls kein Foto dabei ist, bitte mich zuerst darum.

Vorgehen: Erkenne die Bestandteile, schätze ihre Mengen in Gramm (Teller, Besteck, Hände oder Verpackungen helfen als Größenvergleich) und rechne mit üblichen Nährwerten. Berücksichtige auch, was man kaum sieht: Öl, Butter, Soßen, Dressings, Zucker in Getränken. Sind Nährwerte auf einer Verpackung lesbar, verwende sie.${h ? `\n\nMeine Angaben dazu (sie gelten vor deiner Schätzung aus dem Bild): ${h}` : ''}

Antworte nur mit einem einzigen Code-Block, der genau dieses JSON enthält, ohne Text davor oder danach:
${FORMAT}

Regeln: Alle Zahlen sind ganze Zahlen ohne Einheit und gelten für die gesamte sichtbare Portion. "kcal" ist deine beste Schätzung, "kcal_min" und "kcal_max" sind die plausible Spanne. "sicherheit" ist "hoch", "mittel" oder "niedrig". Höchstens 8 Bestandteile, Getränke zählen mit. Alle Texte auf Deutsch. Ist auf dem Bild kein Essen oder Getränk zu erkennen, antworte nur mit {"essen_erkannt": false, "hinweis": "kurzer Grund"}.`;
}

// Wurde statt der Antwort versehentlich der Prompt selbst eingefügt? (Er liegt ja in der Zwischenablage.)
export const isPrompt = (text) => String(text || '').includes('Antworte nur mit einem einzigen Code-Block');

// Arten von Mahlzeiten in der Reihenfolge des Tages: [Schlüssel, Name, Kurzname für den Umschalter]
export const MEAL_CATS = [
  ['fruehstueck', 'Frühstück', 'Frühstück'],
  ['mittag', 'Mittagessen', 'Mittag'],
  ['abend', 'Abendessen', 'Abend'],
  ['snack', 'Snack', 'Snack'],
];

// Vorschlag nach Uhrzeit: 5–10:30 Frühstück, 11:30–15 Mittagessen, 17:30–22 Abendessen, dazwischen und nachts Snack
export function catByTime(ts) {
  const d = new Date(ts);
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 10.5) return 'fruehstueck';
  if (h >= 11.5 && h < 15) return 'mittag';
  if (h >= 17.5 && h < 22) return 'abend';
  return 'snack';
}

// Art einer gespeicherten Mahlzeit; ältere Einträge ohne Angabe werden nach ihrer Uhrzeit eingeordnet
export const mealCat = (m) => (MEAL_CATS.some(([k]) => k === m.cat) ? m.cat : catByTime(m.ts));

// Adresse, die einen neuen Chat mit vorbereitetem Prompt öffnet. Ist die Claude-App installiert,
// öffnet das Handy sie in der Regel direkt; sonst claude.ai im Browser. Der Prompt enthält keine
// persönlichen Daten außer dem freiwilligen Hinweis.
export const claudeUrl = (prompt) => `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Zahl aus der Antwort: 650, "650", "ca. 650 kcal", "45,5 g", "1.200"
export function toNum(v, lo, hi) {
  if (typeof v === 'string') {
    const m = v.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.').match(/-?\d+(\.\d+)?/);
    v = m ? Number(m[0]) : NaN;
  }
  return typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null;
}

// Alle vollständigen {...} im Text, der Reihe nach (Klammern in Zeichenketten zählen nicht)
function objects(t) {
  const out = [];
  let depth = 0, start = 0, inStr = false, skip = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inStr) {
      if (skip) skip = false;
      else if (c === '\\') skip = true;
      else if (c === '"') inStr = false;
    } else if (c === '"' && depth) inStr = true;
    else if (c === '{') {
      if (!depth++) start = i;
    } else if (c === '}' && depth && !--depth) out.push(t.slice(start, i + 1));
  }
  return out;
}

// Claude soll reines JSON im Code-Block liefern; beim Kopieren kommt manchmal Text drumherum mit.
// Typografische Anführungszeichen (vom Handy beim Einfügen ersetzt) werden zurückverwandelt.
export function extractJson(text) {
  const t = String(text || '').replace(/[\u201c\u201d\u201e\u201f]/g, '"').trim();
  let first = null;
  for (const s of [t, ...objects(t)]) {
    try {
      const o = JSON.parse(s);
      if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
      if ('essen_erkannt' in o || 'kcal' in o) return o;
      first = first || o;
    } catch {}
  }
  return first;
}

// Antworttext -> geprüfte Schätzung. null = nicht lesbar. { food: false } = kein Essen auf dem Bild.
export function parseEstimate(text) {
  const o = extractJson(text);
  if (!o) return null;
  const note = str(o.hinweis, 300);
  if (o.essen_erkannt === false || o.essen_erkannt === 'false') return { food: false, note };
  const items = (Array.isArray(o.bestandteile) ? o.bestandteile : [])
    .filter((x) => x && typeof x === 'object')
    .map((x) => ({ name: str(x.name, 80), g: toNum(x.gramm, 0, 5000), kcal: toNum(x.kcal, 0, 20000) }))
    .filter((x) => x.name)
    .slice(0, 12)
    .map((x) => ({ name: x.name, g: x.g == null ? null : Math.round(x.g), kcal: x.kcal == null ? null : Math.round(x.kcal) }));
  const macro = (v) => {
    const n = toNum(v, 0, 2000);
    return n == null ? null : Math.round(n * 10) / 10;
  };
  const protein = macro(o.protein_g);
  const carbs = macro(o.kohlenhydrate_g);
  const fat = macro(o.fett_g);
  let kcal = toNum(o.kcal, 0, 20000);
  // Fehlt die Summe: aus den Bestandteilen oder aus den Makros rechnen
  if (kcal == null && items.length && items.every((x) => x.kcal != null)) kcal = items.reduce((a, x) => a + x.kcal, 0);
  if (kcal == null && protein != null && carbs != null && fat != null) kcal = protein * 4 + carbs * 4 + fat * 9;
  if (kcal == null) return null;
  kcal = Math.round(kcal);
  let min = toNum(o.kcal_min, 0, 20000);
  let max = toNum(o.kcal_max, 0, 20000);
  if (min != null && max != null && min > max) [min, max] = [max, min];
  const conf = str(o.sicherheit, 20).toLowerCase();
  return {
    food: true,
    name: str(o.name, 120) || 'Mahlzeit',
    items,
    kcal,
    min: min == null ? null : Math.round(Math.min(min, kcal)),
    max: max == null ? null : Math.round(Math.max(max, kcal)),
    protein,
    carbs,
    fat,
    conf: ['hoch', 'mittel', 'niedrig'].includes(conf) ? conf : null,
    note,
  };
}

// Antwort ohne JSON, z. B. "ca. 650 kcal, 45 g Protein, 60 g Kohlenhydrate, 20 g Fett" oder "600–700 kcal":
// Zahlen direkt aus dem Text lesen. Ohne Kalorienangabe gilt die Antwort als nicht lesbar.
function parseLoose(text) {
  const t = String(text || '').replace(/\.(?=\d{3}(\D|$))/g, '');
  const NUM = '(\\d+(?:[.,]\\d+)?)';
  const val = (v) => Number(v.replace(',', '.'));
  const n = (re) => {
    const m = t.match(re);
    return m ? val(m[1]) : null;
  };
  // "45 g Protein" oder "Protein: 45 g"? Was im Text zuerst kommt (Zahl oder Wort), legt die Lesart fest.
  const iWord = t.search(/\b(?:protein|eiwei(?:ß|ss)|kohlenhydrate|carbs|kh|fett|fat)/i);
  const iNum = t.search(new RegExp(`${NUM}[ \\t]*g\\b`, 'i'));
  const numFirst = iNum >= 0 && (iWord < 0 || iNum < iWord);
  const numWord = (words) => n(new RegExp(`${NUM}[ \\t]*g[ \\t]+(?:${words})`, 'i'));
  const wordNum = (words) => n(new RegExp(`\\b(?:${words})[^\\d\\n]{0,24}${NUM}[ \\t]*g\\b`, 'i'));
  const after = (words) => (numFirst ? numWord(words) ?? wordNum(words) : wordNum(words) ?? numWord(words));
  const KC = '(?:kcal|kilokalorien)';
  let kcal, min = null, max = null;
  const range = t.match(new RegExp(`${NUM}\\s*(?:–|-|bis)\\s*${NUM}\\s*${KC}`, 'i'));
  if (range) {
    [min, max] = [val(range[1]), val(range[2])].sort((x, y) => x - y);
    kcal = (min + max) / 2;
  } else {
    kcal = n(new RegExp(`${NUM}\\s*${KC}`, 'i')) ?? n(new RegExp(`(?:kcal|kalorien)[^\\d\\n]{0,24}${NUM}`, 'i'));
  }
  if (kcal == null || kcal > 20000) return null;
  const macro = (v) => (v == null || v > 2000 ? null : Math.round(v * 10) / 10);
  return {
    food: true,
    name: '',
    items: [],
    kcal: Math.round(kcal),
    min: min == null ? null : Math.round(min),
    max: max == null ? null : Math.round(max),
    protein: macro(after('protein|eiwei(?:ß|ss)')),
    carbs: macro(after('kohlenhydrate|carbs|kh')),
    fat: macro(after('fett|fat')),
    conf: null,
    note: '',
  };
}

// Eingefügte Antwort aus dem Chat -> Schätzung oder null (nicht lesbar). JSON hat Vorrang. Nur wenn die
// Antwort gar kein JSON enthält, werden Zahlen aus dem Text gelesen – ein abgeschnittenes JSON soll nicht
// halb übernommen werden.
export function parseAnswer(text) {
  const r = parseEstimate(text);
  if (r) return r;
  return String(text || '').includes('{') ? null : parseLoose(text);
}

// ----- Tagesziele, Favoriten, Protein-Mahlzeiten (reine Rechenteile, ohne Anzeige und Speicher)

// Tagesziele: [Feld, Name, Einheit, kleinster und größter Wert]. Alle sind freiwillig (null = kein Ziel).
// meals und mealP gehören zusammen: "4 Mahlzeiten mit mindestens 35 g Protein".
export const GOALS = [
  ['kcal', 'Kalorien', 'kcal', 500, 10000],
  ['protein', 'Protein', 'g', 10, 500],
  ['carbs', 'Kohlenhydrate', 'g', 10, 1500],
  ['fat', 'Fett', 'g', 10, 500],
  ['meals', 'Mahlzeiten', 'pro Tag', 1, 10],
  ['mealP', 'Protein je Mahlzeit', 'g', 5, 150],
];

export const favKey = (name) => String(name || '').trim().toLowerCase();

const r1 = (n) => Math.round(n * 10) / 10;
const inRange = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);

const FOOD_ID = /^[A-Za-z0-9_-]{1,40}$/;
const cleanCat = (c) => (MEAL_CATS.some(([k]) => k === c) ? c : 'snack');

// Ein Gericht (Werte für 1 Portion) prüfen; null = unbrauchbar
function cleanDish(f) {
  const name = str(f && f.name, 120);
  const kcal = inRange(f && f.kcal, 0, 20000);
  if (!name || kcal == null) return null;
  const out = { name, kcal: Math.round(kcal), source: f.source === 'foto' ? 'foto' : 'manuell' };
  for (const k of ['protein', 'carbs', 'fat']) out[k] = inRange(f[k], 0, 2000);
  return out;
}

// Menü: { id, name, cat, items: [Gericht, dazu portion 0.5 | 1.5 | 2, wenn nicht genau eine] }
export const MENU_MAX = 12; // Gerichte je Menü

// Gericht eines Menüs mit den Werten der gewählten Portion
export const menuItem = (x) => scaleMeal(x, portionOf(x));

// Gespeicherte oder aus einem Backup gelesene Ziele, Favoriten und Menüs prüfen; Unbrauchbares entfällt
export function cleanFood(x) {
  const goals = {};
  for (const [k, , , lo, hi] of GOALS) {
    const v = inRange(x && x.goals && x.goals[k], lo, hi);
    goals[k] = v == null ? null : Math.round(v);
  }
  const favs = [];
  for (const f of Array.isArray(x && x.favs) ? x.favs : []) {
    const dish = cleanDish(f);
    if (!dish || typeof f.id !== 'string' || !FOOD_ID.test(f.id)) continue;
    if (favs.some((y) => y.id === f.id || favKey(y.name) === favKey(dish.name))) continue;
    favs.push({ id: f.id, ...dish, cat: cleanCat(f.cat) });
    if (favs.length >= 200) break;
  }
  const menus = [];
  for (const m of Array.isArray(x && x.menus) ? x.menus : []) {
    const name = str(m && m.name, 60);
    if (!name || typeof m.id !== 'string' || !FOOD_ID.test(m.id) || !Array.isArray(m.items)) continue;
    if (menus.some((y) => y.id === m.id || favKey(y.name) === favKey(name))) continue;
    const items = [];
    for (const it of m.items.slice(0, MENU_MAX)) {
      const dish = cleanDish(it);
      if (!dish) continue;
      if (portionOf(it) !== 1) dish.portion = portionOf(it);
      items.push(dish);
    }
    if (!items.length) continue;
    menus.push({ id: m.id, name, cat: cleanCat(m.cat), items });
    if (menus.length >= 50) break;
  }
  return { goals, favs, menus };
}

// Portionen zur Auswahl: [Faktor, Anzeige]
export const PORTIONS = [[0.5, '½'], [1, '1'], [1.5, '1½'], [2, '2']];
export const portionOf = (m) => (PORTIONS.some(([f]) => f === m.portion) ? m.portion : 1);

// Nährwerte mit einem Faktor umrechnen (auch Spanne und Bestandteile einer Schätzung)
export function scaleMeal(m, f) {
  const out = { ...m, kcal: Math.round(m.kcal * f) };
  for (const k of ['protein', 'carbs', 'fat']) out[k] = m[k] == null ? null : r1(m[k] * f);
  for (const k of ['min', 'max']) if (m[k] != null) out[k] = Math.round(m[k] * f);
  if (m.items) out.items = m.items.map((x) => ({ ...x, g: x.g == null ? null : Math.round(x.g * f), kcal: x.kcal == null ? null : Math.round(x.kcal * f) }));
  return out;
}

// Eingetragene Mahlzeit auf eine Portion zurückrechnen
export function onePortion(m) {
  const p = portionOf(m);
  const out = p === 1 ? { ...m } : scaleMeal(m, 1 / p);
  delete out.portion;
  return out;
}

// Summen mehrerer Mahlzeiten (null = keine). part[k]: Der Nährwert fehlt bei mindestens einer Mahlzeit.
export function sumMeals(meals) {
  if (!meals.length) return null;
  const out = { kcal: meals.reduce((a, m) => a + m.kcal, 0), part: {}, est: meals.some((m) => m.source === 'foto') };
  for (const k of ['protein', 'carbs', 'fat']) {
    const w = meals.filter((m) => m[k] != null);
    out[k] = w.length ? r1(w.reduce((a, m) => a + m[k], 0)) : null;
    out.part[k] = w.length < meals.length;
  }
  return out;
}

// Wie viele Mahlzeiten haben mindestens min g Protein? Frühstück, Mittag- und Abendessen zählen je als
// eine Mahlzeit, auch wenn sie aus mehreren Einträgen bestehen. Snacks zählen einzeln.
export function proteinMeals(meals, min) {
  let n = 0;
  for (const [k] of MEAL_CATS) {
    const p = meals.filter((m) => mealCat(m) === k).map((m) => m.protein || 0);
    const whole = p.reduce((a, v) => a + v, 0) >= min ? 1 : 0;
    n += k === 'snack' ? Math.max(whole, p.filter((v) => v >= min).length) : whole;
  }
  return n;
}

// Protein-Ziel aus den Mahlzeiten ableiten: 'ja' | 'teilweise' | 'nein' | null (nicht zu sagen).
// Unter dem Ziel gibt es nur dann ein Urteil, wenn der Tag vollständig erfasst aussieht (mindestens 70 % der
// Ziel-Kalorien, Protein überall angegeben) – sonst würde ein halb eingetragener Tag als "nein" gelten.
export function proteinAuto(tot, goals) {
  if (!tot || !goals.protein || tot.protein == null) return null;
  const q = tot.protein / goals.protein;
  if (q >= 0.95) return 'ja';
  if (tot.part.protein || !goals.kcal || tot.kcal < goals.kcal * 0.7) return null;
  return q >= 0.7 ? 'teilweise' : 'nein';
}

// Trendlinie (kleinste Quadrate) durch [Tag, Wert]: Steigung pro Tag und Wert an einer Stelle
export function trend(pts) {
  const n = pts.length;
  if (n < 2) return null;
  const mx = pts.reduce((a, p) => a + p[0], 0) / n;
  const my = pts.reduce((a, p) => a + p[1], 0) / n;
  const sxx = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
  if (!sxx) return null;
  const k = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / sxx;
  return { k, at: (x) => my + k * (x - mx) };
}
