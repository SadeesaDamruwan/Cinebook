const nodemailer = require("nodemailer");
const QRCode = require("qrcode");

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

let cachedTransporter = null;

function isEmailConfigured() {
  if (process.env.NODE_ENV === "test") return false;
  return Boolean(
    (process.env.SMTP_USER || "").trim() && (process.env.SMTP_PASS || "").trim()
  );
}

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "");

  cachedTransporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
  return cachedTransporter;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatLkr(amount) {
  return `LKR ${Number(amount || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

async function sendMailSafe(mailOptions) {
  if (!isEmailConfigured()) {
    return { sent: false, reason: "SMTP_USER or SMTP_PASS not configured" };
  }
  try {
    const transporter = getTransporter();
    const from =
      (process.env.SMTP_FROM || "").trim() ||
      `CineBook <${(process.env.SMTP_USER || "").trim()}>`;
    const info = await transporter.sendMail({ from, ...mailOptions });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.warn(`Email delivery failed (${mailOptions.to}): ${err.message}`);
    return { sent: false, error: err.message };
  }
}

/* 1. Welcome email when a user creates an account */
async function sendWelcomeEmail(user) {
  if (!user?.email) return { sent: false };
  const name = escapeHtml(user.name || "Movie Lover");
  const html = `
    <div style="background:#090a0f;color:#f1f5f9;font-family:Inter,Arial,sans-serif;padding:32px 16px;">
      <div style="max-width:560px;margin:0 auto;background:#121622;border:1px solid #252a3a;border-radius:18px;overflow:hidden;">
        <div style="height:6px;background:linear-gradient(90deg,#e50914,#f59e0b,#e50914);"></div>
        <div style="padding:32px;">
          <div style="font-size:24px;font-weight:800;letter-spacing:-0.5px;">
            <span style="color:#ffffff;">Cine</span><span style="color:#e50914;">Book</span>
          </div>
          <p style="font-size:11px;letter-spacing:2px;color:#94a3b8;text-transform:uppercase;margin:4px 0 24px;">
            Midnight Premiere • Luxury Cinema
          </p>
          <h1 style="font-size:22px;margin:0 0 12px;color:#ffffff;">Welcome to CineBook, ${name}!</h1>
          <p style="font-size:14px;line-height:1.6;color:#cbd5e1;margin:0 0 20px;">
            Your account (<strong>${escapeHtml(user.email)}</strong>) is ready. Browse live Now Playing &amp; Upcoming movies, choose your preferred cinema, and book Standard Seats, VIP Seats, or Couple Boxes with instant QR E-Tickets.
          </p>
          <a href="${escapeHtml(CLIENT_URL)}" style="display:inline-block;background:#e50914;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">
            Browse Movies &amp; Showtimes
          </a>
          <p style="font-size:12px;color:#64748b;margin:28px 0 0;border-top:1px solid #252a3a;padding-top:16px;">
            If you did not create this CineBook account, you can safely ignore this email.
          </p>
        </div>
      </div>
    </div>
  `;

  return sendMailSafe({
    to: user.email,
    subject: "Welcome to CineBook — Your Cinema Account is Ready",
    html,
  });
}

/* 2. Password reset email */
async function sendPasswordResetEmail(user, rawToken) {
  if (!user?.email) return { sent: false };
  const resetUrl = `${CLIENT_URL.replace(/\/+$/, "")}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const name = escapeHtml(user.name || "Member");

  const html = `
    <div style="background:#090a0f;color:#f1f5f9;font-family:Inter,Arial,sans-serif;padding:32px 16px;">
      <div style="max-width:560px;margin:0 auto;background:#121622;border:1px solid #252a3a;border-radius:18px;overflow:hidden;">
        <div style="height:6px;background:linear-gradient(90deg,#e50914,#f59e0b,#e50914);"></div>
        <div style="padding:32px;">
          <div style="font-size:24px;font-weight:800;">
            <span style="color:#ffffff;">Cine</span><span style="color:#e50914;">Book</span>
          </div>
          <h1 style="font-size:20px;margin:20px 0 12px;color:#ffffff;">Reset Your Password</h1>
          <p style="font-size:14px;line-height:1.6;color:#cbd5e1;margin:0 0 20px;">
            Hi ${name}, we received a request to reset your CineBook password. Click the button below within <strong>15 minutes</strong> to choose a new password:
          </p>
          <a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#e50914;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">
            Reset Password
          </a>
          <div style="margin:22px 0 0;background:#0d1018;border:1px solid #252a3a;border-radius:10px;padding:12px 14px;">
            <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;margin-bottom:4px;">Or copy your reset token:</div>
            <div style="font-family:monospace;font-size:12px;color:#fbbf24;word-break:break-all;">${escapeHtml(rawToken)}</div>
          </div>
          <p style="font-size:12px;color:#64748b;margin:24px 0 0;border-top:1px solid #252a3a;padding-top:16px;">
            If you did not request a password reset, please ignore this email—your account remains secure.
          </p>
        </div>
      </div>
    </div>
  `;

  return sendMailSafe({
    to: user.email,
    subject: "CineBook — Password Reset Request",
    html,
  });
}

