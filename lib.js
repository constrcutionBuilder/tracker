// Übungsbibliothek: alle Übungen nach Muskelgruppe. Grundlage für Tausch-Vorschläge, den Wochen-Überblick
// „Sätze pro Muskelgruppe" und die Aufwärmsätze. Eigene Übungen kommen aus dem Speicher dazu (S.lib in app.js).
//
// Felder: name (wie im Plan), g = Zielmuskel, h = Hilfsmuskeln, kh = Kurzhanteln (Gewicht je Hand),
// bw = Körpergewicht, ps = Wiederholungen je Seite, warm = schwere Grundübung mit Aufwärmsätzen,
// lh = Langhantel (Aufwärmen beginnt mit der leeren Stange, 20 kg)

export const GROUPS = ['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Quadrizeps', 'Beinrückseite', 'Gesäß', 'Adduktoren', 'Waden', 'Bauch'];

const e = (name, g, h, o) => ({ name, g, h: h ? h.split(' ') : [], ...o });
const kh = { kh: true }, bw = { bw: true }, ps = { ps: true }, warm = { warm: true }, lh = { warm: true, lh: true };

export const LIB = [
  // Übungen mit Figur und Anleitung stehen mit demselben Namen in figur.js
  e('Bankdrücken (Langhantel)', 'Brust', 'Schultern Trizeps', lh),
  e('Schrägbankdrücken KH (30°)', 'Brust', 'Schultern Trizeps', { ...kh, ...warm }),
  e('Schrägbank-Brustpresse (Maschine)', 'Brust', 'Schultern Trizeps'),
  e('Brustpresse (Maschine)', 'Brust', 'Schultern Trizeps', warm),
  e('Kabel-Flys', 'Brust', 'Schultern'),
  e('Latzug (Obergriff)', 'Rücken', 'Bizeps'),
  e('Latzug einarmig am Kabel', 'Rücken', 'Bizeps', ps),
  e('Latzug eng/neutral', 'Rücken', 'Bizeps'),
  e('Klimmzüge (ggf. assistiert)', 'Rücken', 'Bizeps', bw),
  e('Rudern am Kabel, sitzend', 'Rücken', 'Bizeps Schultern'),
  e('Rudern brustgestützt (Maschine/T-Bar)', 'Rücken', 'Bizeps Schultern', warm),
  e('Schulterdrücken KH, sitzend', 'Schultern', 'Trizeps', { ...kh, ...warm }),
  e('Seitheben KH', 'Schultern', '', kh),
  e('Seitheben Kabel', 'Schultern', ''),
  e('Reverse Flys', 'Schultern', 'Rücken'),
  e('Face Pulls', 'Schultern', 'Rücken'),
  e('Bizeps-Curl KH', 'Bizeps', '', kh),
  e('Bizeps-Curl am Kabel', 'Bizeps', ''),
  e('Hammer-Curls', 'Bizeps', '', kh),
  e('Trizeps über Kopf am Seil', 'Trizeps', ''),
  e('Kniebeuge (Langhantel)', 'Quadrizeps', 'Gesäß Beinrückseite', lh),
  e('Hack-Squat (Maschine)', 'Quadrizeps', 'Gesäß', warm),
  e('Beinpresse', 'Quadrizeps', 'Gesäß Beinrückseite', warm),
  e('Rumänisches Kreuzheben', 'Beinrückseite', 'Gesäß Rücken', lh),
  e('Beinbeuger sitzend', 'Beinrückseite', ''),
  e('Wadenheben', 'Waden', ''),
  e('Cable Crunch', 'Bauch', ''),
  e('Ab-Wheel', 'Bauch', '', bw),
  e('Hanging Knee Raises', 'Bauch', '', bw),
  e('Bankdrücken KH', 'Brust', 'Schultern Trizeps', { ...kh, ...warm }),
  e('Schrägbankdrücken (Langhantel)', 'Brust', 'Schultern Trizeps', lh),
  e('Butterfly (Maschine)', 'Brust', 'Schultern'),
  e('Dips', 'Brust', 'Trizeps Schultern', bw),
  e('Liegestütze', 'Brust', 'Trizeps Schultern', bw),
  e('Langhantelrudern vorgebeugt', 'Rücken', 'Bizeps Schultern', lh),
  e('Rudern einarmig KH', 'Rücken', 'Bizeps Schultern', { ...kh, ...ps }),
  e('Kreuzheben (Langhantel)', 'Rücken', 'Beinrückseite Gesäß Quadrizeps', lh),
  e('Überzüge am Kabel', 'Rücken', ''),
  e('Rückenstrecker (Hyperextensions)', 'Rücken', 'Gesäß Beinrückseite', bw),
  e('Rückenstrecker 45° mit Gewicht', 'Rücken', 'Gesäß Beinrückseite'),
  e('Schulterdrücken (Maschine)', 'Schultern', 'Trizeps', warm),
  e('Schulterdrücken (Langhantel)', 'Schultern', 'Trizeps', lh),
  e('Seitheben (Maschine)', 'Schultern', ''),
  e('Butterfly Reverse (Maschine)', 'Schultern', 'Rücken'),
  e('SZ-Curls', 'Bizeps', ''),
  e('Scott-Curls (Maschine)', 'Bizeps', ''),
  e('Schrägbank-Curls KH', 'Bizeps', '', kh),
  e('Trizepsdrücken am Seil', 'Trizeps', ''),
  e('Trizepsdrücken (Stange)', 'Trizeps', ''),
  e('French Press (SZ-Stange)', 'Trizeps', ''),
  e('Enges Bankdrücken', 'Trizeps', 'Brust Schultern', lh),
  e('Beinstrecker', 'Quadrizeps', ''),
  e('Bulgarian Split Squats KH', 'Quadrizeps', 'Gesäß', { ...kh, ...ps }),
  e('Ausfallschritte KH', 'Quadrizeps', 'Gesäß Beinrückseite', { ...kh, ...ps }),
  e('Goblet Squat', 'Quadrizeps', 'Gesäß'),
  e('Frontkniebeuge (Langhantel)', 'Quadrizeps', 'Gesäß', lh),
  e('Beinbeuger liegend', 'Beinrückseite', ''),
  e('Rumänisches Kreuzheben KH', 'Beinrückseite', 'Gesäß Rücken', { ...kh, ...warm }),
  e('Hip Thrust', 'Gesäß', 'Beinrückseite', lh),
  e('Abduktoren (Maschine)', 'Gesäß', ''),
  e('Adduktoren (Maschine)', 'Adduktoren', ''),
  e('Kickbacks am Kabel', 'Gesäß', '', ps),
  e('Wadenheben sitzend', 'Waden', ''),
  e('Wadenheben an der Beinpresse', 'Waden', ''),
  e('Crunch (Maschine)', 'Bauch', ''),
  e('Beinheben liegend', 'Bauch', '', bw),
];

