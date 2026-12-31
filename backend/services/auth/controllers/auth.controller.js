import { getAuth } from "firebase-admin/auth"
import crypto from "crypto"
import { app } from "../config/firebase.js"
import User from "../models/user.model.js"
import Guest from "../models/guest.model.js"
import redis from "../../../shared/redis/redis.js"

const GUEST_COOKIE_NAME = "veloce_guest"
const GUEST_COOKIE_MAX_AGE = 365 * 24 * 60 * 60 * 1000 // 1 year
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

export const AGENT_CREDIT_COST = {
  chat: 1,
  search: 5,
  coding: 10,
  pdf: 10,
  pdfRag: 10,
  ppt: 10,
  vision: 10,
  imageAnalyzer: 10,
}

const getGuestInitialCredits = () => {
  const parsed = Number.parseInt(process.env.GUEST_INITIAL_CREDITS || "25", 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 25
}

const getGuestLowThreshold = (totalCredits) => {
  const parsed = Number.parseInt(process.env.GUEST_LOW_CREDIT_THRESHOLD || "", 10)
  if (Number.isFinite(parsed) && parsed >= 0) return parsed
  return Math.max(1, Math.min(10, Math.floor(totalCredits * 0.4)))
}

const getRequiredCredits = (agent) => {
  if (!agent) return 1
  const normalized = String(agent).trim()
  if (AGENT_CREDIT_COST[normalized] !== undefined) {
    return AGENT_CREDIT_COST[normalized]
  }
  const lower = normalized.toLowerCase()
  return AGENT_CREDIT_COST[lower] !== undefined ? AGENT_CREDIT_COST[lower] : 1
}

const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex")

const parseCookieHeader = (cookieHeader = "") => {
  const cookies = {}
  if (!cookieHeader) return cookies
  cookieHeader.split(";").forEach((part) => {
    const idx = part.indexOf("=")
    if (idx === -1) return
    const key = part.slice(0, idx).trim()
    const value = decodeURIComponent(part.slice(idx + 1).trim())
    cookies[key] = value
  })
  return cookies
}

const formatUserSession = (user) => ({
  userId: user._id.toString(),
  _id: user._id.toString(),
  isGuest: false,
  name: user.name,
  email: user.email,
  avatar: user.avatar,
  plan: user.plan || "free",
  credits: user.credits,
  totalCredits: user.totalCredits || 100,
  planExpiresAt: user.planExpiresAt || null,
})

const formatGuestSession = (guest) => ({
  userId: guest.guestId,
  _id: guest.guestId,
  isGuest: true,
  name: "Guest",
  email: null,
  avatar: null,
  plan: "guest",
  credits: guest.credits,
  totalCredits: guest.totalCredits,
  lowCreditThreshold: getGuestLowThreshold(guest.totalCredits),
  planExpiresAt: null,
})

const syncUserRedisSession = async (user) => {
  try {
    const sessionId = await redis.get(`user-session-${user._id}`)
    if (!sessionId) return
    await redis.set(
      `session-${sessionId}`,
      JSON.stringify(formatUserSession(user)),
      "EX",
      SESSION_TTL_SECONDS
    )
  } catch (error) {
    console.log("redis session sync error", error)
  }
}

const isGuestUserId = (userId = "") => String(userId).startsWith("guest_")

const findGuestByRawToken = async (rawToken) => {
  if (!rawToken || typeof rawToken !== "string" || rawToken.length < 32) {
    return null
  }
  const tokenHash = hashToken(rawToken)
  const guest = await Guest.findOne({ tokenHash })
  if (!guest) return null
  if (guest.migratedToUserId) return null
  return guest
}

const createGuestRecord = async () => {
  const initialCredits = getGuestInitialCredits()
  const rawToken = crypto.randomBytes(32).toString("hex")
  const tokenHash = hashToken(rawToken)
  const guestId = `guest_${crypto.randomUUID()}`

  const guest = await Guest.create({
    guestId,
    tokenHash,
    credits: initialCredits,
    totalCredits: initialCredits,
    lastActiveAt: new Date(),
  })

  return { guest, rawToken }
}

export const getOrInitGuest = async (req, res) => {
  try {
    const providedToken = req.body?.token || req.headers["x-guest-token"]
    const existing = await findGuestByRawToken(providedToken)

    if (existing) {
      existing.lastActiveAt = new Date()
      await existing.save()
      return res.status(200).json({
        guest: formatGuestSession(existing),
        created: false,
      })
    }

    // Lightweight per-IP rate limit on creating brand-new guest accounts
    const clientIp = req.body?.clientIp || req.ip || "unknown"
    const ipHash = hashToken(`veloce-ip:${clientIp}`).slice(0, 24)
    const rateKey = `guest-init:${ipHash}`
    try {
      const count = await redis.incr(rateKey)
      if (count === 1) {
        await redis.expire(rateKey, 3600)
      }
      const maxNewGuestsPerHour =
        Number.parseInt(process.env.GUEST_INIT_RATE_LIMIT || "25", 10) || 25
      if (count > maxNewGuestsPerHour) {
        return res.status(429).json({
          message: "Too many guest sessions created from this network. Please sign in with Google.",
        })
      }
    } catch {
      // Proceed if Redis rate limit key cannot be checked
    }

    const { guest, rawToken } = await createGuestRecord()
    return res.status(200).json({
      guest: formatGuestSession(guest),
      cookieToken: rawToken,
      cookieMaxAge: GUEST_COOKIE_MAX_AGE,
      created: true,
    })
  } catch (error) {
    return res.status(500).json({ message: `guest init error ${error}` })
  }
}

export const login = async (req, res) => {
  try {
    const { token } = req.body
    if (!token) {
      return res.status(400).json({ message: "Missing Google ID token" })
    }

    const decoded = await getAuth(app).verifyIdToken(token)
    let user = await User.findOne({
      firebaseUid: decoded.uid,
    })

    if (!user) {
      user = await User.create({
        firebaseUid: decoded.uid,
        name: decoded.name,
        email: decoded.email,
        avatar: decoded.picture,
      })
    }

    // Mark any active guest cookie as migrated so it cannot be reused or reset
    let migratedFromGuestId = null
    const cookies = parseCookieHeader(req.headers.cookie)
    const rawGuestToken = cookies[GUEST_COOKIE_NAME]
    if (rawGuestToken) {
      const guest = await findGuestByRawToken(rawGuestToken)
      if (guest) {
        guest.migratedToUserId = user._id.toString()
        guest.lastActiveAt = new Date()
        await guest.save()
        migratedFromGuestId = guest.guestId
      }
    }

    const sessionId = crypto.randomUUID()
    const sessionPayload = formatUserSession(user)

    await redis.set(`user-session-${user._id}`, sessionId, "EX", SESSION_TTL_SECONDS)
    await redis.set(
      `session-${sessionId}`,
      JSON.stringify(sessionPayload),
      "EX",
      SESSION_TTL_SECONDS
    )

    res.cookie("session", sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_TTL_SECONDS * 1000,
    })

    res.clearCookie(GUEST_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    })

    return res.status(200).json({
      ...sessionPayload,
      migratedFromGuestId,
    })
  } catch (error) {
    return res.status(500).json({ message: `login error ${error}` })
  }
}

