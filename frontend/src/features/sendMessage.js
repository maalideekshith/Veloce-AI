import api from "../../utils/axios"

async function sendMessage(payload) {
  try {
    const { data } = await api.post("/api/agent/chat", payload)
    return data
  } catch (error) {
    const err = new Error(
      error.response?.data?.message || "Failed to send message. Please try again."
    )
    err.status = error.response?.status || 500
    err.data = error.response?.data || null
    throw err
  }
}

export default sendMessage
