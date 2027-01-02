import redis from "../../shared/redis/redis.js"
import { getCookieOptions } from "../../shared/cookies/cookieOptions.js"

const GUEST_COOKIE_NAME = "veloce_guest"
const GUEST_COOKIE_MAX_AGE = 365 * 24 * 60 * 60 * 1000

const fetchGuestSession = async (rawToken, clientIp) => {
  const response = await fetch(`${process.env.AUTH_SERVICE}/guest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: rawToken || undefined, clientIp }),
  })

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}))
    const err = new Error(errBody.message || "Unable to initialize guest session")
    err.status = response.status
    err.data = errBody
    throw err
  }

  return response.json()
}

// Strict middleware: authenticated users only (used for billing & payments)
const protect = async (req, res, next) => {
  try {
    const sessionId = req.cookies?.session
    if (!sessionId) {
      return res.status(401).json({ message: "Authentication required" })
    }
    const session = await redis.get(`session-${sessionId}`)
    if (!session) {
      return res.status(401).json({ message: "Session expired" })
    }
    req.user = { ...JSON.parse(session), isGuest: false }
    next()
  } catch (error) {
    return res.status(500).json({ message: `protect error ${error}` })
  }
}

// Flexible middleware: authenticated user if session valid, otherwise persistent guest
export const attachIdentity = async (req, res, next) => {
  try {
    const sessionId = req.cookies?.session
    if (sessionId) {
      const session = await redis.get(`session-${sessionId}`)
      if (session) {
        req.user = { ...JSON.parse(session), isGuest: false }
        return next()
      }
    }

    const rawGuestToken = req.cookies?.[GUEST_COOKIE_NAME]
    const clientIp = req.ip || req.headers["x-forwarded-for"] || "unknown"
    const result = await fetchGuestSession(rawGuestToken, String(clientIp))

    if (result.cookieToken) {
      res.cookie(
        GUEST_COOKIE_NAME,
        result.cookieToken,
        getCookieOptions(req, {
          maxAge: result.cookieMaxAge || GUEST_COOKIE_MAX_AGE,
        })
      )
    }

    req.user = result.guest
    return next()
  } catch (error) {
    const status = error.status || 503
    return res.status(status).json({
      message: error.data?.message || "Unable to verify session",
      code: status === 429 ? "GUEST_RATE_LIMIT" : "SESSION_ERROR",
    })
  }
}

export default protect