export const logOut = async (req, res) => {
  try {
    const cookies = parseCookieHeader(req.headers.cookie)
    const sessionId = req.cookies?.session || cookies.session
    if (sessionId) {
      await redis.del(`session-${sessionId}`)
    }

    res.clearCookie("session", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    })
    return res.status(200).json({ message: "logout successfully" })
  } catch (error) {
    return res.status(500).json({ message: `logout error ${error}` })
  }
}

export const updateUserPayment = async (req, res) => {
  try {
    const { plan, credits, userId } = req.body
    const user = await User.findById(userId)
    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }
    user.plan = plan
    user.credits += credits
    user.totalCredits += credits
    user.planExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    await user.save()

    await syncUserRedisSession(user)

    return res.status(200).json({
      success: true,
      user: formatUserSession(user),
    })
  } catch (error) {
    return res.status(500).json({ message: `update user payment error ${error}` })
  }
}

export const checkCredits = async (req, res) => {
  try {
    const { userId, agent } = req.body
    if (!userId) {
      return res.status(401).json({ allowed: false, message: "Missing user identifier" })
    }

    const requiredCredits = getRequiredCredits(agent)

    if (isGuestUserId(userId)) {
      const guest = await Guest.findOne({ guestId: userId })
      if (!guest || guest.migratedToUserId) {
        return res.status(401).json({
          allowed: false,
          code: "INVALID_GUEST",
          isGuest: true,
          message: "Guest session is invalid. Please refresh the page.",
        })
      }

      const allowed = guest.credits >= requiredCredits
      return res.status(allowed ? 200 : 402).json({
        allowed,
        code: allowed ? "OK" : "INSUFFICIENT_CREDITS",
        isGuest: true,
        plan: "guest",
        credits: guest.credits,
        totalCredits: guest.totalCredits,
        requiredCredits,
        lowCreditThreshold: getGuestLowThreshold(guest.totalCredits),
        message: allowed
          ? "Credits available"
          : guest.credits === 0
          ? "Your free guest credits have been exhausted. Sign in with Google to continue using Veloce AI."
          : `This action requires ${requiredCredits} credits, but you only have ${guest.credits} left. Sign in with Google to continue.`,
      })
    }

    const user = await User.findById(userId)
    if (!user) {
      return res.status(404).json({ allowed: false, message: "User not found" })
    }

    const allowed = user.credits >= requiredCredits
    return res.status(allowed ? 200 : 402).json({
      allowed,
      code: allowed ? "OK" : "INSUFFICIENT_CREDITS",
      isGuest: false,
      plan: user.plan || "free",
      credits: user.credits,
      totalCredits: user.totalCredits || 100,
      requiredCredits,
      message: allowed
        ? "Credits available"
        : user.credits === 0
        ? "You have run out of credits. Upgrade your plan to continue using Veloce AI."
        : `This action requires ${requiredCredits} credits, but you only have ${user.credits} left.`,
    })
  } catch (error) {
    return res.status(500).json({ message: `check credits error ${error}` })
  }
}

