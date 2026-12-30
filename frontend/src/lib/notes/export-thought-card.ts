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

/**
 * Renders any saved note into a crisp 1080x1350 Gold Flake Reserve / Noir
 * portrait PNG ("Thought Card") ready for sharing on Instagram, X, or WhatsApp.
 */
export async function exportThoughtCardPng(note: NoteWithRelations): Promise<boolean> {
  if (typeof document === 'undefined') return false;

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // 1. Gold Flake dark toasted-tobacco gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#1B1109');
  bg.addColorStop(0.45, '#2E1C0E');
  bg.addColorStop(0.78, '#3B2311');
  bg.addColorStop(1, '#140C07');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Warm honey-cork spotlight top-left
  const spot1 = ctx.createRadialGradient(220, 260, 40, 220, 260, 560);
  spot1.addColorStop(0, 'rgba(224, 155, 56, 0.34)');
  spot1.addColorStop(0.6, 'rgba(166, 36, 34, 0.08)');
  spot1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spot1;
  ctx.fillRect(0, 0, width, height);

  // Crimson ember wash bottom-right
  const spot2 = ctx.createRadialGradient(900, 1120, 60, 900, 1120, 520);
  spot2.addColorStop(0, 'rgba(166, 36, 34, 0.28)');
  spot2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spot2;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle card frame (ribbed gold hairline)
  const pad = 74;
  ctx.strokeStyle = 'rgba(218, 165, 90, 0.48)';
  ctx.lineWidth = 3;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  // Honey-cork top accent bar
  const corkGrad = ctx.createLinearGradient(pad, 0, width - pad, 0);
  corkGrad.addColorStop(0, '#B56D1C');
  corkGrad.addColorStop(0.5, '#EAB056');
  corkGrad.addColorStop(1, '#B56D1C');
  ctx.fillStyle = corkGrad;
  ctx.fillRect(pad, pad, width - pad * 2, 16);

  // Heritage crimson thin ribbon underneath
  ctx.fillStyle = '#9E1F1E';
  ctx.fillRect(pad, pad + 16, width - pad * 2, 6);

  // 3. Soft curling smoke silhouette on top-right
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 239, 228, 0.14)';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(860, 440);
  ctx.bezierCurveTo(790, 340, 940, 260, 845, 160);
  ctx.stroke();
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(244, 239, 228, 0.1)';
  ctx.beginPath();
  ctx.moveTo(890, 420);
  ctx.bezierCurveTo(950, 320, 800, 230, 885, 140);
  ctx.stroke();
  ctx.restore();

  // 4. Category badge
  const categoryLabel = note.category?.name?.toUpperCase() || 'SMOKED THOUGHT';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#E9CFA0';
  ctx.fillText(categoryLabel, pad + 64, pad + 112);

  // 5. Note title
  const title = (note.title || 'Untitled Thought').trim();
  ctx.font = '700 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = '#FAF5EA';
  const titleLines = wrapText(ctx, title, width - pad * 2 - 128, 3);
  let y = pad + 215;
  for (const line of titleLines) {
    ctx.fillText(line, pad + 64, y);
    y += 78;
  }

  // Gold divider bar
  y += 22;
  ctx.fillStyle = 'rgba(224, 155, 56, 0.65)';
  ctx.fillRect(pad + 64, y, 120, 4);
  y += 64;

  // 6. Note body excerpt
  const body = (note.content || '').trim() || 'A quiet thought left resting in ash.';
  ctx.font = '400 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244, 239, 228, 0.88)';
  const bodyLines = wrapText(ctx, body, width - pad * 2 - 128, 13);
  for (const line of bodyLines) {
    ctx.fillText(line, pad + 64, y);
    y += 54;
  }

  // 7. Miniature horizontal smoked cigarette graphic at bottom
  const cigY = height - pad - 150;
  const cigX = pad + 64;
  // Cork tip
  ctx.fillStyle = '#DF9635';
  ctx.fillRect(cigX, cigY, 72, 16);
  // Gold ring
  ctx.fillStyle = '#F5DCA0';
  ctx.fillRect(cigX + 72, cigY, 6, 16);
  // Paper body
  ctx.fillStyle = '#F4EFE4';
  ctx.fillRect(cigX + 78, cigY, 150, 16);
  // Charred ash & ember dot
  ctx.fillStyle = '#524B45';
  ctx.fillRect(cigX + 228, cigY, 16, 16);
  ctx.fillStyle = '#FF5E1A';
  ctx.beginPath();
  ctx.arc(cigX + 248, cigY + 8, 8, 0, Math.PI * 2);
  ctx.fill();

  // 8. Brand watermark footer
  ctx.font = '700 30px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = '#FAF3E2';
  ctx.fillText('Thoughts with Smoke', cigX, height - pad - 72);

  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(233, 207, 160, 0.72)';
  ctx.fillText('WHERE THOUGHTS TAKE SHAPE', cigX, height - pad - 42);

  // Trigger clean PNG download
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

  return new Promise<boolean>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `thoughts-with-smoke-${slug || 'note'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve(true);
    }, 'image/png');
  });
}
