import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFFont } from 'pdf-lib';

function safeText(input: unknown): string {
  return String(input ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '?')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrap(text: string, max = 92): string[] {
  const words = safeText(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > max) {
      if (line) lines.push(line);
      line = w.length > max ? w.slice(0, max) : w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export type PdfItem = {
  fileName: string;
  mime: string;
  sha256: string;
  deviceTime?: string;
  receivedAt?: string;
  bytes?: Uint8Array | null;
};

export type PdfCustody = {
  ts?: string;
  action?: string;
  evidenceId?: string;
  prevHash?: string;
  entryHash?: string;
};

export type PdfExhibit = {
  exhibit_id?: string;
  item_id?: string;
  file_name?: string;
  mime_type?: string;
  device_time_utc?: string;
  received_at_utc?: string;
  sha256?: string;
  source?: string;
  neutral_description?: string;
};

export type PdfChronology = {
  when_utc?: string;
  what_observed?: string;
  exhibit_ids?: string[];
};

export type PdfSummary = {
  document_title?: string;
  purpose?: string;
  methodology?: string;
  factual_narrative?: string;
  incident_summary?: string;
  chronology?: PdfChronology[];
  conduct_labels?: string[];
  exhibit_schedule?: PdfExhibit[];
  integrity_statement?: string;
  authentication_notes?: string;
  applicable_provisions?: Array<{
    instrument?: string;
    article?: string;
    relevance?: string;
  }>;
  limitations?: string;
  disclaimer?: string;
  approvedNotes?: string;
};

type DrawCtx = {
  doc: PDFDocument;
  font: PDFFont;
  fontBold: PDFFont;
  color: ReturnType<typeof rgb>;
  muted: ReturnType<typeof rgb>;
  rule: ReturnType<typeof rgb>;
};

function newPage(ctx: DrawCtx): { page: PDFPage; y: number } {
  const page = ctx.doc.addPage([595, 842]);
  return { page, y: 800 };
}

function ensureSpace(
  ctx: DrawCtx,
  page: PDFPage,
  y: number,
  need: number,
): { page: PDFPage; y: number } {
  if (y - need >= 48) return { page, y };
  const next = newPage(ctx);
  return next;
}

function heading(
  ctx: DrawCtx,
  page: PDFPage,
  y: number,
  title: string,
): number {
  page.drawText(safeText(title).slice(0, 70), {
    x: 50,
    y,
    size: 13,
    font: ctx.fontBold,
    color: ctx.color,
  });
  page.drawLine({
    start: { x: 50, y: y - 4 },
    end: { x: 545, y: y - 4 },
    thickness: 0.6,
    color: ctx.rule,
  });
  return y - 20;
}

function paras(
  ctx: DrawCtx,
  page: PDFPage,
  y: number,
  text: string,
  size = 10,
): { page: PDFPage; y: number } {
  let cur = { page, y };
  for (const line of wrap(text, 92)) {
    cur = ensureSpace(ctx, cur.page, cur.y, size + 6);
    cur.page.drawText(line.slice(0, 110), {
      x: 50,
      y: cur.y,
      size,
      font: ctx.font,
      color: ctx.color,
    });
    cur.y -= size + 4;
  }
  cur.y -= 6;
  return cur;
}

function footer(page: PDFPage, font: PDFFont, muted: ReturnType<typeof rgb>, n: number, total: number) {
  page.drawText(
    safeText(`Confidential — for counsel / legal aid  |  Page ${n} of ${total}`).slice(0, 90),
    { x: 50, y: 28, size: 8, font, color: muted },
  );
}

export async function buildEvidencePdf(input: {
  summary: PdfSummary;
  items: PdfItem[];
  custody: PdfCustody[];
  generatedAt?: string;
}): Promise<Uint8Array> {
  const {
    summary,
    items,
    custody,
    generatedAt = new Date().toISOString(),
  } = input;

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.TimesRoman);
  const fontBold = await doc.embedFont(StandardFonts.TimesRomanBold);
  const color = rgb(0.08, 0.1, 0.12);
  const muted = rgb(0.32, 0.34, 0.36);
  const rule = rgb(0.55, 0.57, 0.6);
  const ctx: DrawCtx = { doc, font, fontBold, color, muted, rule };

  const narrative =
    summary.factual_narrative ||
    summary.incident_summary ||
    '(No factual narrative was generated.)';
  const title =
    summary.document_title ||
    'Digital Evidence Pack — Integrity Schedule';

  // —— 1. Cover / certificate of production ——
  {
    let { page, y } = newPage(ctx);
    y = 780;
    page.drawText('DAILY NOTES', {
      x: 50,
      y,
      size: 11,
      font: fontBold,
      color: muted,
    });
    y -= 18;
    page.drawText('DIGITAL EVIDENCE PACK', {
      x: 50,
      y,
      size: 20,
      font: fontBold,
      color,
    });
    y -= 16;
    page.drawLine({
      start: { x: 50, y },
      end: { x: 545, y },
      thickness: 1.2,
      color,
    });
    y -= 28;
    for (const line of wrap(title, 70)) {
      page.drawText(line, { x: 50, y, size: 12, font: fontBold, color });
      y -= 16;
    }
    y -= 8;
    page.drawText(`Produced (UTC): ${safeText(generatedAt)}`, {
      x: 50,
      y,
      size: 10,
      font,
      color: muted,
    });
    y -= 14;
    page.drawText(`Exhibit count: ${items.length}`, {
      x: 50,
      y,
      size: 10,
      font,
      color: muted,
    });
    y -= 28;

    y = heading(ctx, page, y, '1. Purpose');
    ({ page, y } = paras(
      ctx,
      page,
      y,
      summary.purpose ||
        'Assist counsel or legal aid in reviewing preserved digital materials.',
    ));

    y = heading(ctx, page, y, '2. Certificate of production (summary)');
    ({ page, y } = paras(
      ctx,
      page,
      y,
      'Each listed item was hashed (SHA-256) and encrypted on the producing device before upload. ' +
        'The server retains ciphertext only. This PDF was assembled locally after decryption. ' +
        'Court admissibility is not guaranteed. The producing party retains the burden of authenticity under applicable law, including Computer Crime Proclamation No. 958/2016 Arts. 33 and 34 where relevant.',
    ));

    if (summary.conduct_labels?.length) {
      y = heading(ctx, page, y, '3. Neutral conduct labels (alleged)');
      for (const label of summary.conduct_labels) {
        ({ page, y } = ensureSpace(ctx, page, y, 18));
        page.drawText(`• ${safeText(label).slice(0, 90)}`, {
          x: 56,
          y,
          size: 10,
          font,
          color,
        });
        y -= 14;
      }
    }
  }

  // —— 2. Methodology, integrity, narrative ——
  {
    let { page, y } = newPage(ctx);
    y = heading(ctx, page, y, '4. Preservation methodology');
    ({ page, y } = paras(
      ctx,
      page,
      y,
      summary.methodology ||
        'Client-side SHA-256 hashing; AES-256-GCM encryption before upload; ciphertext-only server storage; local pack assembly; append-only custody hash chain.',
    ));

    y = heading(ctx, page, y, '5. Integrity statement');
    ({ page, y } = paras(
      ctx,
      page,
      y,
      summary.integrity_statement ||
        'SHA-256 digests uniquely identify file bytes. A one-bit change alters the digest. Custody entries are chained.',
    ));

    y = heading(ctx, page, y, '6. Authentication notes');
    ({ page, y } = paras(
      ctx,
      page,
      y,
      summary.authentication_notes ||
        'Electronic records may be admissible under applicable law; authenticity must be proven by the producing party.',
    ));

    y = heading(ctx, page, y, '7. Factual narrative (from metadata and approved notes)');
    ({ page, y } = paras(ctx, page, y, narrative));
  }

  // —— 3. Chronology ——
  {
    let { page, y } = newPage(ctx);
    y = heading(ctx, page, y, '8. Chronology');
    const chrono = summary.chronology || [];
    if (!chrono.length) {
      ({ page, y } = paras(ctx, page, y, 'Not stated in the provided materials.'));
    }
    for (const row of chrono) {
      ({ page, y } = ensureSpace(ctx, page, y, 48));
      page.drawText(safeText(row.when_utc || 'Unknown time').slice(0, 40), {
        x: 50,
        y,
        size: 10,
        font: fontBold,
        color,
      });
      y -= 13;
      const exhibits = (row.exhibit_ids || []).join(', ') || '—';
      ({ page, y } = paras(
        ctx,
        page,
        y,
        `${row.what_observed || ''}  [Exhibits: ${exhibits}]`,
        10,
      ));
    }
  }

  // —— 4. Exhibit schedule ——
  {
    let { page, y } = newPage(ctx);
    y = heading(ctx, page, y, '9. Exhibit schedule');
    const schedule: PdfExhibit[] =
      summary.exhibit_schedule && summary.exhibit_schedule.length
        ? summary.exhibit_schedule
        : items.map((it, i) => ({
            exhibit_id: `EX-${String(i + 1).padStart(3, '0')}`,
            file_name: it.fileName,
            mime_type: it.mime,
            device_time_utc: it.deviceTime,
            received_at_utc: it.receivedAt,
            sha256: it.sha256,
            source: 'screenshot',
            neutral_description: 'Preserved digital item',
          }));

    for (const ex of schedule) {
      ({ page, y } = ensureSpace(ctx, page, y, 78));
      page.drawText(
        safeText(`${ex.exhibit_id || 'EX'} — ${ex.file_name || ''}`).slice(0, 80),
        { x: 50, y, size: 11, font: fontBold, color },
      );
      y -= 14;
      ({ page, y } = paras(
        ctx,
        page,
        y,
        [
          ex.neutral_description,
          `MIME: ${ex.mime_type || '—'}`,
          `Source: ${ex.source || '—'}`,
          `Device time (UTC): ${ex.device_time_utc || '—'}`,
          `Received (UTC): ${ex.received_at_utc || '—'}`,
          `SHA-256: ${ex.sha256 || '—'}`,
        ]
          .filter(Boolean)
          .join(' | '),
        9,
      ));
    }
  }

  // —— 5. Provisions / limitations ——
  {
    let { page, y } = newPage(ctx);
    y = heading(ctx, page, y, '10. Cited provisions (legal information only)');
    const provisions = summary.applicable_provisions || [];
    if (!provisions.length) {
      ({ page, y } = paras(ctx, page, y, 'No provisions retrieved for citation.'));
    }
    for (const p of provisions) {
      ({ page, y } = ensureSpace(ctx, page, y, 40));
      page.drawText(
        safeText(`${p.instrument || ''} Art. ${p.article || ''}`).slice(0, 85),
        { x: 50, y, size: 10, font: fontBold, color },
      );
      y -= 13;
      if (p.relevance) {
        ({ page, y } = paras(ctx, page, y, String(p.relevance), 9));
      } else {
        y -= 6;
      }
    }

    y = heading(ctx, page, y, '11. Limitations');
    ({ page, y } = paras(
      ctx,
      page,
      y,
      summary.limitations ||
        'This pack does not guarantee court admission. Contents beyond provided notes were not independently verified.',
    ));

    y = heading(ctx, page, y, '12. Disclaimer');
    ({ page, y } = paras(
      ctx,
      page,
      y,
      summary.disclaimer ||
        'This is legal information, not legal advice. For advice contact EWLA (ewla-et.org) or a legal-aid centre.',
      10,
    ));
  }

  // —— 6. Chain of custody ——
  {
    let { page, y } = newPage(ctx);
    y = heading(ctx, page, y, '13. Chain of custody log');
    if (!custody.length) {
      ({ page, y } = paras(ctx, page, y, '(No custody entries recorded.)'));
    }
    for (const c of custody) {
      ({ page, y } = ensureSpace(ctx, page, y, 44));
      page.drawText(
        safeText(`${c.ts || ''}  |  ${c.action || ''}  |  evidence=${c.evidenceId || ''}`).slice(
          0,
          95,
        ),
        { x: 50, y, size: 9, font: fontBold, color },
      );
      y -= 12;
      page.drawText(
        safeText(
          `prev=${c.prevHash ? String(c.prevHash).slice(0, 20) + '…' : '(genesis)'}  entry=${c.entryHash || ''}`,
        ).slice(0, 100),
        { x: 50, y, size: 7, font, color: muted },
      );
      y -= 16;
    }
  }

  // —— 7. Exhibit images ——
  for (let i = 0; i < items.slice(0, 8).length; i++) {
    const it = items[i]!;
    if (!it.bytes) continue;
    try {
      const page = doc.addPage([595, 842]);
      const mime = String(it.mime || '');
      let img;
      if (mime.includes('png')) img = await doc.embedPng(it.bytes);
      else if (mime.includes('jpeg') || mime.includes('jpg'))
        img = await doc.embedJpg(it.bytes);
      else {
        try {
          img = await doc.embedPng(it.bytes);
        } catch {
          img = await doc.embedJpg(it.bytes);
        }
      }
      const exhibitLabel = `EX-${String(i + 1).padStart(3, '0')}`;
      page.drawText(
        safeText(`${exhibitLabel} — ${it.fileName}`).slice(0, 80),
        { x: 50, y: 800, size: 11, font: fontBold, color },
      );
      page.drawText(
        safeText(`SHA-256: ${it.sha256}`).slice(0, 95),
        { x: 50, y: 784, size: 8, font, color: muted },
      );
      const scale = Math.min(495 / img.width, 680 / img.height, 1);
      const w = img.width * scale;
      const h = img.height * scale;
      page.drawImage(img, { x: 50, y: 760 - h, width: w, height: h });
    } catch {
      /* skip undecodable bytes */
    }
  }

  const pages = doc.getPages();
  pages.forEach((p, idx) => footer(p, font, muted, idx + 1, pages.length));

  return doc.save();
}
