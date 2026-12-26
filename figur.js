// Übungs-Figur: zu jeder Übung eine bewegte 3D-Anatomie-Figur (Zielmuskel grün, Hilfsmuskel blau),
// ein Vorschaubild für die Kopfzeile der Übungskarte und eine Kurzanleitung.
//
// Aufbau: Die Dateien fig/fig-*.js sind klassische Skripte und legen alles unter window.Fig3D ab. Sie und das
// Modell (fig/figur-v1.bin, ca. 2,8 MB) werden erst geladen, wenn zum ersten Mal eine Übungskarte offen ist.
// Es gibt genau EINE Zeichenfläche (WebGL 2). Die App zeichnet ihre Ansicht bei jeder Änderung neu; danach hängt
// mountFig() die Zeichenfläche wieder in die offene Karte (Platzhalter: <div class="fig-stage" data-fig="…">).
// Solange die Figur nicht bereit ist oder das Gerät kein WebGL 2 kann, bleibt dort das Vorschaubild stehen.
//
// Rechte: Anatomie-Daten aus BodyParts3D, CC BY 4.0 (siehe fig/LIZENZ.md). FIG_CREDIT muss in der App sichtbar bleiben.
// Neues Modell: unter neuem Namen ablegen (figur-v2.bin) und MODEL_URL anpassen. Der Service Worker merkt sich
// Modelle dauerhaft unter ihrem Namen (siehe sw.js).

export const FIG_CREDIT = 'BodyParts3D, © The Database Center for Life Science, CC BY 4.0';

const MODEL_URL = 'fig/figur-v1.bin';
const SCRIPTS = ['fig/fig-rig.js', 'fig/fig-ex.js', 'fig/fig-guide.js', 'fig/fig-text.js', 'fig/fig-gl.js'];
const REP_MS = 3400;      // Dauer einer Wiederholung
const FRAME_MS = 33;      // höchstens etwa 30 Bilder je Sekunde: reicht für die ruhige Bewegung und schont den Akku
const MAX_DPR = 3;        // Zeichenfläche in voller Bildschirmauflösung (iPhone: 3 Pixel je Punkt), sonst wirkt die Figur unscharf
const START_PHASE = 0.3;  // in dieser Stellung sind auch die Vorschaubilder gezeichnet

