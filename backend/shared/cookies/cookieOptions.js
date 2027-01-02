const isHttpsRequest = (req) => {
  if (!req) return false
  if (req.secure) return true
  const forwardedProto = String(req.headers?.["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase()
  return forwardedProto === "https"
}

const normalizeSameSite = (value) => {
  const normalized = typeof value === "string" ? value.trim().toLowerCase() : ""
  if (normalized === "lax" || normalized === "strict" || normalized === "none") {
    return normalized
  }
  return null
}

const isProductionCookie = (req) => {
  const configuredSecure = process.env.COOKIE_SECURE?.trim().toLowerCase()
  if (configuredSecure === "true") return true
  if (configuredSecure === "false") return false
  if (process.env.NODE_ENV === "production") return true
  return isHttpsRequest(req)
}

export const getCookieOptions = (req, overrides = {}) => {
  const baseSecure = isProductionCookie(req)
  const defaultSameSite =
    normalizeSameSite(process.env.COOKIE_SAME_SITE) || (baseSecure ? "none" : "lax")

  const merged = {
    httpOnly: true,
    secure: baseSecure,
    sameSite: defaultSameSite,
    path: "/",
    ...overrides,
  }

  const sameSite = normalizeSameSite(merged.sameSite) || defaultSameSite
  const secure = sameSite === "none" ? true : Boolean(merged.secure)

  return {
    ...merged,
    sameSite,
    secure,
  }
}
