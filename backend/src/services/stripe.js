const STRIPE_API_BASE = "https://api.stripe.com/v1";

function isStripeConfigured() {
  return Boolean((process.env.STRIPE_SECRET_KEY || "").trim());
}

async function stripeRequest(endpoint, { method = "GET", params = null } = {}) {
  const secretKey = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!secretKey) {
    throw new Error("Stripe payment gateway is not configured on the server");
  }

  const headers = {
    Authorization: `Bearer ${secretKey}`,
  };

  let body;
  if (params) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(params).toString();
  }

  const res = await fetch(`${STRIPE_API_BASE}${endpoint}`, {
    method,
    headers,
    body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Stripe request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status >= 400 && res.status < 500 ? 402 : 502;
    throw err;
  }

  return data;
}

async function createCheckoutSession({
  amountLkr,
  movieTitle,
  cinemaAndHall,
  date,
  time,
  seats,
  customerEmail,
  successUrl,
  cancelUrl,
  metadata = {},
}) {
  const unitAmount = Math.round(Number(amountLkr) * 100);
  if (!Number.isFinite(unitAmount) || unitAmount < 15000) {
    throw new Error("Minimum Stripe payment amount is LKR 150.00");
  }

  const params = {
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "lkr",
    "line_items[0][price_data][unit_amount]": String(unitAmount),
    "line_items[0][price_data][product_data][name]": `${movieTitle} — CineBook Tickets`,
    "line_items[0][price_data][product_data][description]": `${cinemaAndHall} • ${date} at ${time} • Seats: ${seats.join(", ")}`,
    success_url: successUrl,
    cancel_url: cancelUrl,
  };

  if (customerEmail) {
    params.customer_email = customerEmail;
  }

  Object.entries(metadata).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      params[`metadata[${key}]`] = String(value);
    }
  });

  return stripeRequest("/checkout/sessions", { method: "POST", params });
}

async function retrieveCheckoutSession(sessionId) {
  return stripeRequest(`/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    method: "GET",
  });
}

async function createRefund(paymentIntentId) {
  if (!paymentIntentId || !isStripeConfigured()) return null;
  return stripeRequest("/refunds", {
    method: "POST",
    params: { payment_intent: paymentIntentId },
  });
}

module.exports = {
  isStripeConfigured,
  createCheckoutSession,
  retrieveCheckoutSession,
  createRefund,
};
