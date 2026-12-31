import axios from "axios"
import { graph } from "../graph/graph.js"
import { addMessage } from "../config/memory.js"
import { checkCredits, deductCredits } from "../utils/deductCredits.js"
import fs from "fs/promises"

const cleanupTempFile = async (file) => {
  if (!file?.path) return
  try {
    await fs.unlink(file.path)
  } catch {
    // Already removed by agent
  }
}

export const agent = async (req, res, next) => {
  const file = req.file
  try {
    const { prompt, conversationId, agent: requestedAgent } = req.body
    const userId = req.headers["x-user-id"]

    if (!userId) {
      await cleanupTempFile(file)
      return res.status(401).json({ message: "Unauthorized" })
    }

    if (!prompt || !String(prompt).trim()) {
      await cleanupTempFile(file)
      return res.status(400).json({ message: "Prompt is required" })
    }

    // Determine minimum credit check before calling any LLM/tool
    let precheckAgent = (requestedAgent || "chat").toLowerCase()
    if (precheckAgent === "auto") {
      if (file?.mimetype === "application/pdf") {
        precheckAgent = "pdfRag"
      } else if (file?.mimetype?.startsWith("image/")) {
        precheckAgent = "imageAnalyzer"
      } else {
        precheckAgent = "chat"
      }
    }

    const creditCheck = await checkCredits(userId, precheckAgent)
    if (!creditCheck?.allowed) {
      await cleanupTempFile(file)
      return res.status(creditCheck?.code === "INVALID_GUEST" ? 401 : 402).json({
        code: creditCheck?.code || "INSUFFICIENT_CREDITS",
        isGuest: Boolean(creditCheck?.isGuest),
        credits: creditCheck?.credits ?? 0,
        totalCredits: creditCheck?.totalCredits,
        requiredCredits: creditCheck?.requiredCredits,
        lowCreditThreshold: creditCheck?.lowCreditThreshold,
        message: creditCheck?.message || "Not enough credits.",
      })
    }

    const result = await graph.invoke({
      prompt,
      conversationId,
      agent: requestedAgent,
      userId,
      file,
    })

    // Do NOT deduct credits or save broken assistant output on any failure
    if (result?.failed || !result?.aiResponse) {
      const status = result?.errorStatus || 500
      return res.status(status).json(
        result?.errorData || {
          message: result?.aiResponse || "Failed to generate response. No credits were deducted.",
          credits: creditCheck.credits,
          totalCredits: creditCheck.totalCredits,
          isGuest: Boolean(creditCheck.isGuest),
        }
      )
    }

    // Single authoritative atomic deduction ONLY after the AI operation succeeded
    const billableAgent = result?.usedAgent || result?.agent || precheckAgent
    const deduction = await deductCredits(userId, billableAgent)

    // Persist user & assistant messages only after success
    await axios.post(`${process.env.CHAT_SERVICE}/save-message`, {
      conversationId,
      role: "user",
      content: prompt,
    })
    await addMessage(conversationId, "user", prompt)
    await addMessage(conversationId, "assistant", result.aiResponse)
    await axios.post(`${process.env.CHAT_SERVICE}/save-message`, {
      conversationId,
      role: "assistant",
      content: result.aiResponse,
      images: result.images,
      artifacts: result.artifacts,
    })

    return res.status(200).json({
      answer: result.aiResponse,
      images: result.images,
      artifacts: result.artifacts,
      agentUsed: billableAgent,
      credits: deduction?.success ? deduction.credits : creditCheck.credits,
      totalCredits: deduction?.totalCredits ?? creditCheck.totalCredits,
      creditsDeducted: deduction?.success ? deduction.deducted : 0,
      lowCreditThreshold: deduction?.lowCreditThreshold ?? creditCheck.lowCreditThreshold,
      isGuest: Boolean(deduction?.isGuest ?? creditCheck.isGuest),
    })
  } catch (error) {
    await cleanupTempFile(file)
    next(error)
  }
}
