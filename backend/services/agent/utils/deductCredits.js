import axios from "axios"

export const checkCredits = async (userId, agent) => {
  try {
    const { data } = await axios.post(`${process.env.AUTH_SERVICE}/check-credits`, {
      userId,
      agent,
    })
    return data
  } catch (error) {
    if (error.response?.data) {
      return error.response.data
    }
    throw error
  }
}

export const deductCredits = async (userId, agent) => {
  try {
    const { data } = await axios.post(`${process.env.AUTH_SERVICE}/deduct-credits`, {
      userId,
      agent,
    })
    return data
  } catch (error) {
    if (error.response?.data) {
      return error.response.data
    }
    console.log("deductCredits error", error)
    return null
  }
}

// Guard helper for agents before making expensive LLM/tool calls
export const ensureCredits = async (userId, agent) => {
  const result = await checkCredits(userId, agent)
  if (!result?.allowed) {
    const err = new Error(result?.message || "Not enough credits.")
    err.status = result?.code === "INVALID_GUEST" ? 401 : 402
    err.data = {
      success: false,
      code: result?.code || "INSUFFICIENT_CREDITS",
      isGuest: Boolean(result?.isGuest),
      credits: result?.credits ?? 0,
      totalCredits: result?.totalCredits,
      requiredCredits: result?.requiredCredits,
      lowCreditThreshold: result?.lowCreditThreshold,
      message: result?.message || "Not enough credits.",
    }
    throw err
  }
  return result
}