/* 3 & 4. Booking confirmation + Official QR E-Ticket email after payment */
async function sendBookingETicketEmail(booking) {
  const recipient = booking?.customerEmail;
  if (!recipient) return { sent: false };

  const qrPayload = JSON.stringify({
    issuer: "CineBook",
    bookingId: booking.id,
    movie: booking.movieTitle,
    hall: booking.hallName,
    date: booking.date,
    time: booking.time,
    seats: booking.seats || [],
    totalLKR: Number(booking.total || 0),
    status: booking.status || "Confirmed",
  });

  const qrBuffer = await QRCode.toBuffer(qrPayload, {
    type: "png",
    width: 280,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#090a0f", light: "#ffffff" },
  });

  const seatBadges = (booking.seats || [])
    .map((s) => {
      const isBox = String(s).toUpperCase().startsWith("BOX");
      const bg = isBox ? "rgba(244,63,94,0.2)" : "rgba(245,158,11,0.18)";
      const border = isBox ? "#f43f5e" : "#f59e0b";
      const color = isBox ? "#fda4af" : "#fbbf24";
      return `<span style="display:inline-block;padding:5px 11px;margin:0 6px 6px 0;border-radius:7px;background:${bg};border:1px solid ${border};color:${color};font-weight:800;font-size:12px;">${isBox ? "♥ " : ""}${escapeHtml(s)}</span>`;
    })
    .join("");

  const html = `
    <div style="background:#06070b;color:#f1f5f9;font-family:Inter,Arial,sans-serif;padding:28px 14px;">
      <div style="max-width:640px;margin:0 auto;background:#121622;border:1px solid #252a3a;border-radius:20px;overflow:hidden;">
        <div style="height:6px;background:linear-gradient(90deg,#e50914,#f59e0b,#e50914);"></div>
        <div style="padding:28px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td>
                <div style="font-size:24px;font-weight:800;">
                  <span style="color:#ffffff;">Cine</span><span style="color:#e50914;">Book</span>
                </div>
                <div style="font-size:10px;letter-spacing:1.8px;color:#94a3b8;text-transform:uppercase;margin-top:3px;">
                  Official Digital E-Ticket • Midnight Premiere
                </div>
              </td>
              <td align="right" valign="top">
                <span style="display:inline-block;padding:6px 14px;border-radius:999px;background:rgba(16,185,129,0.18);border:1px solid rgba(16,185,129,0.5);color:#34d399;font-size:11px;font-weight:700;">
                  CONFIRMED • PAID
                </span>
              </td>
            </tr>
          </table>

          <h1 style="font-size:26px;font-weight:800;color:#ffffff;margin:22px 0 16px;">
            ${escapeHtml(booking.movieTitle)}
          </h1>

          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #252a3a;border-bottom:1px solid #252a3a;padding:16px 0;margin-bottom:20px;">
            <tr>
              <td width="52%" style="padding:8px 10px 8px 0;vertical-align:top;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700;">Cinema &amp; Auditorium</div>
                <div style="font-size:14px;color:#ffffff;font-weight:700;margin-top:4px;">${escapeHtml(booking.hallName)}</div>
              </td>
              <td width="48%" style="padding:8px 0;vertical-align:top;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700;">Date &amp; Showtime</div>
                <div style="font-size:14px;color:#ffffff;font-weight:700;margin-top:4px;">${escapeHtml(booking.date)} • ${escapeHtml(booking.time)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:12px 10px 4px 0;vertical-align:top;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700;">Ticket Holder</div>
                <div style="font-size:14px;color:#e2e8f0;font-weight:700;margin-top:4px;">${escapeHtml(booking.customerName || "CineBook Guest")}</div>
              </td>
              <td style="padding:12px 0 4px 0;vertical-align:top;">
                <div style="font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700;">Total Paid</div>
                <div style="font-size:16px;color:#34d399;font-weight:800;margin-top:4px;">${escapeHtml(formatLkr(booking.total))}</div>
              </td>
            </tr>
          </table>

          <div style="margin-bottom:22px;">
            <div style="font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700;margin-bottom:8px;">Reserved Seats</div>
            <div>${seatBadges}</div>
          </div>

          <div style="background:#0d1018;border:1px dashed #475569;border-radius:16px;padding:22px;text-align:center;">
            <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:1.5px;font-weight:700;margin-bottom:12px;">
              Admit One / Group Pass
            </div>
            <div style="display:inline-block;background:#ffffff;padding:12px;border-radius:14px;">
              <img src="cid:cinebook-qr" alt="E-Ticket QR Code" width="180" height="180" style="display:block;" />
            </div>
            <div style="font-family:monospace;font-size:20px;font-weight:800;color:#ffffff;margin-top:12px;">
              ${escapeHtml(booking.id)}
            </div>
            <div style="font-size:11px;color:#fbbf24;font-weight:700;letter-spacing:1px;margin-top:4px;">
              SCAN QR CODE AT CINEMA ENTRANCE
            </div>
          </div>

          <p style="font-size:11px;color:#64748b;margin:20px 0 0;text-align:center;">
            Booking Ref: ${escapeHtml(booking.id)}${booking.transactionId ? ` • Payment Ref: ${escapeHtml(booking.transactionId)}` : ""} • Please arrive 15 mins before showtime.
          </p>
        </div>
      </div>
    </div>
  `;

  return sendMailSafe({
    to: recipient,
    subject: `CineBook E-Ticket Confirmed • ${booking.movieTitle} (${booking.id})`,
    html,
    attachments: [
      {
        filename: `${booking.id}-CineBook-QR.png`,
        content: qrBuffer,
        cid: "cinebook-qr",
        contentType: "image/png",
      },
    ],
  });
}