// Übungsname im Plan -> Kennung der Figur (fig/fig-ex.js) und Name des Vorschaubilds (fig/thumbs/<Kennung>.webp)
const IDS = [
  ['Bankdrücken (Langhantel)', 'bench'],
  ['Latzug (Obergriff)', 'latpull'],
  ['Schrägbankdrücken KH (30°)', 'incline'],
  ['Rudern am Kabel, sitzend', 'row'],
  ['Seitheben KH', 'lateral'],
  ['Bizeps-Curl KH', 'curl'],
  ['Cable Crunch', 'crunch'],
  ['Kniebeuge (Langhantel)', 'squat'],
  ['Hack-Squat (Maschine)', 'hack'],
  ['Hackenschmidt', 'hack'], // früherer Name
  ['Rumänisches Kreuzheben', 'rdl'],
  ['Beinpresse', 'legpress'],
  ['Beinbeuger sitzend', 'legcurl'],
  ['Wadenheben', 'calf'],
  ['Ab-Wheel', 'wheel'],
  ['Schrägbank-Brustpresse (Maschine)', 'inclmach'],
  ['Kabel-Flys', 'fly'],
  ['Latzug einarmig am Kabel', 'lat1'],
  ['Reverse Flys', 'revfly'],
  ['Face Pulls', 'face'],
  ['Seitheben Kabel', 'latcable'],
  ['Hammer-Curls', 'hammer'],
  ['Klimmzüge (ggf. assistiert)', 'pullup'],
  ['Latzug eng/neutral', 'latclose'],
  ['Brustpresse (Maschine)', 'chestpress'],
  ['Rudern brustgestützt (Maschine/T-Bar)', 'chestrow'],
  ['Schulterdrücken KH, sitzend', 'press'],
  ['Trizeps über Kopf am Seil', 'triceps'],
  ['Bizeps-Curl am Kabel', 'cablecurl'],
  ['Hanging Knee Raises', 'kneeraise'],
  ['Bankdrücken KH', 'benchdb'],
  ['Schrägbankdrücken (Langhantel)', 'inclbar'],
  ['Butterfly (Maschine)', 'pecdeck'],
  ['Dips', 'dips'],
  ['Liegestütze', 'pushup'],
  ['Langhantelrudern vorgebeugt', 'bentrow'],
  ['Rudern einarmig KH', 'onerow'],
  ['Kreuzheben (Langhantel)', 'deadlift'],
  ['Überzüge am Kabel', 'pullover'],
  ['Rückenstrecker (Hyperextensions)', 'hyper'],
  ['Rückenstrecker 45° mit Gewicht', 'hyper'],
  ['Schulterdrücken (Maschine)', 'shmach'],
  ['Schulterdrücken (Langhantel)', 'shbar'],
  ['Seitheben (Maschine)', 'latmach'],
  ['Butterfly Reverse (Maschine)', 'revpec'],
  ['SZ-Curls', 'szcurl'],
  ['Scott-Curls (Maschine)', 'scott'],
  ['Schrägbank-Curls KH', 'inclcurl'],
  ['Trizepsdrücken am Seil', 'pushrope'],
  ['Trizepsdrücken (Stange)', 'pushbar'],
  ['French Press (SZ-Stange)', 'french'],
  ['Enges Bankdrücken', 'closebench'],
  ['Beinstrecker', 'legext'],
  ['Bulgarian Split Squats KH', 'bulgarian'],
  ['Ausfallschritte KH', 'lunge'],
  ['Goblet Squat', 'goblet'],
  ['Frontkniebeuge (Langhantel)', 'frontsquat'],
  ['Beinbeuger liegend', 'lyingcurl'],
  ['Rumänisches Kreuzheben KH', 'rdldb'],
  ['Hip Thrust', 'hipthrust'],
  ['Abduktoren (Maschine)', 'abduct'],
  ['Adduktoren (Maschine)', 'adduct'],
  ['Kickbacks am Kabel', 'kickback'],
  ['Wadenheben sitzend', 'seatcalf'],
  ['Wadenheben an der Beinpresse', 'presscalf'],
  ['Crunch (Maschine)', 'crunchmach'],
  ['Beinheben liegend', 'legraise'],
];

