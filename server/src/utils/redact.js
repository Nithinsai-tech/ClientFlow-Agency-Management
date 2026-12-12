export function redact(value) {
  return String(value)
    .replace(/mongodb(\+srv)?:\/\/[^@\s/]+@/gi, "mongodb$1://***@")
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [redacted]")
    .replace(/cf_live_[A-Za-z0-9\-_]+/g, "cf_live_[redacted]")
    .replace(/eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/g, "[jwt redacted]");
}