/* 5. Contact Concierge inquiry email to owner + confirmation receipt to sender */
async function sendContactInquiryEmail({ name, email, subject, message, phone = "", bookingRef = "" }) {
  const ownerEmail =
    (process.env.OWNER_EMAIL || "").trim() ||
    (process.env.SMTP_USER || "").trim() ||
    "sadisazoome@gmail.com";

  const topic = escapeHtml(subject || "General Inquiry");
  const safeName = escapeHtml(name || "Guest");
  const safeEmail = escapeHtml(email || "");
  const safePhone = escapeHtml(phone || "");
  const safeRef = escapeHtml(bookingRef || "");
  const safeMsg = escapeHtml(message || "").replace(/\n/g, "<br/>");

  const ownerHtml = `
    <div style="background:#090a0f;color:#f1f5f9;font-family:Inter,Arial,sans-serif;padding:28px 16px;">
      <div style="max-width:600px;margin:0 auto;background:#121622;border:1px solid #252a3a;border-radius:18px;overflow:hidden;">
        <div style="height:6px;background:linear-gradient(90deg,#e50914,#f59e0b,#e50914);"></div>
        <div style="padding:28px;">
          <div style="font-size:22px;font-weight:800;">
            <span style="color:#ffffff;">Cine</span><span style="color:#e50914;">Book</span>
            <span style="font-size:11px;font-weight:700;color:#fbbf24;text-transform:uppercase;letter-spacing:1.5px;margin-left:10px;">
              Concierge Inquiry
            </span>
          </div>
          <div style="margin:16px 0 20px;">
            <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:rgba(229,9,20,0.18);border:1px solid rgba(229,9,20,0.5);color:#fca5a5;font-size:11px;font-weight:700;text-transform:uppercase;">
              ${topic}
            </span>
          </div>

          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #252a3a;border-bottom:1px solid #252a3a;padding:12px 0;margin-bottom:18px;font-size:13px;">
            <tr>
              <td style="padding:6px 0;color:#94a3b8;width:140px;">From:</td>
              <td style="padding:6px 0;color:#ffffff;font-weight:700;">${safeName} (${safeEmail})</td>
            </tr>
            ${safePhone ? `<tr><td style="padding:6px 0;color:#94a3b8;">Phone:</td><td style="padding:6px 0;color:#e2e8f0;">${safePhone}</td></tr>` : ""}
            ${safeRef ? `<tr><td style="padding:6px 0;color:#94a3b8;">Booking Ref:</td><td style="padding:6px 0;color:#fbbf24;font-family:monospace;font-weight:700;">${safeRef}</td></tr>` : ""}
          </table>

          <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;font-weight:700;margin-bottom:8px;">Message</div>
          <div style="background:#0d1018;border:1px solid #252a3a;border-radius:12px;padding:16px;font-size:14px;line-height:1.65;color:#e2e8f0;">
            ${safeMsg}
          </div>

          <p style="font-size:11px;color:#64748b;margin:20px 0 0;">
            Reply directly to this email to respond to ${safeName} (${safeEmail}).
          </p>
        </div>
      </div>
    </div>
  `;

  const ownerResult = await sendMailSafe({
    to: ownerEmail,
    replyTo: email,
    subject: `[CineBook • ${subject || "Contact"}] New inquiry from ${name}`,
    html: ownerHtml,
  });

  // Also send an automatic receipt to the guest
  if (email && email.toLowerCase() !== ownerEmail.toLowerCase()) {
    const guestHtml = `
      <div style="background:#090a0f;color:#f1f5f9;font-family:Inter,Arial,sans-serif;padding:28px 16px;">
        <div style="max-width:560px;margin:0 auto;background:#121622;border:1px solid #252a3a;border-radius:18px;overflow:hidden;">
          <div style="height:6px;background:linear-gradient(90deg,#e50914,#f59e0b,#e50914);"></div>
          <div style="padding:28px;">
            <div style="font-size:22px;font-weight:800;">
              <span style="color:#ffffff;">Cine</span><span style="color:#e50914;">Book</span>
            </div>
            <h1 style="font-size:20px;color:#ffffff;margin:18px 0 10px;">We received your message, ${safeName}!</h1>
            <p style="font-size:14px;line-height:1.6;color:#cbd5e1;margin:0 0 16px;">
              Thank you for contacting CineBook Concierge regarding <strong>${topic}</strong>. Our team typically responds within 2 hours.
            </p>
            <div style="background:#0d1018;border:1px solid #252a3a;border-radius:10px;padding:14px;font-size:13px;color:#94a3b8;">
              "${safeMsg}"
            </div>
          </div>
        </div>
      </div>
    `;
    sendMailSafe({
      to: email,
      subject: `CineBook Concierge — We received your ${subject || "inquiry"}`,
      html: guestHtml,
    }).catch(() => {});
  }

  return ownerResult;
}

module.exports = {
  isEmailConfigured,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendBookingETicketEmail,
  sendContactInquiryEmail,
};
