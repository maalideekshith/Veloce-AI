import { getModel } from "../config/llmModels.js"
import { generatePpt } from "../utils/generatePpt.js"
import { getFromS3 } from "../utils/getFromS3.js"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { ensureCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"

export const pptAgent = async (state) => {
  try {
    await ensureCredits(state.userId, "ppt")
    await checkAgentLimit(state.userId, "ppt")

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
    const data = JSON.parse(res.content)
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
    return {
      ...state,
      failed: true,
      errorStatus: error?.status || 500,
      errorData: error?.data || null,
      aiResponse: error?.data?.message || "Failed to generate presentation.",
    }
  }
}
