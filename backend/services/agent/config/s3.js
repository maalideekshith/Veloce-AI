import { S3Client } from "@aws-sdk/client-s3"

const REQUIRED_S3_ENV = [
  "AWS_REGION",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_KEY",
  "AWS_BUCKET_NAME",
]

export const getMissingS3Env = () =>
  REQUIRED_S3_ENV.filter((key) => !process.env[key]?.trim())

export const assertS3Configured = () => {
  const missing = getMissingS3Env()
  if (missing.length > 0) {
    const err = new Error(
      `File storage is not configured. Missing environment variables: ${missing.join(", ")}.`
    )
    err.status = 503
    err.data = {
      success: false,
      code: "STORAGE_NOT_CONFIGURED",
      missingEnv: missing,
      message: err.message,
    }
    throw err
  }
}

let cachedClient = null
let cachedConfig = { region: "", accessKeyId: "", secretAccessKey: "" }

export const getS3Client = () => {
  assertS3Configured()
  const region = process.env.AWS_REGION.trim()
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID.trim()
  const secretAccessKey = process.env.AWS_SECRET_KEY.trim()

  if (
    !cachedClient ||
    cachedConfig.region !== region ||
    cachedConfig.accessKeyId !== accessKeyId ||
    cachedConfig.secretAccessKey !== secretAccessKey
  ) {
    cachedClient = new S3Client({
      region,
      credentials: { accessKeyId, secretAccessKey },
    })
    cachedConfig = { region, accessKeyId, secretAccessKey }
  }

  return cachedClient
}
