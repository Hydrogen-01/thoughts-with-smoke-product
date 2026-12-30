import type { NoteWithRelations } from '@/lib/api/types';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\r?\n/g, ' \n ').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word === '\n') {
      if (current) {
        lines.push(current);
        current = '';
      }
      if (lines.length >= maxLines) break;
      continue;
    }

    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) {
        break;
      }
    } else {
      current = candidate;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1];
    if (last && !last.endsWith('…')) {
      lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, -1)}…` : last;
    }
  }

  return lines;
}

function slugifyTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'note'
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * FORMAT 1: Simple White Page Document (.doc) — pure clean white page,
 * just the title and the written text (opens in Word, Google Docs, Pages, LibreOffice).
 */
export function exportSimpleWhiteDoc(note: NoteWithRelations): boolean {
  if (typeof document === 'undefined') return false;

  const title = (note.title || 'Untitled Note').trim();
  const body = (note.content || '').trim();
  const paragraphs = body
    ? body
        .split(/\r?\n\r?\n/)
        .map((p) => `<p>${escapeHtml(p).replace(/\r?\n/g, '<br/>')}</p>`)
        .join('\n')
    : '<p><em>(Empty note)</em></p>';

  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { margin: 1in; }
    body {
      background: #ffffff;
      color: #111111;
      font-family: Georgia, "Times New Roman", serif;
      line-height: 1.7;
      margin: 0 auto;
      max-width: 680px;
      padding: 48px 36px;
    }
    h1 {
      font-size: 26pt;
      font-weight: 700;
      margin: 0 0 24px 0;
      color: #111111;
      border-bottom: 1px solid #e5e5e5;
      padding-bottom: 12px;
    }
    p {
      font-size: 12pt;
      margin: 0 0 14px 0;
      color: #222222;
      white-space: pre-wrap;
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  ${paragraphs}
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyTitle(title)}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/**
 * FORMAT 3: Entire Ashtray Book Collection (.doc) — exports all saved notes
 * together into a single formatted manuscript Word/Google Docs file with
 * a cover page, table of contents, and page break between each thought.
 */
export function exportAshtrayBookDoc(notes: NoteWithRelations[]): boolean {
  if (typeof document === 'undefined' || notes.length === 0) return false;

  const dateStr = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const tocItems = notes
    .map((n, idx) => {
      const t = (n.title || 'Untitled Thought').trim();
      return `<li style="margin:6px 0;"><strong>${idx + 1}.</strong> ${escapeHtml(t)} <span style="color:#777;">— p. ${idx + 3}</span></li>`;
    })
    .join('\n');

  const chapters = notes
    .map((n, idx) => {
      const t = (n.title || 'Untitled Thought').trim();
      const body = (n.content || '').trim();
      const words = body ? body.split(/\s+/).length : 0;
      const metaParts = [
        n.category?.name || 'Smoked thought',
        words > 0 ? `${words} words` : null,
        n.updated_at ? new Date(n.updated_at).toLocaleDateString() : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const paragraphs = body
        ? body
            .split(/\r?\n\r?\n/)
            .map((p) => `<p>${escapeHtml(p).replace(/\r?\n/g, '<br/>')}</p>`)
            .join('\n')
        : '<p><em>(No text inscribed.)</em></p>';

      return `
      <div style="page-break-before:always;">
        <p class="chapter-num">— ${idx + 1} —</p>
        <h1>${escapeHtml(t)}</h1>
        <p class="meta">${escapeHtml(metaParts)}</p>
        ${paragraphs}
      </div>`;
    })
    .join('\n');

  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>Thoughts with Smoke — Collected Ashtray</title>
  <style>
    @page { margin: 1in; }
    body {
      background: #ffffff;
      color: #1c1510;
      font-family: Georgia, "Times New Roman", serif;
      line-height: 1.72;
      margin: 0 auto;
      max-width: 680px;
      padding: 40px 32px;
    }
    .cover {
      text-align: center;
      padding: 140px 24px 80px 24px;
    }
    .cover h1 {
      font-size: 36pt;
      letter-spacing: 0.06em;
      margin: 0 0 12px 0;
      border: none;
    }
    .cover .subtitle {
      font-style: italic;
      font-size: 14pt;
      color: #5c4328;
      margin-bottom: 48px;
    }
    .cover .meta {
      font-size: 10pt;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #6b6258;
    }
    .chapter-num {
      text-align: center;
      letter-spacing: 0.22em;
      font-size: 10pt;
      color: #7c5c38;
      margin-bottom: 12px;
    }
    h1 {
      font-size: 22pt;
      font-weight: 700;
      margin: 0 0 8px 0;
      color: #1c1510;
      border-bottom: 1px solid #dfd3c0;
      padding-bottom: 10px;
    }
    h2 {
      font-size: 18pt;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      border-bottom: 1px solid #dfd3c0;
      padding-bottom: 8px;
    }
    .meta {
      font-size: 9.5pt;
      color: #6e6256;
      font-style: italic;
      margin: 0 0 24px 0;
    }
    p {
      font-size: 11.5pt;
      margin: 0 0 14px 0;
      white-space: pre-wrap;
    }
    ol {
      padding-left: 0;
      list-style: none;
      font-size: 11.5pt;
    }
  </style>
</head>
<body>
  <div class="cover">
    <h1>Thoughts with Smoke</h1>
    <p class="subtitle">Collected Smoked Thoughts from the Ashtray</p>
    <p class="meta">${notes.length} ${notes.length === 1 ? 'entry' : 'entries'} · Compiled ${escapeHtml(dateStr)}</p>
  </div>

  <div style="page-break-before:always;">
    <h2>Contents</h2>
    <ol>
      ${tocItems}
    </ol>
  </div>

  ${chapters}
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `thoughts-with-smoke-ashtray-book.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/**
 * Traces the exact torn & rat-chewed antique manuscript parchment silhouette
 * matching .manuscript-parchment in globals.css.
 */
function traceTornParchmentPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const pts: [number, number][] = [
    [0.008, 0.012], [0.06, 0.002], [0.11, 0.009], [0.17, 0.001], [0.24, 0.007],
    [0.31, 0.002], [0.4, 0.008], [0.49, 0.001], [0.58, 0.009], [0.66, 0.002],
    [0.74, 0.01], [0.82, 0.003], [0.88, 0.014], [0.92, 0.006],
    // Top-right rat-chewed notch
    [0.945, 0.026], [0.962, 0.016], [0.976, 0.042], [0.964, 0.06], [0.988, 0.074],
    [0.996, 0.12], [0.991, 0.19], [0.998, 0.26], [0.989, 0.34], [0.997, 0.43],
    [0.986, 0.52], [0.996, 0.61],
    // Right margin nibble
    [0.984, 0.67], [0.968, 0.695], [0.986, 0.72], [0.997, 0.79], [0.991, 0.88],
    [0.978, 0.95], [0.945, 0.988], [0.89, 0.996], [0.82, 0.987], [0.75, 0.998],
    [0.67, 0.989], [0.58, 0.996], [0.49, 0.986], [0.41, 0.997], [0.33, 0.988],
    [0.25, 0.998], [0.18, 0.987], [0.11, 0.995],
    // Bottom-left rat-chewed bite
    [0.065, 0.982], [0.042, 0.992], [0.024, 0.962], [0.036, 0.942], [0.006, 0.92],
    [0.012, 0.83], [0.002, 0.74], [0.011, 0.65], [0.003, 0.56], [0.014, 0.48],
    [0.004, 0.39],
    // Left edge nibble
    [0.021, 0.335], [0.009, 0.308], [0.003, 0.24], [0.012, 0.15], [0.002, 0.07],
  ];

  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const gx = x + px * w;
    const gy = y + py * h;
    if (i === 0) ctx.moveTo(gx, gy);
    else ctx.lineTo(gx, gy);
  });
  ctx.closePath();
}

