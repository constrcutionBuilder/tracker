// Kleiner PDF-Schreiber ohne Fremdbibliothek: Text (Helvetica) + JPEG-Bilder in voller Auflösung.
// Die Bilder werden unverändert eingebettet, damit Schrift auf Screenshots beim Zoomen scharf bleibt.

// Zeichen außerhalb von Latin-1, die es in der PDF-Standardkodierung (WinAnsi) gibt
const CP1252 = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
  0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91,
  0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98,
  0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};

// Zeichenbreiten von Helvetica (Tausendstel der Schriftgröße), Codes 32–126
const W_ASCII = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611,
  278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500,
  334, 260, 334, 584,
];
const W_HIGH = {
  0x84: 333, 0x85: 1000, 0x91: 222, 0x92: 222, 0x93: 333, 0x94: 333, 0x95: 350, 0x96: 556, 0x97: 1000,
  0xa0: 278, 0xb0: 400, 0xc4: 667, 0xd6: 778, 0xd7: 584, 0xd8: 778, 0xdc: 722, 0xdf: 611,
  0xe4: 556, 0xf6: 556, 0xfc: 556,
};
const charW = (c) => (c >= 32 && c <= 126 ? W_ASCII[c - 32] : W_HIGH[c] ?? 600);

// Text -> WinAnsi-Codes. Unbekannte Zeichen (z. B. Emojis) werden zu "?".
function encode(str) {
  const out = [];
  for (const ch of String(str).normalize('NFC')) {
    const c = ch.codePointAt(0);
    if (c === 0xfe0f || c === 0x200d) continue;
    if (c === 9) out.push(32);
    else if ((c >= 32 && c <= 126) || (c >= 160 && c <= 255)) out.push(c);
    else if (CP1252[c]) out.push(CP1252[c]);
    else out.push(63);
  }
  return out;
}

const hex = (codes) => codes.map((c) => c.toString(16).padStart(2, '0')).join('');
const n = (v) => (Math.round(v * 100) / 100).toString();

function measure(str, size, bold) {
  let w = 0;
  for (const c of encode(str)) w += charW(c);
  return (w * size) / 1000 * (bold ? 1.07 : 1);
}

function wrap(str, maxW, size, bold) {
  const lines = [];
  let cur = '';
  for (const word of str.split(' ')) {
    const t = cur ? `${cur} ${word}` : word;
    if (measure(t, size, bold) <= maxW) { cur = t; continue; }
    if (cur) lines.push(cur);
    cur = word;
    while (measure(cur, size, bold) > maxW && cur.length > 1) {
      let k = cur.length - 1;
      while (k > 1 && measure(cur.slice(0, k), size, bold) > maxW) k--;
      lines.push(cur.slice(0, k));
      cur = cur.slice(k);
    }
  }
  lines.push(cur);
  return lines;
}

/**
 * @param {{ title: string, text: string, images: { label: string, bytes: Uint8Array, w: number, h: number }[] }} doc
 *   images: JPEG-Daten mit Breite/Höhe in Pixeln, in der gewünschten Reihenfolge.
 * @returns {Blob} PDF (A4)
 */
export function buildPdf({ title, text, images = [] }) {
  const PW = 595.28, PH = 841.89, M = 42, CW = PW - 2 * M;
  const pages = [];
  let page, y;
  const newPage = () => { page = { ops: [], imgs: [] }; pages.push(page); y = PH - M; };
  const put = (str, x, yy, size, bold) =>
    page.ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${n(x)} ${n(yy)} Td <${hex(encode(str))}> Tj ET`);

  newPage();
  for (const ln of wrap(title, CW, 16, true)) { y -= 19; put(ln, M, y, 16, true); }
  y -= 8;

  const size = 10.5, lead = 14.5;
  for (const para of text.split('\n')) {
    if (para.trim() === '') { y -= lead / 2; continue; }
    const bullet = para.startsWith('- ');
    const indent = bullet ? 11 : 0;
    wrap(bullet ? para.slice(2) : para, CW - indent, size, false).forEach((ln, k) => {
      if (y - lead < M) newPage();
      y -= lead;
      if (bullet && k === 0) put('•', M, y, size, false);
      put(ln, M + indent, y, size, false);
    });
    y -= 4;
  }

  if (images.length) {
    newPage();
    const capH = 20, gap = 18;
    images.forEach((im, k) => {
      const s = Math.min(CW / im.w, (PH - 2 * M - capH) / im.h);
      const dw = im.w * s, dh = im.h * s;
      if (y - (capH + dh) < M - 0.5) newPage();
      put(im.label, M, y - 13, 11, true);
      y -= capH + dh;
      page.ops.push(`q ${n(dw)} 0 0 ${n(dh)} ${n(M)} ${n(y)} cm /Im${k} Do Q`);
      page.imgs.push(k);
      y -= gap;
    });
  }

  // --- Datei zusammensetzen ---
  const bytes = (s) => {
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255;
    return u;
  };
  const chunks = [];
  const offs = [];
  let pos = 0;
  const w = (d) => { const u = typeof d === 'string' ? bytes(d) : d; chunks.push(u); pos += u.length; };
  const obj = (id, body, stream) => {
    offs[id] = pos;
    w(`${id} 0 obj\n${body}\n`);
    if (stream) { w('stream\n'); w(stream); w('\nendstream\n'); }
    w('endobj\n');
  };
  const imgId = (k) => 5 + k;
  const pageId = (p) => 5 + images.length + p * 2;
  const total = 4 + images.length + pages.length * 2;

  w('%PDF-1.4\n');
  w(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, p) => `${pageId(p)} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  images.forEach((im, k) =>
    obj(
      imgId(k),
      `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>`,
      im.bytes,
    ),
  );
  pages.forEach((pg, p) => {
    const content = bytes(pg.ops.join('\n'));
    const xo = pg.imgs.length ? ` /XObject << ${pg.imgs.map((k) => `/Im${k} ${imgId(k)} 0 R`).join(' ')} >>` : '';
    obj(
      pageId(p),
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xo} >> /Contents ${pageId(p) + 1} 0 R >>`,
    );
    obj(pageId(p) + 1, `<< /Length ${content.length} >>`, content);
  });
  const xref = pos;
  w(`xref\n0 ${total + 1}\n0000000000 65535 f \n`);
  for (let id = 1; id <= total; id++) w(`${String(offs[id]).padStart(10, '0')} 00000 n \n`);
  w(`trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}