export const libKey = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const MAP = new Map(LIB.map((x) => [libKey(x.name), x]));
MAP.set('hackenschmidt', MAP.get('hack-squat (maschine)')); // früherer Name

// Eintrag zu einem Übungsnamen, erst aus der Sammlung, dann aus den eigenen Übungen; sonst null
export const libFind = (name, own) => MAP.get(libKey(name)) || (own || []).find((x) => libKey(x.name) === libKey(name)) || null;

// Übliche Schrittweite beim Steigern: Kurzhanteln 1 kg (ab 10 kg: 2 kg) je Hand, sonst 2,5 kg
export const stepOf = (ex, w) => ex.schritt || (ex.kurzhantel ? (w >= 10 ? 2 : 1) : 2.5);

// Gewichtsvorschlag aus den Sätzen vom letzten Mal: { w, why: 'up'|'hold'|'down' } oder null (ohne Gewicht)
export function suggestWeight(ex, sets) {
  const w = sets.length ? sets[0].weight : null;
  if (w == null || w <= 0) return null;
  const r2 = (v) => Math.round(v * 100) / 100;
  if (sets.length >= ex.saetze && sets.every((s) => s.reps >= ex.wdhMax && (s.weight ?? 0) >= w) && !ex.leicht) return { w: r2(w + stepOf(ex, w)), why: 'up' };
  const down = r2(w - stepOf(ex, w - 0.01));
  if (sets.every((s) => s.reps < ex.wdhMin) && down > 0) return { w: down, why: 'down' };
  return { w, why: 'hold' };
}

// Aufwärmsätze zum Arbeitsgewicht w: [{ w, reps }], leichter werdende Wiederholungen
export function warmups(ex, lib, w) {
  const st = ex.kurzhantel ? (w >= 20 ? 2 : 1) : 2.5;
  const min = lib && lib.lh ? 20 : st;
  const out = lib && lib.lh && w > 30 ? [{ w: 20, reps: 10, bar: true }] : [];
  for (const [p, reps] of [[0.5, 8], [0.7, 5], [0.85, 2]]) {
    const v = Math.max(min, Math.round((w * p) / st) * st);
    if (v < w && !out.some((x) => x.w >= v)) out.push({ w: v, reps });
  }
  return out;
}
