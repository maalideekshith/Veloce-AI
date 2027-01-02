const AWS_ERROR_NAMES = new Set([
  "CredentialsProviderError",
  "InvalidAccessKeyId",
  "SignatureDoesNotMatch",
  "AccessDenied",
  "NoSuchBucket",
  "PermanentRedirect",
  "AuthorizationHeaderMalformed",
  "ExpiredToken",
  "InvalidToken",
])

export const formatAgentError = (error, fallbackMessage, providerLabel = "External provider") => {
  if (error?.status && error?.data?.message) {
    return {
      errorStatus: error.status,
      errorData: error.data,
      aiResponse: error.data.message,
    }
  }

  const awsName = error?.name || error?.Code
  if (error?.$metadata?.httpStatusCode || AWS_ERROR_NAMES.has(awsName)) {
    const codeLabel = awsName ? ` (${awsName})` : ""
    const message = `File storage error${codeLabel}: unable to save or sign the generated file.`
    const status = error?.$metadata?.httpStatusCode === 403 ? 502 : 503
    return {
      errorStatus: status,
      errorData: {
        success: false,
        code: "STORAGE_ERROR",
        providerError: awsName || "S3Error",
        message,
      },
      aiResponse: message,
    }
  }

  if (error?.code === "ECONNABORTED" || /timeout/i.test(String(error?.message || ""))) {
    const message = `${providerLabel} request timed out. Please try again.`
    return {
      errorStatus: 504,
      errorData: {
        success: false,
        code: "PROVIDER_TIMEOUT",
        message,
      },
      aiResponse: message,
    }
  }

  const httpStatus = error?.response?.status
  if (httpStatus) {
    const mappedStatus = httpStatus === 429 ? 429 : 502
    const message = `${providerLabel} returned HTTP ${httpStatus}. Please try again later.`
    return {
      errorStatus: mappedStatus,
      errorData: {
        success: false,
        code: "PROVIDER_ERROR",
        providerStatus: httpStatus,
        message,
      },
      aiResponse: message,
    }
  }

  return {
    errorStatus: error?.status || 500,
    errorData: error?.data || null,
    aiResponse: error?.data?.message || fallbackMessage,
  }
}
