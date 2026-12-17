// Kleine Helfer für Datum, Zahlen und Text.

export const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export const pad = (n) => String(n).padStart(2, '0');

export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// 12 Uhr mittags, damit Sommer-/Winterzeit das Datum nie verschiebt.
export const parseYmd = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};

export const today = () => ymd(new Date());

export const addDays = (s, n) => {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

// 0 = Montag … 6 = Sonntag
export const wdIdx = (s) => (parseYmd(s).getDay() + 6) % 7;
export const wdName = (s) => WD[wdIdx(s)];
export const mondayOf = (s) => addDays(s, -wdIdx(s));
export const weekDays = (ws) => Array.from({ length: 7 }, (_, i) => addDays(ws, i));

// "24.12."
export const dm = (s) => {
  const d = parseYmd(s);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.`;
};

export function isoWeek(s) {
  const d = parseYmd(s);
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 864e5 + 1) / 7);
}

// Eingabe mit Komma oder Punkt -> Zahl (oder null)
export const num = (v) => {
  if (v == null) return null;
  const t = String(v).trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

// Zahl -> deutscher Text ("22,5"). dec = feste Nachkommastellen.
export const fmt = (n, dec) => {
  if (n == null || n === '') return '';
  const s = dec != null ? Number(n).toFixed(dec) : String(Math.round(Number(n) * 100) / 100);
  return s.replace('.', ',');
};

export const mmss = (sec) => {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const clone = (o) => JSON.parse(JSON.stringify(o));
