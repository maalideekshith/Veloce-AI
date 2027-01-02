export const parseJsonResponse = (rawContent, context = "response") => {
  const text = typeof rawContent === "string" ? rawContent.trim() : ""
  if (!text) {
    const err = new Error(`AI model returned an empty ${context}.`)
    err.status = 502
    err.data = {
      success: false,
      code: "INVALID_MODEL_OUTPUT",
      message: err.message,
    }
    throw err
  }

  const withoutFences = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim()

  const candidates = [withoutFences]
  const firstBrace = withoutFences.indexOf("{")
  const lastBrace = withoutFences.lastIndexOf("}")
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const extracted = withoutFences.slice(firstBrace, lastBrace + 1)
    if (extracted !== withoutFences) {
      candidates.push(extracted)
    }
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed
      }
    } catch {
      // Try next candidate
    }
  }

  const err = new Error(`AI model returned invalid JSON for ${context}.`)
  err.status = 502
  err.data = {
    success: false,
    code: "INVALID_MODEL_OUTPUT",
    message: err.message,
  }
  throw err
}
