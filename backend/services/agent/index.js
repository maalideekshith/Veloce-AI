import express from "express"
import dotenv from "dotenv"
import connectDb from "./config/db.js"
import router from "./routes/agent.route.js"
dotenv.config()

const port = Number(process.env.PORT) || 10000

const app = express()

app.use(express.json())
app.use("/", router)

app.use((err, req, res, next) => {
  console.log(err)

  if (err.status) {
    return res.status(err.status).json(err.data || { message: err.message })
  }

  return res.status(500).json({ message: `agent error ${err?.message || err}` })
})

app.get("/", (req, res) => {
  res.json({ message: "hello from Veloce AI agent" })
})

app.listen(port, () => {
  console.log(`agent started at ${port}`)
  connectDb()
})
