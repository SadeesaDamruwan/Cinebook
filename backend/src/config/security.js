const crypto = require("crypto");

const WEAK_SECRETS = new Set([
  "cinebook-super-secret-jwt-key-2026",
  "cinebook-prod-secret-change-me",
  "cinebook-dev-secret-change-in-production-2026",
  "secret",
  "changeme",
]);

let ephemeralSecret = null;

function getJwtSecret() {
  const configured = String(process.env.JWT_SECRET || "").trim();

  if (process.env.NODE_ENV === "production") {
    if (!configured || configured.length < 32 || WEAK_SECRETS.has(configured)) {
      throw new Error(
        "FATAL: A strong JWT_SECRET (at least 32 characters, non-default) must be set in production."
      );
    }
    return configured;
  }

  if (configured) {
    return configured;
  }

  if (!ephemeralSecret) {
    ephemeralSecret = crypto.randomBytes(32).toString("hex");
    if (process.env.NODE_ENV !== "test") {
      console.warn(
        "JWT_SECRET is not set; generated an ephemeral secret for this process."
      );
    }
  }
  return ephemeralSecret;
}

module.exports = { getJwtSecret };
