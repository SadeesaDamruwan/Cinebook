import QRCode from 'qrcode';

export function buildTicketQrPayload(booking) {
  return JSON.stringify({
    issuer: 'CineBook',
    bookingId: booking.id,
    movie: booking.movieTitle,
    hall: booking.hallName,
    date: booking.date,
    time: booking.time,
    seats: booking.seats || [],
    totalLKR: Number(booking.total || 0),
    status: booking.status || 'Confirmed'
  });
}

export async function generateQrDataUrl(booking, width = 220) {
  return QRCode.toDataURL(buildTicketQrPayload(booking), {
    width,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#090a0f',
      light: '#ffffff'
    }
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth, maxLines = 2) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function downloadTicketPng(booking) {
  const W = 1200;
  const H = 520;
  const STUB_X = 835;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Outer canvas background
  ctx.fillStyle = '#06070b';
  ctx.fillRect(0, 0, W, H);

  // Main ticket card with rounded corners
  const pad = 24;
  const cardX = pad;
  const cardY = pad;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
  const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  bgGrad.addColorStop(0, '#121622');
  bgGrad.addColorStop(0.55, '#0d1018');
  bgGrad.addColorStop(1, '#171324');
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.clip();

  // Ambient red & gold glow accents
  const redGlow = ctx.createRadialGradient(160, 90, 10, 160, 90, 320);
  redGlow.addColorStop(0, 'rgba(229, 9, 20, 0.22)');
  redGlow.addColorStop(1, 'rgba(229, 9, 20, 0)');
  ctx.fillStyle = redGlow;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  const goldGlow = ctx.createRadialGradient(STUB_X + 170, 420, 10, STUB_X + 170, 420, 260);
  goldGlow.addColorStop(0, 'rgba(245, 158, 11, 0.14)');
  goldGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = goldGlow;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // Top premiere accent bar
  const topGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
  topGrad.addColorStop(0, '#e50914');
  topGrad.addColorStop(0.6, '#f59e0b');
  topGrad.addColorStop(1, '#e50914');
  ctx.fillStyle = topGrad;
  ctx.fillRect(cardX, cardY, cardW, 8);

  // Stub subtle panel tint
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.fillRect(STUB_X, cardY + 8, cardX + cardW - STUB_X, cardH - 8);

  // Brand header (Left)
  const leftX = cardX + 44;
  ctx.font = '800 28px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Cine', leftX, cardY + 66);
  const cineWidth = ctx.measureText('Cine').width;
  ctx.fillStyle = '#e50914';
  ctx.fillText('Book', leftX + cineWidth, cardY + 66);

  ctx.font = '600 11px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('OFFICIAL DIGITAL E-TICKET  •  MIDNIGHT PREMIERE', leftX, cardY + 88);

  // Confirmed badge
  const badgeText = booking.status === 'Cancelled' ? 'CANCELLED' : 'CONFIRMED  •  PAID';
  ctx.font = '700 12px Inter, system-ui, -apple-system, sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 28;
  const badgeX = STUB_X - 40 - badgeW;
  const badgeY = cardY + 42;
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, 30, 15);
  ctx.fillStyle = booking.status === 'Cancelled' ? 'rgba(239, 68, 68, 0.18)' : 'rgba(16, 185, 129, 0.18)';
  ctx.fill();
  ctx.strokeStyle = booking.status === 'Cancelled' ? 'rgba(239, 68, 68, 0.5)' : 'rgba(16, 185, 129, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = booking.status === 'Cancelled' ? '#fca5a5' : '#34d399';
  ctx.fillText(badgeText, badgeX + 14, badgeY + 19);

  // Movie Title
  ctx.font = '800 36px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  const titleLines = wrapText(ctx, booking.movieTitle || 'Movie Screening', STUB_X - leftX - 48, 2);
  titleLines.forEach((line, i) => {
    ctx.fillText(line, leftX, cardY + 148 + i * 44);
  });

  // Divider line
  const gridTop = cardY + (titleLines.length > 1 ? 216 : 186);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftX, gridTop);
  ctx.lineTo(STUB_X - 40, gridTop);
  ctx.stroke();

  // Details Grid (2 columns)
  const col1X = leftX;
  const col2X = leftX + 370;

  const drawField = (label, value, x, y, valueColor = '#f8fafc', maxW = 340, maxLines = 1) => {
    ctx.font = '700 11px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(label.toUpperCase(), x, y);

    ctx.font = maxLines > 1
      ? '700 15px Inter, system-ui, -apple-system, sans-serif'
      : '700 18px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillStyle = valueColor;
    const lines = wrapText(ctx, value, maxW, maxLines);
    lines.forEach((line, idx) => {
      ctx.fillText(line || '', x, y + 24 + idx * 20);
    });
  };

  drawField('Cinema & Auditorium', booking.hallName || 'CineBook Hall', col1X, gridTop + 34, '#ffffff', 350, 2);
  drawField('Date & Showtime', `${booking.date || ''}  •  ${booking.time || ''}`, col2X, gridTop + 34, '#ffffff', 340);

  drawField(
    'Ticket Holder',
    booking.customerName || 'CineBook Guest',
    col1X,
    gridTop + 104,
    '#e2e8f0',
    350
  );
  const formattedTotal = `LKR ${Number(booking.total || 0).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
  drawField('Total Paid', formattedTotal, col2X, gridTop + 104, '#34d399', 340);

  // Seats Pill Row
  const seatsY = gridTop + 168;
  ctx.font = '700 11px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('RESERVED SEATS', col1X, seatsY);

  let pillX = col1X;
  const seats = Array.isArray(booking.seats) ? booking.seats : [];
  ctx.font = '800 14px Inter, system-ui, -apple-system, sans-serif';
  for (const seat of seats.slice(0, 8)) {
    const isBox = String(seat).toUpperCase().startsWith('BOX');
    const label = isBox ? `♥ ${seat}` : seat;
    const pw = ctx.measureText(label).width + 24;
    if (pillX + pw > STUB_X - 40) break;

    drawRoundedRect(ctx, pillX, seatsY + 12, pw, 32, 8);
    ctx.fillStyle = isBox ? 'rgba(244, 63, 94, 0.2)' : 'rgba(245, 158, 11, 0.18)';
    ctx.fill();
    ctx.strokeStyle = isBox ? 'rgba(244, 63, 94, 0.6)' : 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = isBox ? '#fda4af' : '#fbbf24';
    ctx.fillText(label, pillX + 12, seatsY + 33);
    pillX += pw + 10;
  }

  // Footer note on left
  ctx.font = '500 11px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText(
    `Booking Ref: ${booking.id}${booking.transactionId ? `  •  Payment Ref: ${booking.transactionId}` : ''}`,
    leftX,
    cardY + cardH - 22
  );

  // Dashed vertical perforation line
  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(STUB_X, cardY + 26);
  ctx.lineTo(STUB_X, cardY + cardH - 26);
  ctx.stroke();
  ctx.restore();

  // Right Stub: Real Scannable QR Code
  const stubCenterX = STUB_X + (cardX + cardW - STUB_X) / 2;

  ctx.textAlign = 'center';
  ctx.font = '700 12px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('ADMIT ONE / GROUP PASS', stubCenterX, cardY + 62);

  // White QR container
  const qrBoxSize = 236;
  const qrBoxX = stubCenterX - qrBoxSize / 2;
  const qrBoxY = cardY + 86;
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  const qrDataUrl = await generateQrDataUrl(booking, 212);
  const qrImg = await loadImage(qrDataUrl);
  ctx.drawImage(qrImg, qrBoxX + 12, qrBoxY + 12, qrBoxSize - 24, qrBoxSize - 24);

  // Booking ID under QR
  ctx.font = '800 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(booking.id || 'CB-TICKET', stubCenterX, qrBoxY + qrBoxSize + 40);

  ctx.font = '600 11px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('SCAN QR CODE AT CINEMA ENTRANCE', stubCenterX, qrBoxY + qrBoxSize + 68);

  ctx.font = '500 11px Inter, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#64748b';
  ctx.fillText('Please arrive 15 mins before showtime', stubCenterX, cardY + cardH - 22);

  ctx.restore();

  // Outer card border
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Semicircular ticket tear notches (top & bottom at perforation line)
  ctx.fillStyle = '#06070b';
  ctx.beginPath();
  ctx.arc(STUB_X, cardY, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(STUB_X, cardY + cardH, 18, 0, Math.PI * 2);
  ctx.fill();

  // Trigger PNG download
  const pngUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = pngUrl;
  a.download = `${booking.id}-CineBook-ETicket.png`;
  a.click();
}
