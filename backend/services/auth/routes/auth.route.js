import express from "express"
import {
  checkCredits,
  deductCredits,
  getOrInitGuest,
  login,
  logOut,
  updateUserPayment,
} from "../controllers/auth.controller.js"

const router = express.Router()

router.post("/login", login)
router.get("/logout", logOut)
router.post("/guest", getOrInitGuest)
router.post("/update-plan", updateUserPayment)
router.post("/check-credits", checkCredits)
router.post("/deduct-credits", deductCredits)

export default router