// Platzbedarf von Figur und Gerät je Übung: [senkrecht, waagerecht] in halben Bildhöhen ab Bildmitte, über die
// ganze Bewegung und alle Drehwinkel (an gezeichneten Bildern gemessen; bei geänderten Posen neu messen).
// Damit wird die Figur so groß gezeigt, wie es die Fläche in der Karte erlaubt. Bei Übungen am oberen Seilzug
// steht senkrecht 1.00: Das Seil darf oben aus dem Bild laufen.
const FIT = {
  bench: [0.76, 0.75],
  latpull: [1.00, 0.68],
  incline: [0.81, 0.70],
  row: [0.66, 0.76],
  lateral: [0.78, 0.76],
  curl: [0.97, 0.54],
  crunch: [1.00, 0.64],
  squat: [0.94, 0.81],
  hack: [0.88, 0.88],
  rdl: [0.89, 0.73],
  legpress: [0.64, 1.02],
  legcurl: [0.85, 0.66],
  calf: [1.07, 0.41],
  wheel: [0.47, 0.99],
  inclmach: [0.85, 0.68],
  fly: [0.93, 0.84],
  lat1: [1.00, 0.59],
  revfly: [1.04, 0.78],
  face: [0.98, 0.81],
  latcable: [0.90, 0.72],
  hammer: [0.97, 0.53],
  pullup: [0.94, 0.46],
  latclose: [1.00, 0.59],
  chestpress: [0.85, 0.50],
  chestrow: [0.80, 0.70],
  press: [0.98, 0.57],
  triceps: [1.04, 0.68],
  cablecurl: [1.00, 0.51],
  kneeraise: [0.94, 0.49],
  benchdb: [0.76, 0.75],
  inclbar: [0.78, 0.68],
  pecdeck: [0.92, 0.70],
  dips: [0.96, 0.71],
  pushup: [0.48, 0.89],
  bentrow: [0.72, 0.73],
  onerow: [0.75, 0.73],
  deadlift: [0.88, 0.71],
  pullover: [1.12, 0.49],
  hyper: [0.84, 0.80],
  shmach: [0.98, 0.57],
  shbar: [0.93, 0.56],
  latmach: [1.02, 0.59],
  revpec: [1.01, 0.73],
  szcurl: [0.92, 0.72],
  scott: [0.92, 0.59],
  inclcurl: [0.90, 0.74],
  pushrope: [1.00, 0.46],
  pushbar: [1.00, 0.46],
  french: [0.75, 0.79],
  closebench: [0.77, 0.75],
  legext: [0.85, 0.65],
  bulgarian: [0.92, 0.74],
  lunge: [0.90, 0.61],
  goblet: [0.91, 0.39],
  frontsquat: [0.90, 0.76],
  lyingcurl: [0.71, 0.77],
  rdldb: [0.89, 0.39],
  hipthrust: [0.46, 0.69],
  abduct: [0.80, 0.60],
  adduct: [0.81, 0.60],
  kickback: [0.90, 0.66],
  seatcalf: [0.83, 0.60],
  presscalf: [0.60, 0.85],
  crunchmach: [0.90, 0.48],
  legraise: [0.55, 0.83],
};
function fitZoom(id, aspect) {
  const f = FIT[id];
  return f ? Math.min(1.6, Math.max(0.85, Math.min(0.93 / f[0], (0.93 * aspect) / f[1]))) : 1;
}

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
for (const [name, id] of IDS) MAP.set(norm(name), id);
for (const [name, id] of IDS) {
  const short = norm(noParens(name));
  if (short && !MAP.has(short)) MAP.set(short, id);
}

// Figur zu einem Übungsnamen: { id, thumb }, oder null, wenn es keine gibt (z. B. frei eingetragene Übung)
export function figFor(name) {
  const id = MAP.get(norm(name)) || MAP.get(norm(noParens(name)));
  return id ? { id, thumb: `fig/thumbs/${id}.webp` } : null;
}

/* ---------- Laden ---------- */

let scriptsP = null; // Skripte, der Reihe nach
let modelP = null;   // Modell
let playerP = null;  // fertiger Spieler (Zeichenfläche + Zeichenschleife)
let player = null;
let webgl2 = null;

function loadScripts() {
  if (!scriptsP) {
    scriptsP = SCRIPTS.reduce(
      (p, src) =>
        p.then(
          () =>
            new Promise((ok, fail) => {
              const s = document.createElement('script');
              s.src = src;
              s.onload = ok;
              s.onerror = () => {
                s.remove();
                fail(new Error(`Skript nicht ladbar: ${src}`));
              };
              document.head.appendChild(s);
            }),
        ),
      Promise.resolve(),
    )
      .then(() => window.Fig3D)
      .catch((e) => {
        scriptsP = null; // beim nächsten Mal neu versuchen
        throw e;
      });
  }
  return scriptsP;
}

function loadModel(F) {
  if (!modelP) {
    modelP = F.loadModel(MODEL_URL).catch((e) => {
      modelP = null;
      throw e;
    });
  }
  return modelP;
}

// Kann das Gerät WebGL 2? (eigene Probe-Fläche, die gleich wieder freigegeben wird)
function hasWebgl2() {
  if (webgl2 == null) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      webgl2 = !!gl;
      const lose = gl && gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    } catch {
      webgl2 = false;
    }
  }
  return webgl2;
}

function getPlayer() {
  if (!playerP) {
    playerP = loadScripts()
      .then((F) =>
        loadModel(F).then((model) => {
          try {
            player = makePlayer(F, model);
          } catch (e) {
            webgl2 = false; // 3D lässt sich hier nicht starten: nicht bei jedem Neuzeichnen erneut versuchen
            throw e;
          }
          return player;
        }),
      )
      .catch((e) => {
        playerP = null;
        throw e;
      });
  }
  return playerP;
}

