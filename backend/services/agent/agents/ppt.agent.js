import { getModel } from "../config/llmModels.js"
import { generatePpt } from "../utils/generatePpt.js"
import { getFromS3 } from "../utils/getFromS3.js"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { ensureCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"
import { assertS3Configured } from "../config/s3.js"
import { parseJsonResponse } from "../utils/parseJsonResponse.js"
import { formatAgentError } from "../utils/agentError.js"

export const pptAgent = async (state) => {
  try {
    await ensureCredits(state.userId, "ppt")
    await checkAgentLimit(state.userId, "ppt")
    assertS3Configured()

    const llm = await getModel("ppt")
    const prompt = `You are a professional presentation designer.

Return ONLY valid JSON.

Format:
{
"title":"",
"subtitle":"",
"slides":[
{
"title":"",
"points":[
"",
"",
"",
""
]
}
]
}

Rules:
- Generate exactly 6 content slides.
- Each slide should have 4-6 concise bullet points.
- No markdown.
- No explanation.
- No code block.
- Return ONLY JSON.

Topic:
${state.prompt}`

    const res = await llm.invoke(prompt)
    const data = parseJsonResponse(res.content, "presentation")
    if (!Array.isArray(data.slides) || data.slides.length === 0) {
      const err = new Error("AI model did not return any presentation slides.")
      err.status = 502
      err.data = {
        success: false,
        code: "INVALID_MODEL_OUTPUT",
        message: err.message,
      }
      throw err
    }
    const ppt = await generatePpt(data)
    const buffer = await ppt.write({ outputType: "nodebuffer" })

    const filename = `ppt-${Date.now()}.pptx`
    await uploadToS3(
      filename,
      buffer,
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    )
    const downloadUrl = await getFromS3(filename, 24 * 60 * 60)

    return {
      ...state,
      usedAgent: "ppt",
      failed: false,
      aiResponse: `# ✅ Presentation Generated

**${data.title}**

📥 [Download PPT](${downloadUrl})

_Link expires in 10 minutes._`,
    }
  } catch (error) {
    console.log(error)
    const formatted = formatAgentError(error, "Failed to generate presentation.")
    return {
      ...state,
      failed: true,
      ...formatted,
    }
  }
}
