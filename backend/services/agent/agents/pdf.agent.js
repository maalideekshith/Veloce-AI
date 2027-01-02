import { getModel } from "../config/llmModels.js"
import { generatePdf } from "../utils/generatePdf.js"
import { getFromS3 } from "../utils/getFromS3.js"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { ensureCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"
import { assertS3Configured } from "../config/s3.js"
import { parseJsonResponse } from "../utils/parseJsonResponse.js"
import { formatAgentError } from "../utils/agentError.js"

export const pdfAgent = async (state) => {
  try {
    await ensureCredits(state.userId, "pdf")
    await checkAgentLimit(state.userId, "pdf")
    assertS3Configured()

    const llm = await getModel("pdf")
    const prompt = `
You are an expert document writer.

Return ONLY valid JSON.

Do NOT return markdown.

Do NOT return explanations.

Structure:
{
"title":"",
"subtitle":"",
"sections":[
{
"heading":"",
"points":[]
}
]
}

Generate 4-8 sections.

Each section should have 3-6 concise bullet points.

Topic:
${state.prompt}
`

    const res = await llm.invoke(prompt)
    const data = parseJsonResponse(res.content, "PDF")
    if (!Array.isArray(data.sections) || data.sections.length === 0) {
      const err = new Error("AI model did not return any PDF sections.")
      err.status = 502
      err.data = {
        success: false,
        code: "INVALID_MODEL_OUTPUT",
        message: err.message,
      }
      throw err
    }

    const pdfBuffer = await generatePdf(data)
    const filename = `pdf-${Date.now()}.pdf`
    await uploadToS3(filename, pdfBuffer, "application/pdf")
    const downloadUrl = await getFromS3(filename, 24 * 60)

    return {
      ...state,
      usedAgent: "pdf",
      failed: false,
      aiResponse: `# PDF Generated

**${data.title}**

📥 [Download PDF](${downloadUrl})

_Link expires in 10 minutes._`,
    }
  } catch (error) {
    console.log(error)
    const formatted = formatAgentError(error, "Failed to generate PDF.")
    return {
      ...state,
      failed: true,
      ...formatted,
    }
  }
}
