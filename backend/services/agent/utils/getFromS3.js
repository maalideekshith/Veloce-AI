import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { GetObjectCommand } from "@aws-sdk/client-s3"
import { getS3Client } from "../config/s3.js"

export const getFromS3 = async (filename, expiresIn = 600) => {
  const s3 = getS3Client()
  return await getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME.trim(),
      Key: filename,
    }),
    { expiresIn }
  )
}
