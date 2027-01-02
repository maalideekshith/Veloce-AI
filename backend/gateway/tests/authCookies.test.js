import { after, describe, it, mock } from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import express from "express"
import cookieParser from "cookie-parser"
import proxy from "express-http-proxy"

import { getCookieOptions } from "../../shared/cookies/cookieOptions.js"
import redis from "../../shared/redis/redis.js"
import { attachIdentity } from "../middleware/auth.middleware.js"

const withEnv = async (vars, fn) => {
  const prev = {}
  for (const key of Object.keys(vars)) {
    prev[key] = process.env[key]
    if (vars[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = vars[key]
    }
  }
  try {
    return await fn()
  } finally {
    for (const key of Object.keys(vars)) {
      if (prev[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = prev[key]
      }
    }
  }
}

const listen = (server) =>
  new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address()
      resolve(`http://127.0.0.1:${addr.port}`)
    })
  })

const close = (server) =>
  new Promise((resolve) => {
    server.close(() => resolve())
  })

redis.on("error", () => {})

after(() => {
  redis.disconnect()
})

describe("getCookieOptions", () => {
  it("uses SameSite=None and Secure in production", async () => {
    await withEnv(
      { NODE_ENV: "production", COOKIE_SECURE: undefined, COOKIE_SAME_SITE: undefined },
      async () => {
        const opts = getCookieOptions({ secure: false, headers: {} }, { maxAge: 60000 })
        assert.deepEqual(opts, {
          httpOnly: true,
          secure: true,
          sameSite: "none",
          path: "/",
          maxAge: 60000,
        })
      }
    )
  })

  it("uses SameSite=None and Secure when behind HTTPS proxy even if NODE_ENV is unset", async () => {
    await withEnv(
      { NODE_ENV: undefined, COOKIE_SECURE: undefined, COOKIE_SAME_SITE: undefined },
      async () => {
        const opts = getCookieOptions({
          secure: false,
          headers: { "x-forwarded-proto": "https, http" },
        })
        assert.deepEqual(opts, {
          httpOnly: true,
          secure: true,
          sameSite: "none",
          path: "/",
        })
      }
    )
  })

  it("uses SameSite=Lax without Secure for local HTTP development", async () => {
    await withEnv(
      { NODE_ENV: "development", COOKIE_SECURE: undefined, COOKIE_SAME_SITE: undefined },
      async () => {
        const opts = getCookieOptions({ secure: false, headers: {} })
        assert.deepEqual(opts, {
          httpOnly: true,
          secure: false,
          sameSite: "lax",
          path: "/",
        })
      }
    )
  })

  it("forces Secure=true when COOKIE_SAME_SITE=none", async () => {
    await withEnv(
      { NODE_ENV: "development", COOKIE_SECURE: "false", COOKIE_SAME_SITE: "none" },
      async () => {
        const opts = getCookieOptions({ secure: false, headers: {} })
        assert.equal(opts.sameSite, "none")
        assert.equal(opts.secure, true)
      }
    )
  })

  it("respects explicit COOKIE_SAME_SITE=lax override in production", async () => {
    await withEnv(
      { NODE_ENV: "production", COOKIE_SECURE: undefined, COOKIE_SAME_SITE: "lax" },
      async () => {
        const opts = getCookieOptions({ secure: true, headers: {} })
        assert.equal(opts.sameSite, "lax")
        assert.equal(opts.secure, true)
      }
    )
  })

  it("prevents overrides from producing SameSite=None without Secure", async () => {
    await withEnv(
      { NODE_ENV: "development", COOKIE_SECURE: undefined, COOKIE_SAME_SITE: undefined },
      async () => {
        const lower = getCookieOptions(
          { secure: false, headers: {} },
          { sameSite: "none", secure: false }
        )
        assert.equal(lower.sameSite, "none")
        assert.equal(lower.secure, true)

        const mixed = getCookieOptions(
          { secure: false, headers: {} },
          { sameSite: "None", secure: false }
        )
        assert.equal(mixed.sameSite, "none")
        assert.equal(mixed.secure, true)
      }
    )
  })

  it("prevents secure:false override when COOKIE_SAME_SITE=none", async () => {
    await withEnv(
      { NODE_ENV: "development", COOKIE_SECURE: " FALSE ", COOKIE_SAME_SITE: " NONE " },
      async () => {
        const opts = getCookieOptions({ secure: false, headers: {} }, { secure: false })
        assert.equal(opts.sameSite, "none")
        assert.equal(opts.secure, true)
      }
    )
  })

  it("ignores invalid COOKIE_SAME_SITE and invalid override sameSite values", async () => {
    await withEnv(
      { NODE_ENV: "production", COOKIE_SECURE: undefined, COOKIE_SAME_SITE: "invalid" },
      async () => {
        const opts = getCookieOptions({ secure: true, headers: {} }, { sameSite: "bogus" })
        assert.equal(opts.sameSite, "none")
        assert.equal(opts.secure, true)
      }
    )
  })

  it("normalizes COOKIE_SECURE whitespace and casing", async () => {
    await withEnv(
      { NODE_ENV: "development", COOKIE_SECURE: " TRUE ", COOKIE_SAME_SITE: undefined },
      async () => {
        const opts = getCookieOptions({ secure: false, headers: {} })
        assert.equal(opts.secure, true)
        assert.equal(opts.sameSite, "none")
      }
    )
  })
})