/**
 * FORMAT 2: Smoked Antique Manuscript Page (.png) — exact visual replica
 * of the live torn, rat-chewed parchment page UI as it appears after writing.
 * Pure page UI only (no hand, no dashboard chrome).
 */
export async function exportThoughtCardPng(note: NoteWithRelations): Promise<boolean> {
  if (typeof document === 'undefined') return false;

  const width = 960;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Transparent background around the exact torn irregular page edges!
  ctx.clearRect(0, 0, width, height);

  const pageX = 48;
  const pageY = 48;
  const pageW = width - 96;
  const pageH = height - 96;

  // Soft realistic drop shadow matching the irregular torn shape
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 16;
  traceTornParchmentPath(ctx, pageX, pageY, pageW, pageH);
  ctx.fillStyle = '#ead8b5';
  ctx.fill();
  ctx.restore();

  // Clip all aging textures strictly inside the torn rat-chewed contour
  ctx.save();
  traceTornParchmentPath(ctx, pageX, pageY, pageW, pageH);
  ctx.clip();

  // Base aged parchment radial gradient (sunlit center -> deeply scorched brown border)
  const rad = ctx.createRadialGradient(
    pageX + pageW * 0.48,
    pageY + pageH * 0.46,
    80,
    pageX + pageW * 0.5,
    pageY + pageH * 0.5,
    pageH * 0.68
  );
  rad.addColorStop(0, '#f8efdb');
  rad.addColorStop(0.52, '#edddba');
  rad.addColorStop(0.84, '#d1b280');
  rad.addColorStop(1, '#a87f4d');
  ctx.fillStyle = rad;
  ctx.fillRect(pageX, pageY, pageW, pageH);

  // Subtle sepia tea/coffee watercolor stains
  const stain1 = ctx.createRadialGradient(
    pageX + pageW * 0.84,
    pageY + pageH * 0.22,
    20,
    pageX + pageW * 0.84,
    pageY + pageH * 0.22,
    190
  );
  stain1.addColorStop(0, 'rgba(122, 74, 28, 0.24)');
  stain1.addColorStop(1, 'rgba(122, 74, 28, 0)');
  ctx.fillStyle = stain1;
  ctx.fillRect(pageX, pageY, pageW, pageH);

  const stain2 = ctx.createRadialGradient(
    pageX + pageW * 0.16,
    pageY + pageH * 0.8,
    20,
    pageX + pageW * 0.16,
    pageY + pageH * 0.8,
    220
  );
  stain2.addColorStop(0, 'rgba(108, 62, 22, 0.26)');
  stain2.addColorStop(1, 'rgba(108, 62, 22, 0)');
  ctx.fillStyle = stain2;
  ctx.fillRect(pageX, pageY, pageW, pageH);

  // Faint diagonal fold crease matching live manuscript CSS
  ctx.strokeStyle = 'rgba(86, 54, 22, 0.14)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pageX + pageW * 0.18, pageY + pageH * 0.96);
  ctx.lineTo(pageX + pageW * 0.92, pageY + pageH * 0.08);
  ctx.stroke();

  // Organic foxing specks
  const specks: [number, number, number, number][] = [
    [0.12, 0.22, 5, 0.34], [0.88, 0.16, 6, 0.3], [0.76, 0.74, 7, 0.28],
    [0.22, 0.86, 8, 0.34], [0.64, 0.38, 4, 0.2], [0.38, 0.6, 5, 0.22],
    [0.19, 0.44, 3, 0.28], [0.82, 0.56, 3.5, 0.26], [0.54, 0.15, 3, 0.22],
    [0.44, 0.82, 4, 0.25], [0.72, 0.28, 2.5, 0.3], [0.28, 0.26, 2.5, 0.24],
  ];
  for (const [sx, sy, sr, alpha] of specks) {
    ctx.fillStyle = `rgba(106, 64, 26, ${alpha})`;
    ctx.beginPath();
    ctx.arc(pageX + sx * pageW, pageY + sy * pageH, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deeply scorched inner rim vignette
  const edgeGrad = ctx.createRadialGradient(
    pageX + pageW / 2,
    pageY + pageH / 2,
    pageW * 0.3,
    pageX + pageW / 2,
    pageY + pageH / 2,
    pageH * 0.62
  );
  edgeGrad.addColorStop(0, 'rgba(92, 52, 16, 0)');
  edgeGrad.addColorStop(1, 'rgba(72, 40, 12, 0.44)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(pageX, pageY, pageW, pageH);

  // Subtle top vintage hairline ornament
  const centerX = pageX + pageW / 2;
  const ornY = pageY + 86;
  ctx.strokeStyle = 'rgba(78, 52, 25, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(centerX - 66, ornY);
  ctx.lineTo(centerX - 14, ornY);
  ctx.moveTo(centerX + 14, ornY);
  ctx.lineTo(centerX + 66, ornY);
  ctx.stroke();
  ctx.fillStyle = 'rgba(78, 52, 25, 0.55)';
  ctx.beginPath();
  ctx.arc(centerX, ornY, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Centered wide-tracked uppercase vintage title (like live manuscript page!)
  const title = (note.title || 'TITLE').trim().toUpperCase();
  const spacedTitle = title.length <= 24 ? title.split('').join(' ') : title;
  ctx.font = '600 42px "EB Garamond", "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = '#281a0e';
  ctx.textAlign = 'center';
  const titleLines = wrapText(ctx, spacedTitle, pageW - 180, 2);
  let y = pageY + 162;
  for (const line of titleLines) {
    ctx.fillText(line, centerX, y);
    y += 58;
  }

  // Thin sepia divider line
  ctx.strokeStyle = 'rgba(110, 75, 38, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pageX + 96, y + 8);
  ctx.lineTo(pageX + pageW - 96, y + 8);
  ctx.stroke();

  // Classic dark sepia-ink serif body text (exact match to live manuscript!)
  ctx.textAlign = 'left';
  y += 74;
  const body =
    (note.content || '').trim() ||
    "Don't Let your Cigarette Burn into Ashes... Build your Thoughts from those ashes";
  ctx.font = '400 28px "EB Garamond", "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = '#2a1d11';
  const bodyLines = wrapText(ctx, body, pageW - 196, 17);
  for (const line of bodyLines) {
    ctx.fillText(line, pageX + 98, y);
    y += 48;
  }

  // Bottom vintage folio footer line
  const footerLineY = pageY + pageH - 98;
  ctx.strokeStyle = 'rgba(110, 75, 38, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pageX + 96, footerLineY);
  ctx.lineTo(pageX + pageW - 96, footerLineY);
  ctx.stroke();

  const words = body.split(/\s+/).filter(Boolean).length;
  ctx.font = 'italic 20px "EB Garamond", Georgia, serif';
  ctx.fillStyle = '#543b22';
  ctx.textAlign = 'left';
  ctx.fillText('Thoughts with Smoke', pageX + 98, footerLineY + 36);

  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(94, 67, 38, 0.85)';
  ctx.textAlign = 'right';
  ctx.fillText(`f. 1 · ${words} words`, pageX + pageW - 98, footerLineY + 36);

  ctx.restore();

  // Crisp subtle darkened torn border stroke
  ctx.save();
  traceTornParchmentPath(ctx, pageX, pageY, pageW, pageH);
  ctx.strokeStyle = 'rgba(84, 50, 18, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  return new Promise<boolean>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slugifyTitle(note.title || 'thought')}-smoked-page.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve(true);
    }, 'image/png');
  });
}