// Muskeln und Kurzanleitung einer Übung: { primText, secText, guide: { prep, focus, avoid } } oder null
export async function figText(id) {
  const F = await loadScripts();
  const e = F.EXERCISES.find((x) => x.id === id);
  return e && e.guide ? { primText: e.primText, secText: e.secText, guide: e.guide } : null;
}

// Modell im Hintergrund holen, damit die Figur im Gym auch ohne Netz da ist (der Service Worker merkt es sich).
export async function prefetchFig() {
  if (navigator.onLine === false || playerP || modelP || !hasWebgl2()) return;
  try {
    if (window.caches && (await caches.match(MODEL_URL))) return;
    await fetch(MODEL_URL);
  } catch {
    // ohne Netz: dann eben beim ersten Öffnen einer Übung
  }
}

/* ---------- Spieler ---------- */

const ease = (p) => 0.5 - 0.5 * Math.cos(2 * Math.PI * p);

function makePlayer(F, model) {
  F.setGround(model.h.ground);
  const rig = new F.Rig(model.h);
  const canvas = document.createElement('canvas');
  canvas.className = 'fig-canvas';
  canvas.setAttribute('aria-hidden', 'true'); // die Beschreibung trägt das Vorschaubild darunter
  const R = F.createRenderer(canvas, model, rig, { theme: 'dark' });
  if (!R) throw new Error('WebGL 2 nicht verfügbar');
  const EX = new Map(F.EXERCISES.map((e) => [e.id, e]));
  const st = { ex: null, phase: 0, yaw: 0, pitch: 0, visible: !document.hidden, onscreen: true, quality: 1, dpr: 1, lineK: 1, last: 0, slow: 0, fast: 0, ups: 0, raf: 0, W: 0, H: 0, dead: false };

  function draw() {
    const ex = st.ex;
    const u = ease(st.phase);
    const c = ex.cam;
    const out = rig.solve(ex.pose(u, rig));
    if (ex.dyn) rig.setProps(ex.dyn(out, u, rig));
    const zoom = c.zoom * fitZoom(ex.id, st.W / st.H);
    // line: Konturlinien mit der Auflösung mitwachsen lassen, damit sie auf dichten Bildschirmen nicht zu dünn werden
    R.draw({ yaw: st.yaw, pitch: st.pitch, cx: c.cx, cy: c.cy, cz: c.cz, zoom, prop: ex.props ? ex.id : null, shadow: ex.shadow || [0, -70, 300], line: st.lineK * Math.max(1, st.dpr / 2) });
  }

  // Zeichenfläche an die Größe des Platzhalters anpassen; false, solange sie keine Größe hat
  function fit() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w < 2 || h < 2) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR) * st.quality;
    st.dpr = dpr;
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (W !== st.W || H !== st.H) {
      R.resize(W, H);
      st.W = W;
      st.H = H;
    }
    return true;
  }

  // Die Schleife läuft nur, solange die Figur wirklich zu sehen ist.
  const active = () => !st.dead && !!st.ex && canvas.isConnected && st.visible && st.onscreen;
  function kick() {
    if (!st.raf && active()) st.raf = requestAnimationFrame(frame);
  }
  function frame(t) {
    st.raf = 0;
    if (!active()) return;
    if (st.last) {
      const dt = t - st.last;
      if (dt < FRAME_MS - 4) return kick(); // dieses Bild auslassen
      st.phase = (st.phase + Math.min(dt, 100) / REP_MS) % 1;
      // Auflösung senken, wenn das Gerät dauerhaft nicht einmal 20 Bilder je Sekunde schafft ...
      if (dt > 50) {
        st.slow++;
        st.fast = 0;
      } else {
        st.slow = Math.max(0, st.slow - 1);
        st.fast++;
      }
      if (st.slow > 24 && st.quality > 0.5) {
        st.quality = Math.max(0.5, st.quality * 0.8);
        st.slow = 0;
      } else if (st.fast > 300 && st.quality < 1 && st.ups < 2) {
        // ... und wieder anheben, wenn es danach rund 10 Sekunden flüssig lief (z. B. nach einem Ruckeln beim Start).
        // Höchstens zweimal, damit die Auflösung auf schwachen Geräten nicht hin- und herspringt.
        const q = st.quality / 0.8;
        st.quality = q > 0.99 ? 1 : q;
        st.fast = 0;
        st.ups++;
      }
    }
    st.last = t;
    if (fit()) draw();
    kick();
  }

  // Drehen: waagerecht ziehen (senkrechtes Wischen scrollt weiter die Seite, siehe touch-action in style.css)
  let drag = null;
  canvas.addEventListener('pointerdown', (ev) => {
    drag = { id: ev.pointerId, x: ev.clientX, yaw: st.yaw };
    canvas.classList.add('drag');
    try { canvas.setPointerCapture(ev.pointerId); } catch {}
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    st.yaw = drag.yaw + (ev.clientX - drag.x) * (Math.PI / Math.max(200, canvas.clientWidth)) * 1.6;
    kick();
  });
  const endDrag = (ev) => {
    if (drag && ev.pointerId === drag.id) {
      drag = null;
      canvas.classList.remove('drag');
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  if (window.IntersectionObserver) {
    new IntersectionObserver(
      (en) => {
        st.onscreen = en[en.length - 1].isIntersecting;
        st.last = 0;
        kick();
      },
      { threshold: 0.01 },
    ).observe(canvas);
  }
  document.addEventListener('visibilitychange', () => {
    st.visible = !document.hidden;
    st.last = 0;
    kick();
  });

  const api = {
    // Figur der Übung id im Platzhalter stage zeigen
    show(stage, id) {
      const ex = EX.get(id);
      if (!ex || st.dead) return false;
      if (st.ex !== ex) {
        st.ex = ex;
        st.phase = START_PHASE;
        st.last = 0;
        st.yaw = ex.yaw == null ? -0.5 : ex.yaw;
        st.pitch = ex.pitch == null ? 0.06 : ex.pitch;
        R.setHighlight(ex.prim, ex.sec);
      }
      if (canvas.parentElement !== stage) stage.appendChild(canvas);
      const r = canvas.getBoundingClientRect();
      st.onscreen = r.bottom > 0 && r.top < window.innerHeight;
      if (fit()) draw(); // sofort ein Bild, damit beim Umhängen nichts flackert
      stage.classList.remove('fig-loading');
      stage.classList.add('fig-live');
      kick();
      return true;
    },
    // keine Übungskarte offen: Zeichenfläche beiseitelegen (die Schleife hält dann von selbst an)
    park() {
      canvas.remove();
      st.last = 0;
    },
    get state() { return st; }, // für Tests
  };

  // Das Gerät hat die 3D-Darstellung beendet (z. B. Speicher knapp): beim nächsten Mal neu aufbauen.
  canvas.addEventListener('webglcontextlost', () => {
    st.dead = true;
    canvas.remove();
    if (player === api) {
      player = null;
      playerP = null;
    }
  });

  return api;
}

/* ---------- Anbindung an die App ---------- */

const findStage = () => document.querySelector('#sheet .fig-stage[data-fig]') || document.querySelector('.fig-stage[data-fig]');

// Nach jedem Neuzeichnen der Ansicht aufrufen: hängt die Figur in die offene Übungskarte.
export function mountFig() {
  const stage = findStage();
  if (!stage) {
    if (player) player.park();
    return;
  }
  if (!hasWebgl2()) return; // das Vorschaubild bleibt stehen
  if (player) {
    player.show(stage, stage.dataset.fig);
    return;
  }
  stage.classList.add('fig-loading');
  getPlayer().then(
    (p) => {
      const cur = findStage(); // die Ansicht kann inzwischen neu gezeichnet worden sein
      if (cur) p.show(cur, cur.dataset.fig);
    },
    () => {
      const cur = findStage();
      if (cur) cur.classList.remove('fig-loading');
    },
  );
}

// Zurück in der App: falls das Gerät die 3D-Darstellung inzwischen beendet hat, neu aufbauen
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !player && !playerP && findStage()) mountFig();
});

// Testzugang (wird von der App selbst nicht benutzt)
export const figDebug = { get player() { return player; } };
