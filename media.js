// Übungsbilder: Vorschaubild und Animation (Ausführung) zu jeder Übung.
//
// Quelle und Rechte: © Gym visual — https://gymvisual.com/
// Die Dateien (180×180) liegen NICHT in diesem Repository. Die App lädt sie aus dem Repository
// hasaneyldrm/exercises-dataset, das sie mit Erlaubnis von Gym visual bereitstellt, und der
// Service Worker merkt sie sich für die Offline-Nutzung. Der Hinweis MEDIA_CREDIT muss überall
// stehen bleiben, wo die Bilder gezeigt werden.
//
// Auf eigene (gekaufte) Dateien umstellen: Dateien als <Name>.jpg und <Name>.gif in einen Ordner
// "media/" legen, BASE auf 'media/' setzen, IMG_DIR und GIF_DIR auf '' und die Ausnahme für
// raw.githubusercontent.com in index.html (Content-Security-Policy) wieder entfernen.

export const MEDIA_CREDIT = '© Gym visual — https://gymvisual.com/';

const BASE = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/7455efae41b330c265e7cd4b78dfa848e7ce5ebd/';
const IMG_DIR = 'images/';
const GIF_DIR = 'videos/';

// Übungsname im Plan -> Dateiname ohne Endung
const FILES = [
  ['Bankdrücken (Langhantel)', '0025-EIeI8Vf'],
  ['Latzug (Obergriff)', '0197-qdRxqCj'],
  ['Schrägbankdrücken KH (30°)', '0314-ns0SIbU'],
  ['Rudern am Kabel, sitzend', '0861-fUBheHs'],
  ['Seitheben KH', '0334-DsgkuIt'],
  ['Bizeps-Curl KH', '0294-NbVPDMW'],
  ['Cable Crunch', '0175-WW95auq'],
  ['Kniebeuge (Langhantel)', '0043-qXTaZnJ'],
  ['Hackenschmidt', '0743-Qa55kX1'],
  ['Rumänisches Kreuzheben', '0085-wQ2c4XD'],
  ['Beinpresse', '0739-10Z2DXU'],
  ['Beinbeuger sitzend', '0599-Zg3XY7P'],
  ['Wadenheben', '0605-ykUOVze'],
  ['Ab-Wheel', '0857-NAgVB3t'],
  ['Schrägbank-Brustpresse (Maschine)', '1299-jHAnWmT'],
  ['Kabel-Flys', '0188-xLYSdtg'],
  ['Latzug einarmig am Kabel', '3563-U5INZY6'],
  ['Reverse Flys', '0602-myfUsKf'],
  ['Face Pulls', '0233-ZfyAGhK'],
  ['Seitheben Kabel', '0192-wEulIzp'],
  ['Hammer-Curls', '0313-slDvUAU'],
  ['Klimmzüge (ggf. assistiert)', '0652-lBDjFxJ'],
  ['Latzug eng/neutral', '2616-4c9BhzB'],
  ['Brustpresse (Maschine)', '0577-T0yTjgW'],
  ['Rudern brustgestützt (Maschine/T-Bar)', '1350-7I6LNUG'],
  ['Schulterdrücken KH, sitzend', '0405-znQUdHY'],
  ['Trizeps über Kopf am Seil', '0194-2IxROQ1'],
  ['Bizeps-Curl am Kabel', '0868-G08RZcQ'],
  ['Hanging Knee Raises', '0472-I3tsCnC'],
];

// "Bankdrücken (Langhantel)" -> "bankdruecken langhantel"
const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const noParens = (s) => String(s || '').replace(/\([^)]*\)/g, ' ');

// Jede Übung ist unter dem vollen Namen und unter dem Namen ohne Klammerzusatz zu finden.
const MAP = new Map();
for (const [name, file] of FILES) MAP.set(norm(name), file);
for (const [name, file] of FILES) {
  const short = norm(noParens(name));
  if (short && !MAP.has(short)) MAP.set(short, file);
}

// Bild und Animation zu einem Übungsnamen, oder null, wenn es keine gibt
export function mediaFor(name) {
  const file = MAP.get(norm(name)) || MAP.get(norm(noParens(name)));
  if (!file) return null;
  return { img: `${BASE}${IMG_DIR}${file}.jpg`, gif: `${BASE}${GIF_DIR}${file}.gif` };
}

// Lädt Bilder im Hintergrund vor, damit sie später auch ohne Netz da sind (der Service Worker speichert sie).
const requested = new Set();
export function preloadMedia(names) {
  if (navigator.onLine === false) return;
  for (const name of names) {
    const m = mediaFor(name);
    if (!m) continue;
    for (const url of [m.img, m.gif]) {
      if (requested.has(url)) continue;
      requested.add(url);
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onerror = () => requested.delete(url);
      im.src = url;
    }
  }
}
