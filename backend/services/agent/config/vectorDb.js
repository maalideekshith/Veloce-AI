import { QdrantVectorStore } from "@langchain/qdrant"
import { embeddings } from "./embeddings.js"
import dotenv from "dotenv"
dotenv.config()

export const vectorStore = async (docs, collectionName) => {
  const url = process.env.QDRANT_URL?.trim()
  if (!url) {
    const err = new Error(
      "PDF Q&A (RAG) requires QDRANT_URL to be configured."
    )
    err.status = 503
    err.data = {
      success: false,
      code: "QDRANT_NOT_CONFIGURED",
      missingEnv: ["QDRANT_URL"],
      message: err.message,
    }
    throw err
  }

  const config = {
    url,
    collectionName,
  }
  const apiKey = process.env.QDRANT_API_KEY?.trim()
  if (apiKey) {
    config.apiKey = apiKey
  }

  return await QdrantVectorStore.fromDocuments(docs, embeddings, config)
}
