// Opens a resume in the browser and returns the form values found in it. Nothing is sent to the server here.
import { parseResume } from './parseResume.js';

const BULLET = /^\s*(?:[•●▪▫■□◦‣∙·*➢➤►✓✔❖♦➔→\uf000-\uf0ff]|[-–—](?=\s)|o(?=\s))\s*/;

/** A line is { text, bullet, size, x, y }. x and y are only known in a PDF. */
function makeLine(text, extra) {
  const clean = text.replace(/[\u00a0\u2000-\u200a]/g, ' ').replace(/[\u200b\ufeff\u00ad]/g, '').replace(/ *\t[\t ]*/g, '\t').replace(/ {2,}/g, ' ').trim();
  const bullet = extra?.bullet || BULLET.test(clean);
  return { size: 0, x: 0, ...extra, bullet, text: clean.replace(BULLET, '').trim() };
}

// ---- PDF ----
async function readPdf(data) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { default: PdfWorker } = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker');
  const worker = new PdfWorker();
  const task = pdfjs.getDocument({ data, worker: new pdfjs.PDFWorker({ port: worker }), isEvalSupported: false });
  try {
    const pdf = await task.promise;
    const lines = [];
    const links = [];
    for (let number = 1; number <= Math.min(pdf.numPages, 8); number++) {
      const page = await pdf.getPage(number);
      for (const { url } of await page.getAnnotations()) if (url) links.push(url);
      let line = null;
      const finish = () => {
        if (line?.text.trim()) lines.push(makeLine(line.text, { size: number === 1 ? line.size : 0, x: line.x, y: line.y - number * 10000 }));
        line = null;
      };
      for (const { str, transform, width, height } of (await page.getTextContent()).items) {
        if (!str) continue;
        const [x, y] = [transform[4], transform[5]];
        const size = height || Math.hypot(transform[2], transform[3]);
        // Same height and further right means the same line. A wide gap becomes a tab.
        if (line && (Math.abs(y - line.y) > Math.max(size, line.size) * 0.45 || x < line.end - size)) finish();
        if (!line) line = { text: '', x, y, end: x, size };
        const gap = x - line.end;
        if (line.text) line.text += gap > size * 1.6 ? '\t' : gap > size * 0.12 ? ' ' : '';
        line.text += str;
        line.end = x + width;
        if (str.trim()) line.size = Math.max(line.size, size);
      }
      finish();
    }
    return { lines, links };
  } finally {
    await task.destroy();
    worker.terminate();
  }
}

// ---- Word (.docx is a zip file with XML inside) ----
async function readDocx(data) {
  const { unzipSync, strFromU8 } = await import('fflate');
  const files = unzipSync(data, { filter: ({ name }) => /^word\/(document|header\d*|_rels\/(document|header\d*)\.xml)\.(xml|rels)$/.test(name) });
  const lines = [];
  const links = [];
  const names = Object.keys(files);
  for (const name of names.filter((n) => n.endsWith('.rels'))) {
    for (const [, url] of strFromU8(files[name]).matchAll(/Target="((?:https?:|mailto:)[^"]+)"/g)) links.push(url.replaceAll('&amp;', '&'));
  }

  const paragraph = (node) => {
    let text = '';
    let size = 0;
    const boxes = []; // text boxes sit inside a paragraph, but are separate text
    const walk = (parent) => {
      for (const child of parent.children) {
        if (child.localName === 't') text += child.textContent;
        else if (child.localName === 'tab' && parent.localName === 'r') text += '\t';
        else if (['br', 'cr'].includes(child.localName)) text += '\n';
        else if (child.localName === 'sz') size = Math.max(size, Number(child.getAttribute('w:val')));
        else if (child.localName === 'txbxContent') boxes.push(child);
        else if (!['Fallback', 'del', 'instrText'].includes(child.localName)) walk(child);
      }
    };
    walk(node);
    const bullet = [...node.children].some((c) => c.localName === 'pPr' && [...c.children].some((p) => p.localName === 'numPr' || (p.localName === 'pStyle' && /^List(?!Paragraph)/i.test(p.getAttribute('w:val')))));
    const own = text.split('\n').map((part, i) => makeLine(part, { size, bullet: bullet && i === 0 })).filter((l) => l.text);
    return [...own, ...boxes.flatMap(block)];
  };
  const block = (parent) => [...parent.children].flatMap((node) => {
    if (node.localName === 'p') return paragraph(node);
    if (node.localName === 'tr') {
      const cells = [...node.children].filter((c) => c.localName === 'tc').map(block);
      // A row of short cells is one line, for example: B.Tech, college, 2020, 82%.
      if (cells.every((cell) => cell.length < 2)) return [makeLine(cells.flat().map((l) => l.text).join('\t'))].filter((l) => l.text);
      return cells.flat();
    }
    return ['Fallback', 'txbxContent'].includes(node.localName) ? [] : block(node);
  });

  for (const name of names.filter((n) => n.endsWith('.xml')).sort((a, b) => b.includes('header') - a.includes('header'))) {
    lines.push(...block(new DOMParser().parseFromString(strFromU8(files[name]), 'text/xml').documentElement));
  }
  return { lines, links };
}

/** Returns only the details that are in the resume, or an empty object when the file has no readable text. */
export async function readResume(file) {
  const data = new Uint8Array(await file.arrayBuffer());
  if (/\.pdf$/i.test(file.name)) return parseResume(await readPdf(data));
  if (/\.docx$/i.test(file.name)) return parseResume(await readDocx(data));
  return {}; // the old .doc format cannot be read in the browser
}