import { getModel } from "../config/llmModels.js"
import axios from "axios"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { getFromS3 } from "../utils/getFromS3.js"
import { ensureCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"
import { assertS3Configured } from "../config/s3.js"
import { formatAgentError } from "../utils/agentError.js"

const IMAGE_TIMEOUT_MS = 30000

export const visionAgent = async (state) => {
  try {
    await ensureCredits(state.userId, "vision")
    await checkAgentLimit(state.userId, "image")
    assertS3Configured()

    const llm = await getModel("image")
    const res = await llm.invoke(`
You are an elite AI image prompt engineer.

Convert the user request into a highly detailed image generation prompt.

Requirements:
- Cinematic lighting
- Professional composition
- Ultra realistic
- High detail
- Beautiful color palette
- Sharp focus
- 8K quality
- Photorealistic
- Depth of field
- Professional photography
- Stunning visuals

Return only the image prompt.

User Request:
${state.prompt}
`)

    const prompt = res.content.trim()
    const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}`
    const imageRes = await axios.get(imageUrl, {
      responseType: "arraybuffer",
      timeout: IMAGE_TIMEOUT_MS,
    })
    const contentType = String(imageRes.headers?.["content-type"] || "").toLowerCase()
    const buffer = Buffer.from(imageRes.data || [])
    if (!contentType.startsWith("image/") || buffer.length === 0) {
      const err = new Error("Image provider did not return a valid image.")
      err.status = 502
      err.data = {
        success: false,
        code: "IMAGE_PROVIDER_ERROR",
        message: err.message,
      }
      throw err
    }
    const filename = `image-${Date.now()}.png`

    await uploadToS3(filename, buffer, contentType.split(";")[0] || "image/png")
    const downloadUrl = await getFromS3(filename, 24 * 60)

    return {
      ...state,
      usedAgent: "vision",
      failed: false,
      aiResponse: `
![Generated Image](${downloadUrl})

📥 [Download Image](${downloadUrl})

⏳ Link expires in 10 minutes.`,
    }
  } catch (error) {
    console.log(error)
    const formatted = formatAgentError(error, "Failed to generate image.", "Image provider")
    return {
      ...state,
      failed: true,
      ...formatted,
    }
  }
}