export const deductCredits = async (req, res) => {
  try {
    const { userId, agent } = req.body
    if (!userId) {
      return res.status(401).json({ success: false, message: "Missing user identifier" })
    }

    const requiredCredits = getRequiredCredits(agent)

    if (isGuestUserId(userId)) {
      const updatedGuest = await Guest.findOneAndUpdate(
        {
          guestId: userId,
          migratedToUserId: null,
          credits: { $gte: requiredCredits },
        },
        {
          $inc: { credits: -requiredCredits },
          $set: { lastActiveAt: new Date() },
        },
        { new: true }
      )

      if (!updatedGuest) {
        const currentGuest = await Guest.findOne({ guestId: userId })
        if (!currentGuest) {
          return res.status(401).json({
            success: false,
            code: "INVALID_GUEST",
            isGuest: true,
            message: "Guest session not found.",
          })
        }
        return res.status(402).json({
          success: false,
          code: "INSUFFICIENT_CREDITS",
          isGuest: true,
          credits: currentGuest.credits,
          totalCredits: currentGuest.totalCredits,
          requiredCredits,
          lowCreditThreshold: getGuestLowThreshold(currentGuest.totalCredits),
          message:
            currentGuest.credits === 0
              ? "Your free guest credits have been exhausted. Sign in with Google to continue using Veloce AI."
              : `Not enough credits. Requires ${requiredCredits}, available ${currentGuest.credits}.`,
        })
      }

      return res.status(200).json({
        success: true,
        isGuest: true,
        plan: "guest",
        credits: updatedGuest.credits,
        totalCredits: updatedGuest.totalCredits,
        deducted: requiredCredits,
        lowCreditThreshold: getGuestLowThreshold(updatedGuest.totalCredits),
      })
    }

    // Atomic deduction for authenticated users (prevents race conditions below 0)
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        credits: { $gte: requiredCredits },
      },
      {
        $inc: { credits: -requiredCredits },
      },
      { new: true }
    )

    if (!updatedUser) {
      const currentUser = await User.findById(userId)
      if (!currentUser) {
        return res.status(404).json({ success: false, message: "User not found" })
      }
      return res.status(402).json({
        success: false,
        code: "INSUFFICIENT_CREDITS",
        isGuest: false,
        credits: currentUser.credits,
        totalCredits: currentUser.totalCredits || 100,
        requiredCredits,
        message: "Not enough credits.",
      })
    }

    await syncUserRedisSession(updatedUser)

    return res.status(200).json({
      success: true,
      isGuest: false,
      plan: updatedUser.plan || "free",
      credits: updatedUser.credits,
      totalCredits: updatedUser.totalCredits || 100,
      deducted: requiredCredits,
    })
  } catch (error) {
    return res.status(500).json({ message: `deduct credits error ${error}` })
  }
}
