// Gerador de PDF mínimo (sem biblioteca): tabela em A4 deitado com a fonte Helvetica padrão do PDF.
// Usa WinAnsiEncoding, que cobre os acentos do português (á, ã, ç, é...). Caractere fora dela vira "?".

// Larguras da Helvetica (AFM oficial, em milésimos do tamanho da fonte) dos caracteres 32 a 126.
const W = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584,
  584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
  278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500,
  500, 334, 260, 334, 584,
];

/** Converte para os caracteres que a WinAnsi tem (Latin-1); o resto cai sem acento ou vira "?". */
export function toWinAnsi(v: string) {
  let out = "";
  for (const ch of v.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/ /g, " ")) {
    const c = ch.codePointAt(0)!;
    if (c === 9 || c === 10 || c === 13) out += " ";
    else if (c >= 32 && c <= 126) out += ch;
    else if (c >= 160 && c <= 255) out += ch;
    else {
      const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      out += base.length === 1 && base.codePointAt(0)! < 127 ? base : "?";
    }
  }
  return out;
}

function charWidth(ch: string, bold: boolean) {
  const c = ch.charCodeAt(0);
  let w: number;
  if (c >= 32 && c <= 126) w = W[c - 32];
  else {
    const base = ch.normalize("NFD")[0];
    const b = base.charCodeAt(0);
    w = b >= 32 && b <= 126 ? W[b - 32] : 556;
  }
  return bold ? w * 1.07 : w;
}

export function textWidth(v: string, size: number, bold = false) {
  let w = 0;
  for (const ch of v) w += charWidth(ch, bold);
  return (w * size) / 1000;
}

/** Corta o texto com "..." para caber na largura. */
export function fit(v: string, width: number, size: number, bold = false) {
  const t = toWinAnsi(v);
  if (textWidth(t, size, bold) <= width) return t;
  let s = t;
  while (s.length > 0 && textWidth(`${s}...`, size, bold) > width) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}

const esc = (v: string) => v.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

export type PdfColumn = { title: string; width: number };
export type PdfTable = { title: string; subtitle?: string; columns: PdfColumn[]; rows: string[][]; footer?: string };

const PAGE_W = 842;
const PAGE_H = 595;
const M = 32;

function latin1Bytes(s: string) {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

/** Monta o PDF da tabela (várias páginas, cabeçalho repetido, linhas zebradas e número da página). */
export function buildTablePdf(t: PdfTable): Uint8Array {
  const usable = PAGE_W - M * 2;
  const total = t.columns.reduce((a, c) => a + c.width, 0);
  const cols = t.columns.map((c) => ({ ...c, w: (c.width / total) * usable }));
  const FS = 8;
  const ROW = 15;
  const pages: string[] = [];
  const first = PAGE_H - M - 46; // espaço do título na 1ª página
  const other = PAGE_H - M - 10;
  const perFirst = Math.floor((first - ROW - 30) / ROW);
  const perOther = Math.floor((other - ROW - 30) / ROW);
  const chunks: string[][][] = [];
  let i = 0;
  chunks.push(t.rows.slice(0, perFirst));
  i = perFirst;
  while (i < t.rows.length) {
    chunks.push(t.rows.slice(i, i + perOther));
    i += perOther;
  }
  const nPages = chunks.length;

  chunks.forEach((rows, p) => {
    const ops: string[] = [];
    const text = (x: number, y: number, s: string, size: number, bold = false, rgb = "0 0 0") =>
      ops.push(`BT ${rgb} rg /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${esc(s)}) Tj ET`);
    let y = PAGE_H - M;
    if (p === 0) {
      text(M, y - 16, fit(t.title, usable, 16, true), 16, true);
      if (t.subtitle) text(M, y - 32, fit(t.subtitle, usable, 9), 9, false, "0.35 0.35 0.35");
      y = first;
    } else y = other;
    // cabeçalho da tabela
    ops.push(`1 0.416 0.075 rg ${M} ${(y - ROW).toFixed(2)} ${usable.toFixed(2)} ${ROW} re f`);
    let x = M;
    for (const c of cols) {
      text(x + 4, y - ROW + 4.5, fit(c.title, c.w - 8, FS, true), FS, true);
      x += c.w;
    }
    y -= ROW;
    rows.forEach((r, k) => {
      if (k % 2 === 1) ops.push(`0.955 0.955 0.955 rg ${M} ${(y - ROW).toFixed(2)} ${usable.toFixed(2)} ${ROW} re f`);
      let cx = M;
      cols.forEach((c, j) => {
        text(cx + 4, y - ROW + 4.5, fit(r[j] ?? "", c.w - 8, FS), FS);
        cx += c.w;
      });
      y -= ROW;
    });
    ops.push(`0.8 0.8 0.8 RG 0.5 w ${M} ${y.toFixed(2)} m ${(M + usable).toFixed(2)} ${y.toFixed(2)} l S`);
    const foot = `${t.footer ? `${t.footer} · ` : ""}Página ${p + 1} de ${nPages}`;
    text(M, M - 12, fit(foot, usable, 7.5), 7.5, false, "0.45 0.45 0.45");
    pages.push(ops.join("\n"));
  });

  // Objetos: 1 catálogo, 2 páginas, 3 fonte normal, 4 fonte negrito, depois (página, conteúdo) por página.
  const objs: string[] = [];
  const kids = pages.map((_, k) => `${5 + k * 2} 0 R`).join(" ");
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`;
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  pages.forEach((content, k) => {
    const pageId = 5 + k * 2;
    objs[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId + 1} 0 R >>`;
    objs[pageId + 1] = `<< /Length ${latin1Bytes(content).length} >>\nstream\n${content}\nendstream`;
  });

  let out = "%PDF-1.4\n%âãÏÓ\n";
  const offsets: number[] = [];
  for (let n = 1; n < objs.length; n++) {
    offsets[n] = out.length;
    out += `${n} 0 obj\n${objs[n]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let n = 1; n < objs.length; n++) out += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return latin1Bytes(out);
}
