import { checkAgentLimit } from "../config/agentLimit.js"
import { searchTool } from "../config/tavily.js"
import { ensureCredits } from "../utils/deductCredits.js"

export const searchAgent = async (state) => {
  try {
    await ensureCredits(state.userId, "search")
    await checkAgentLimit(state.userId, "search")

    const results = await searchTool.invoke({
      query: state.prompt,
    })

    return {
      ...state,
      usedAgent: "search",
      searchResults: results,
      images: results.images,
      failed: false,
    }
  } catch (error) {
    console.log(error)
    return {
      ...state,
      failed: true,
      errorStatus: error?.status || 500,
      errorData: error?.data || null,
      searchResults: [],
      images: [],
      aiResponse: error?.data?.message || "Failed to search the web.",
    }
  }
}
