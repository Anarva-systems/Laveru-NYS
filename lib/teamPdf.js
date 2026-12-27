// Zero-dependency PDF 1.4 generator for a captain's final team squad sheet.
// Uses standard PDF Type1 fonts (Helvetica, Helvetica-Bold) and exact byte-offset xref.

export function isAuctionDone(state) {
  if (!state || state.current) return false;
  const players = state.players || [];
  if (players.length === 0) return false;
  return !players.some((p) => p.status === 'waiting');
}

// Escape PDF string literal & strip non-printable/non-ASCII chars so WinAnsi viewers stay crisp.
function pdfText(value) {
  return String(value ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function fit(value, maxChars) {
  const s = String(value ?? '').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > maxChars ? `${s.slice(0, maxChars - 1)}...` : s;
}

const fmtPts = (n) => `${Number(n || 0).toLocaleString('en-IN')} pts`;

export function safeFilename(teamName) {
  const slug = String(teamName || 'team')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${slug || 'team'}-squad.pdf`;
}

export function buildTeamPdf({ team, players, purseLeft, totalSpent, bonus = 0, generatedAt = new Date() }) {
  const W = 595.28; // A4 width (pt)
  const H = 841.89; // A4 height (pt)
  const M = 46;
  const CW = W - M * 2;
  const ROWS_FIRST_PAGE = 22;
  const ROWS_OTHER_PAGE = 30;

  // Split players across pages cleanly
  const pages = [];
  if (players.length === 0) {
    pages.push([]);
  } else {
    let idx = 0;
    pages.push(players.slice(idx, idx + ROWS_FIRST_PAGE));
    idx += ROWS_FIRST_PAGE;
    while (idx < players.length) {
      pages.push(players.slice(idx, idx + ROWS_OTHER_PAGE));
      idx += ROWS_OTHER_PAGE;
    }
  }

  const drawText = (x, y, text, font = 'F1', size = 10, color = '0.169 0.125 0.122') =>
    `${color} rg BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfText(text)}) Tj ET\n`;

  const rect = (x, y, w, h, fill) => `${fill} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f\n`;

  const line = (x1, y1, x2, y2, width = 0.6, stroke = '0.741 0.718 0.690') =>
    `${stroke} RG ${width.toFixed(2)} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S\n`;

  const dateStr = generatedAt.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const contentStreams = pages.map((rows, pageIdx) => {
    let s = '';
    const isFirst = pageIdx === 0;
    // Crimson top rule (#7e2a25)
    s += rect(0, H - 10, W, 10, '0.494 0.165 0.145');

    let y = H - 52;
    if (isFirst) {
      s += drawText(M, y, 'LAVERU NYS', 'F2', 22, '0.494 0.165 0.145');
      s += drawText(M, y - 18, 'Netaji Yuvajanasangam Laveru - Official Team Squad', 'F1', 11, '0.400 0.353 0.341');
      s += line(M, y - 30, W - M, y - 30, 1.2, '0.169 0.125 0.122');

      // Summary card
      const cardY = y - 118;
      s += rect(M, cardY, CW, 76, '0.957 0.953 0.937');
      s += `${'0.741 0.718 0.690'} RG 0.8 w ${M} ${cardY} ${CW} 76 re S\n`;
      s += drawText(M + 14, cardY + 52, fit(team.name, 42), 'F2', 17, '0.169 0.125 0.122');
      s += drawText(M + 14, cardY + 34, `Captain: ${fit(team.captain, 44)}`, 'F1', 10.5, '0.400 0.353 0.341');
      const bonusNote = bonus > 0 ? `  |  Added Coins: ${fmtPts(bonus)}` : '';
      s += drawText(
        M + 14,
        cardY + 14,
        `Players: ${players.length}  |  Spent: ${fmtPts(totalSpent)}  |  Remaining: ${fmtPts(purseLeft)}${bonusNote}`,
        'F2',
        9.5,
        '0.169 0.125 0.122'
      );
      y = cardY - 26;
    } else {
      s += drawText(M, y, `${fit(team.name, 40)} - Squad (cont.)`, 'F2', 13, '0.169 0.125 0.122');
      s += line(M, y - 10, W - M, y - 10, 0.8, '0.169 0.125 0.122');
      y -= 28;
    }

    // Table header
    const colNo = M + 8;
    const colName = M + 42;
    const colRole = M + 275;
    const colPrice = W - M - 88;
    s += rect(M, y - 20, CW, 24, '0.169 0.125 0.122');
    s += drawText(colNo, y - 12, '#', 'F2', 9.5, '1 1 1');
    s += drawText(colName, y - 12, 'PLAYER NAME', 'F2', 9.5, '1 1 1');
    s += drawText(colRole, y - 12, 'ROLE', 'F2', 9.5, '1 1 1');
    s += drawText(colPrice, y - 12, 'PRICE', 'F2', 9.5, '1 1 1');
    y -= 20;

    if (rows.length === 0) {
      s += drawText(colName, y - 22, 'No players bought by this team.', 'F1', 10.5, '0.400 0.353 0.341');
      y -= 34;
    } else {
      const startIndex = isFirst ? 0 : ROWS_FIRST_PAGE + (pageIdx - 1) * ROWS_OTHER_PAGE;
      rows.forEach((p, i) => {
        const rowH = 22;
        if (i % 2 === 1) s += rect(M, y - rowH, CW, rowH, '0.976 0.973 0.961');
        s += drawText(colNo, y - 15, String(startIndex + i + 1), 'F1', 10, '0.400 0.353 0.341');
        s += drawText(colName, y - 15, fit(p.name, 34), 'F1', 10, '0.169 0.125 0.122');
        s += drawText(colRole, y - 15, fit(p.role || 'Player', 22), 'F1', 9.5, '0.400 0.353 0.341');
        s += drawText(colPrice, y - 15, fmtPts(p.price), 'F2', 9.5, '0.169 0.125 0.122');
        s += line(M, y - rowH, W - M, y - rowH, 0.5, '0.820 0.800 0.776');
        y -= rowH;
      });
    }

    // Total row on last page
    if (pageIdx === pages.length - 1 && players.length > 0) {
      s += rect(M, y - 24, CW, 24, '0.957 0.953 0.937');
      s += drawText(colName, y - 15, `TOTAL (${players.length} ${players.length === 1 ? 'player' : 'players'})`, 'F2', 9.5, '0.169 0.125 0.122');
      s += drawText(colPrice, y - 15, fmtPts(totalSpent), 'F2', 9.5, '0.494 0.165 0.145');
      s += line(M, y - 24, W - M, y - 24, 1, '0.169 0.125 0.122');
    }

    // Footer
    s += line(M, 42, W - M, 42, 0.5, '0.741 0.718 0.690');
    s += drawText(M, 28, `Generated on ${dateStr} - Laveru NYS Auction Record`, 'F1', 8.5, '0.400 0.353 0.341');
    s += drawText(W - M - 52, 28, `Page ${pageIdx + 1} of ${pages.length}`, 'F1', 8.5, '0.400 0.353 0.341');
    return s;
  });

  // Assemble PDF objects with exact byte offsets
  const objects = [];
  const addObj = (body) => { objects.push(body); return objects.length; };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj('');   // placeholder 2
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const pageIds = [];
  for (const stream of contentStreams) {
    const streamBuf = Buffer.from(stream, 'utf8');
    const contentId = addObj(`<< /Length ${streamBuf.length} >>\nstream\n${stream}endstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] ` +
        `/Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> ` +
        `/Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const chunks = [Buffer.from('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n', 'latin1')];
  const offsets = [0];
  let bytePos = chunks[0].length;

  objects.forEach((obj, i) => {
    offsets.push(bytePos);
    const buf = Buffer.from(`${i + 1} 0 obj\n${obj}\nendobj\n`, 'utf8');
    chunks.push(buf);
    bytePos += buf.length;
  });

  const xrefPos = bytePos;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  chunks.push(Buffer.from(xref, 'utf8'));

  return Buffer.concat(chunks);
}
