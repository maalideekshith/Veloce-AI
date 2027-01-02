import "dotenv/config"
import express from "express"
import proxy from "express-http-proxy"
import cors from "cors"
import cookieParser from "cookie-parser"
import { getCurrentUser } from "./controllers/user.controller.js"
import protect, { attachIdentity } from "./middleware/auth.middleware.js"
import { proxyWithHeader } from "./utils/proxyWithHeader.js"
import morgan from "morgan"

const port = Number(process.env.PORT) || 10000
const app = express()
app.set("trust proxy", 1)

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  })
)
app.use(morgan("dev"))
app.use(cookieParser())

// Public auth endpoints (Google login, logout, guest init/validation)
app.use(
  "/api/auth",
  proxy(process.env.AUTH_SERVICE, {
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["x-forwarded-proto"] = srcReq.protocol
      return proxyReqOpts
    },
    userResDecorator: async (proxyRes, proxyResData, userReq) => {
      if (userReq.path === "/login" && proxyRes.statusCode === 200) {
        try {
          const payload = JSON.parse(proxyResData.toString("utf8"))
          if (payload?.migratedFromGuestId && payload?.userId && process.env.CHAT_SERVICE) {
            await fetch(`${process.env.CHAT_SERVICE}/claim-guest-conversations`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                guestId: payload.migratedFromGuestId,
                userId: payload.userId,
              }),
            })
          }
        } catch (err) {
          console.log("guest conversation migration error", err)
        }
      }
      return proxyResData
    },
  })
)

// Guest-capable AI & conversation routes (backend validates identity & credits)
app.use("/api/chat", attachIdentity, proxyWithHeader(process.env.CHAT_SERVICE))
app.use("/api/agent", attachIdentity, proxyWithHeader(process.env.AGENT_SERVICE))
app.get("/api/me", attachIdentity, getCurrentUser)

// Billing requires an authenticated Google account
app.use("/api/billing", protect, proxyWithHeader(process.env.BILLING_SERVICE))

app.get("/", (req, res) => {
  res.json({ message: "hello from Veloce AI gateway" })
})

app.listen(port, () => {
  console.log(`gateway started at ${port}`)
})