describe("attachIdentity middleware", () => {
  it("authenticates valid session cookie from Redis without calling guest init", async () => {
    const sessionUser = {
      userId: "user_123",
      _id: "user_123",
      isGuest: false,
      name: "Alice",
      credits: 100,
    }
    const getMock = mock.method(redis, "get", async (key) => {
      assert.equal(key, "session-sess_abc")
      return JSON.stringify(sessionUser)
    })

    const fetchMock = mock.method(globalThis, "fetch", async () => {
      throw new Error("Guest init must not be called for a valid session")
    })

    try {
      const req = { cookies: { session: "sess_abc" }, headers: {} }
      const res = {}
      let nextCalled = false
      await attachIdentity(req, res, () => {
        nextCalled = true
      })

      assert.equal(nextCalled, true)
      assert.deepEqual(req.user, sessionUser)
      assert.equal(getMock.mock.callCount(), 1)
      assert.equal(fetchMock.mock.callCount(), 0)
    } finally {
      getMock.mock.restore()
      fetchMock.mock.restore()
    }
  })

  it("sets cross-site guest cookie with SameSite=None and Secure in production HTTPS", async () => {
    const authServer = http.createServer((req, res) => {
      let body = ""
      req.on("data", (c) => {
        body += c
      })
      req.on("end", () => {
        const parsed = JSON.parse(body || "{}")
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(
          JSON.stringify({
            guest: { userId: "guest_1", isGuest: true, credits: 25, clientIpSeen: parsed.clientIp },
            cookieToken: "a".repeat(64),
            cookieMaxAge: 86400000,
            created: true,
          })
        )
      })
    })
    const authUrl = await listen(authServer)
    const getMock = mock.method(redis, "get", async () => null)

    try {
      await withEnv(
        { AUTH_SERVICE: authUrl, NODE_ENV: "production", COOKIE_SAME_SITE: undefined },
        async () => {
          const app = express()
          app.set("trust proxy", 1)
          app.use(cookieParser())
          app.get("/api/me", attachIdentity, (req, res) => res.json(req.user))
          const gwServer = http.createServer(app)
          const gwUrl = await listen(gwServer)

          try {
            const response = await fetch(`${gwUrl}/api/me`, {
              headers: {
                "x-forwarded-proto": "https",
                "x-forwarded-for": "198.51.100.99, 203.0.113.42",
              },
            })
            assert.equal(response.status, 200)
            const setCookies = response.headers.getSetCookie()
            assert.equal(setCookies.length, 1)
            assert.match(setCookies[0], /veloce_guest=/)
            assert.match(setCookies[0], /HttpOnly/i)
            assert.match(setCookies[0], /Secure/i)
            assert.match(setCookies[0], /SameSite=None/i)
            assert.match(setCookies[0], /Path=\//i)

            const data = await response.json()
            assert.equal(data.clientIpSeen, "203.0.113.42")
          } finally {
            await close(gwServer)
          }
        }
      )
    } finally {
      getMock.mock.restore()
      await close(authServer)
    }
  })

  it("preserves 429 GUEST_RATE_LIMIT error response", async () => {
    const authServer = http.createServer((req, res) => {
      res.writeHead(429, { "Content-Type": "application/json" })
      res.end(
        JSON.stringify({
          message:
            "Too many guest sessions created from this network. Please sign in with Google.",
        })
      )
    })
    const authUrl = await listen(authServer)

    try {
      await withEnv({ AUTH_SERVICE: authUrl }, async () => {
        const req = { cookies: {}, headers: {}, ip: "198.51.100.10" }
        let statusCode
        let jsonBody
        const res = {
          status(code) {
            statusCode = code
            return this
          },
          json(body) {
            jsonBody = body
            return this
          },
        }
        await attachIdentity(req, res, () => {
          assert.fail("next() must not be called on 429")
        })
        assert.equal(statusCode, 429)
        assert.equal(jsonBody.code, "GUEST_RATE_LIMIT")
      })
    } finally {
      await close(authServer)
    }
  })
})

describe("gateway auth proxy cookie forwarding", () => {
  it("forwards x-forwarded-proto and preserves multiple Set-Cookie headers", async () => {
    let seenProto
    const authServer = http.createServer((req, res) => {
      seenProto = req.headers["x-forwarded-proto"]
      const cookieOpts = getCookieOptions(req)
      const expressLikeApp = express()
      expressLikeApp.post("/login", (_req, expressRes) => {
        expressRes.cookie("session", "sess-xyz", { ...cookieOpts, maxAge: 604800000 })
        expressRes.clearCookie("veloce_guest", cookieOpts)
        expressRes.status(200).json({ userId: "user_123", isGuest: false })
      })
      expressLikeApp.get("/logout", (_req, expressRes) => {
        expressRes.clearCookie("session", cookieOpts)
        expressRes.status(200).json({ message: "logout successfully" })
      })
      expressLikeApp(req, res)
    })
    const authUrl = await listen(authServer)

    const gwApp = express()
    gwApp.set("trust proxy", 1)
    gwApp.use(cookieParser())
    gwApp.use(
      "/api/auth",
      proxy(authUrl, {
        proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
          proxyReqOpts.headers["x-forwarded-proto"] = srcReq.protocol
          return proxyReqOpts
        },
        userResDecorator: async (_proxyRes, proxyResData) => proxyResData,
      })
    )
    const gwServer = http.createServer(gwApp)
    const gwUrl = await listen(gwServer)

    try {
      await withEnv(
        { NODE_ENV: undefined, COOKIE_SECURE: undefined, COOKIE_SAME_SITE: undefined },
        async () => {
          const response = await fetch(`${gwUrl}/api/auth/login`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-forwarded-proto": "https",
            },
            body: JSON.stringify({ token: "dummy" }),
          })

          assert.equal(response.status, 200)
          assert.equal(seenProto, "https")

          const setCookies = response.headers.getSetCookie()
          assert.equal(setCookies.length, 2)

          const sessionCookie = setCookies.find((c) => c.startsWith("session="))
          const clearedGuestCookie = setCookies.find((c) => c.startsWith("veloce_guest="))

          assert.ok(sessionCookie, "session Set-Cookie header missing")
          assert.match(sessionCookie, /HttpOnly/i)
          assert.match(sessionCookie, /Secure/i)
          assert.match(sessionCookie, /SameSite=None/i)
          assert.match(sessionCookie, /Path=\//i)

          assert.ok(clearedGuestCookie, "cleared veloce_guest Set-Cookie header missing")
          assert.match(clearedGuestCookie, /HttpOnly/i)
          assert.match(clearedGuestCookie, /Secure/i)
          assert.match(clearedGuestCookie, /SameSite=None/i)
          assert.match(clearedGuestCookie, /Path=\//i)

          // Logout clears session with matching attributes
          const logoutRes = await fetch(`${gwUrl}/api/auth/logout`, {
            headers: { "x-forwarded-proto": "https" },
          })
          assert.equal(logoutRes.status, 200)
          assert.equal(seenProto, "https")
          const logoutCookies = logoutRes.headers.getSetCookie()
          assert.equal(logoutCookies.length, 1)
          assert.match(logoutCookies[0], /^session=;/i)
          assert.match(logoutCookies[0], /HttpOnly/i)
          assert.match(logoutCookies[0], /Secure/i)
          assert.match(logoutCookies[0], /SameSite=None/i)
          assert.match(logoutCookies[0], /Path=\//i)

          // Local HTTP forwards normalized http protocol and uses Lax without Secure
          const localLogoutRes = await fetch(`${gwUrl}/api/auth/logout`)
          assert.equal(localLogoutRes.status, 200)
          assert.equal(seenProto, "http")
          const localLogoutCookies = localLogoutRes.headers.getSetCookie()
          assert.equal(localLogoutCookies.length, 1)
          assert.match(localLogoutCookies[0], /HttpOnly/i)
          assert.match(localLogoutCookies[0], /SameSite=Lax/i)
          assert.doesNotMatch(localLogoutCookies[0], /;\s*Secure/i)
        }
      )
    } finally {
      await close(gwServer)
      await close(authServer)
    }
  })
})
