import { after, describe, it, mock } from "node:test"
import assert from "node:assert/strict"
import http from "node:http"
import axios from "axios"
import { S3Client } from "@aws-sdk/client-s3"
import { ChatGroq } from "@langchain/groq"

// Ensure isolated test imports do not require a local .env file
process.env.GROQ_API_KEY ||= "test-groq-key"
process.env.GOOGLE_API_KEY ||= "test-google-key"
process.env.OPENROUTER_API_KEY ||= "test-openrouter-key"
process.env.TAVILY_API_KEY ||= "test-tavily-key"

const { default: redis } = await import("../../../shared/redis/redis.js")
const { pptAgent } = await import("../agents/ppt.agent.js")
const { pdfAgent } = await import("../agents/pdf.agent.js")
const { visionAgent } = await import("../agents/vision.agent.js")
const { agent: agentController } = await import("../controllers/agent.controller.js")
const { vectorStore } = await import("../config/vectorDb.js")
const { parseJsonResponse } = await import("../utils/parseJsonResponse.js")
const { formatAgentError } = await import("../utils/agentError.js")
const { generatePdf } = await import("../utils/generatePdf.js")
const { generatePpt } = await import("../utils/generatePpt.js")

redis.on("error", () => {})

after(() => {
  redis.disconnect()
})

const withEnv = async (vars, fn) => {
  const prev = {}
  for (const key of Object.keys(vars)) {
    prev[key] = process.env[key]
    if (vars[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = vars[key]
    }
  }
  try {
    return await fn()
  } finally {
    for (const key of Object.keys(vars)) {
      if (prev[key] === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = prev[key]
      }
    }
  }
}

const listen = (server) =>
  new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address()
      resolve(`http://127.0.0.1:${addr.port}`)
    })
  })

const close = (server) => new Promise((resolve) => server.close(() => resolve()))

const startMockServices = async () => {
  const deductCalls = []
  const savedMessages = []

  const authServer = http.createServer((req, res) => {
    let raw = ""
    req.on("data", (chunk) => {
      raw += chunk
    })
    req.on("end", () => {
      const body = raw ? JSON.parse(raw) : {}
      res.writeHead(200, { "Content-Type": "application/json" })
      if (req.url === "/check-credits") {
        res.end(
          JSON.stringify({
            allowed: true,
            code: "OK",
            isGuest: false,
            credits: 100,
            totalCredits: 100,
            requiredCredits: 10,
          })
        )
        return
      }
      if (req.url === "/deduct-credits") {
        deductCalls.push(body)
        res.end(
          JSON.stringify({
            success: true,
            isGuest: false,
            credits: 90,
            totalCredits: 100,
            deducted: 10,
          })
        )
        return
      }
      res.end(JSON.stringify({ ok: true }))
    })
  })

  const chatServer = http.createServer((req, res) => {
    let raw = ""
    req.on("data", (chunk) => {
      raw += chunk
    })
    req.on("end", () => {
      if (req.url === "/save-message") {
        savedMessages.push(raw ? JSON.parse(raw) : {})
      }
      res.writeHead(200, { "Content-Type": "application/json" })
      res.end(JSON.stringify({ ok: true }))
    })
  })

  const authUrl = await listen(authServer)
  const chatUrl = await listen(chatServer)

  return {
    authUrl,
    chatUrl,
    deductCalls,
    savedMessages,
    closeAll: async () => {
      await Promise.all([close(authServer), close(chatServer)])
    },
  }
}

const VALID_S3_ENV = {
  AWS_REGION: "us-east-1",
  AWS_ACCESS_KEY_ID: "test-access-key",
  AWS_SECRET_KEY: "test-secret-key",
  AWS_BUCKET_NAME: "test-bucket",
  QDRANT_URL: undefined,
  QDRANT_API_KEY: undefined,
}

const MISSING_S3_ENV = {
  AWS_REGION: undefined,
  AWS_ACCESS_KEY_ID: undefined,
  AWS_SECRET_KEY: undefined,
  AWS_BUCKET_NAME: undefined,
  QDRANT_URL: undefined,
  QDRANT_API_KEY: undefined,
}

const invokeController = async (reqBody, headers = { "x-user-id": "user_1" }) => {
  let statusCode = 200
  let jsonBody
  const req = { body: reqBody, headers, file: undefined }
  const res = {
    status(code) {
      statusCode = code
      return this
    },
    json(body) {
      jsonBody = body
      return this
    },
  }
  await agentController(req, res, (err) => {
    if (err) throw err
  })
  return { statusCode, jsonBody }
}

describe("generation helpers", () => {
  it("parseJsonResponse parses raw, fenced, and prose-wrapped JSON", () => {
    assert.deepEqual(parseJsonResponse('{"title":"A"}'), { title: "A" })
    assert.deepEqual(parseJsonResponse('```json\n{"title":"B"}\n```'), { title: "B" })
    assert.deepEqual(parseJsonResponse('Here is your result:\n{"title":"C"}\nDone.'), {
      title: "C",
    })
  })

  it("parseJsonResponse throws 502 INVALID_MODEL_OUTPUT on empty or invalid JSON", () => {
    assert.throws(
      () => parseJsonResponse("", "presentation"),
      (err) => err.status === 502 && err.data?.code === "INVALID_MODEL_OUTPUT"
    )
    assert.throws(
      () => parseJsonResponse("not valid json at all", "PDF"),
      (err) => err.status === 502 && err.data?.code === "INVALID_MODEL_OUTPUT"
    )
  })

  it("formatAgentError maps AWS S3 and HTTP provider failures clearly", () => {
    const s3Err = Object.assign(new Error("bucket missing"), {
      name: "NoSuchBucket",
      $metadata: { httpStatusCode: 404 },
    })
    const formattedS3 = formatAgentError(s3Err, "fallback")
    assert.equal(formattedS3.errorStatus, 503)
    assert.equal(formattedS3.errorData.code, "STORAGE_ERROR")
    assert.match(formattedS3.aiResponse, /NoSuchBucket/)

    const httpErr = Object.assign(new Error("Request failed"), {
      response: { status: 429 },
    })
    const formattedHttp = formatAgentError(httpErr, "fallback", "Image provider")
    assert.equal(formattedHttp.errorStatus, 429)
    assert.match(formattedHttp.aiResponse, /HTTP 429/)

    const timeoutErr = Object.assign(new Error("timeout of 30000ms exceeded"), {
      code: "ECONNABORTED",
    })
    const formattedTimeout = formatAgentError(timeoutErr, "fallback", "Image provider")
    assert.equal(formattedTimeout.errorStatus, 504)
    assert.equal(formattedTimeout.errorData.code, "PROVIDER_TIMEOUT")
  })

  it("generatePdf and generatePpt tolerate missing optional fields", async () => {
    const pdfBuf = await generatePdf({ title: "Doc", sections: [{ heading: "H1" }] })
    assert.ok(Buffer.isBuffer(pdfBuf) && pdfBuf.length > 0)

    const ppt = await generatePpt({ title: "Deck", slides: [{ title: "Slide 1" }] })
    const pptBuf = await ppt.write({ outputType: "nodebuffer" })
    assert.ok(Buffer.isBuffer(pptBuf) && pptBuf.length > 0)
  })
})

describe("Qdrant optionality", () => {
  it("vectorStore throws 503 QDRANT_NOT_CONFIGURED when QDRANT_URL is missing", async () => {
    await withEnv({ QDRANT_URL: undefined, QDRANT_API_KEY: undefined }, async () => {
      await assert.rejects(
        () => vectorStore([], "pdf-test"),
        (err) => err.status === 503 && err.data?.code === "QDRANT_NOT_CONFIGURED"
      )
    })
  })
})

describe("PPT, PDF, and Image generation workflows (without Qdrant)", () => {
  it("PPT succeeds without Qdrant and deducts credits exactly once", async () => {
    const services = await startMockServices()
    const incrMock = mock.method(redis, "incr", async () => 1)
    const expireMock = mock.method(redis, "expire", async () => 1)
    const ttlMock = mock.method(redis, "ttl", async () => 60)
    const setMock = mock.method(redis, "set", async () => "OK")
    const getMock = mock.method(redis, "get", async () => JSON.stringify([]))
    const s3Mock = mock.method(S3Client.prototype, "send", async () => ({}))
    const llmMock = mock.method(ChatGroq.prototype, "invoke", async () => ({
      content: '```json\n{"title":"AI Deck","subtitle":"Overview","slides":[{"title":"Intro","points":["Point 1","Point 2"]}]}\n```',
    }))

    try {
      await withEnv(
        { ...VALID_S3_ENV, AUTH_SERVICE: services.authUrl, CHAT_SERVICE: services.chatUrl },
        async () => {
          const { statusCode, jsonBody } = await invokeController({
            prompt: "Create an AI presentation",
            conversationId: "conv_1",
            agent: "ppt",
          })
          assert.equal(statusCode, 200)
          assert.equal(jsonBody.agentUsed, "ppt")
          assert.match(jsonBody.answer, /Download PPT/)
          assert.equal(s3Mock.mock.callCount(), 1)
          assert.equal(services.deductCalls.length, 1)
          assert.equal(services.deductCalls[0].agent, "ppt")
        }
      )
    } finally {
      llmMock.mock.restore()
      s3Mock.mock.restore()
      getMock.mock.restore()
      setMock.mock.restore()
      ttlMock.mock.restore()
      expireMock.mock.restore()
      incrMock.mock.restore()
      await services.closeAll()
    }
  })

  it("PDF succeeds without Qdrant and deducts credits exactly once", async () => {
    const services = await startMockServices()
    const incrMock = mock.method(redis, "incr", async () => 1)
    const expireMock = mock.method(redis, "expire", async () => 1)
    const ttlMock = mock.method(redis, "ttl", async () => 60)
    const setMock = mock.method(redis, "set", async () => "OK")
    const getMock = mock.method(redis, "get", async () => JSON.stringify([]))
    const s3Mock = mock.method(S3Client.prototype, "send", async () => ({}))
    const llmMock = mock.method(ChatGroq.prototype, "invoke", async () => ({
      content: '```json\n{"title":"AI Guide","subtitle":"Notes","sections":[{"heading":"Summary","points":["Bullet 1","Bullet 2"]}]}\n```',
    }))

    try {
      await withEnv(
        { ...VALID_S3_ENV, AUTH_SERVICE: services.authUrl, CHAT_SERVICE: services.chatUrl },
        async () => {
          const { statusCode, jsonBody } = await invokeController({
            prompt: "Create an AI PDF",
            conversationId: "conv_2",
            agent: "pdf",
          })
          assert.equal(statusCode, 200)
          assert.equal(jsonBody.agentUsed, "pdf")
          assert.match(jsonBody.answer, /Download PDF/)
          assert.equal(s3Mock.mock.callCount(), 1)
          assert.equal(services.deductCalls.length, 1)
          assert.equal(services.deductCalls[0].agent, "pdf")
        }
      )
    } finally {
      llmMock.mock.restore()
      s3Mock.mock.restore()
      getMock.mock.restore()
      setMock.mock.restore()
      ttlMock.mock.restore()
      expireMock.mock.restore()
      incrMock.mock.restore()
      await services.closeAll()
    }
  })

  it("Image succeeds without Qdrant and deducts credits exactly once", async () => {
    const services = await startMockServices()
    const incrMock = mock.method(redis, "incr", async () => 1)
    const expireMock = mock.method(redis, "expire", async () => 1)
    const ttlMock = mock.method(redis, "ttl", async () => 60)
    const setMock = mock.method(redis, "set", async () => "OK")
    const getMock = mock.method(redis, "get", async () => JSON.stringify([]))
    const s3Mock = mock.method(S3Client.prototype, "send", async () => ({}))
    const llmMock = mock.method(ChatGroq.prototype, "invoke", async () => ({
      content: "minimal futuristic workspace dusk light",
    }))
    const axiosGetMock = mock.method(axios, "get", async (url, config) => {
      assert.match(url, /image\.pollinations\.ai\/prompt\//)
      assert.equal(config.timeout, 30000)
      return {
        data: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        headers: { "content-type": "image/png" },
      }
    })

    try {
      await withEnv(
        { ...VALID_S3_ENV, AUTH_SERVICE: services.authUrl, CHAT_SERVICE: services.chatUrl },
        async () => {
          const { statusCode, jsonBody } = await invokeController({
            prompt: "Generate a workspace image",
            conversationId: "conv_3",
            agent: "vision",
          })
          assert.equal(statusCode, 200)
          assert.equal(jsonBody.agentUsed, "vision")
          assert.match(jsonBody.answer, /Download Image/)
          assert.equal(s3Mock.mock.callCount(), 1)
          assert.equal(services.deductCalls.length, 1)
          assert.equal(services.deductCalls[0].agent, "vision")
        }
      )
    } finally {
      axiosGetMock.mock.restore()
      llmMock.mock.restore()
      s3Mock.mock.restore()
      getMock.mock.restore()
      setMock.mock.restore()
      ttlMock.mock.restore()
      expireMock.mock.restore()
      incrMock.mock.restore()
      await services.closeAll()
    }
  })

  it("fails fast with 503 STORAGE_NOT_CONFIGURED and does not deduct credits when S3 env is missing", async () => {
    const services = await startMockServices()
    const incrMock = mock.method(redis, "incr", async () => 1)
    const expireMock = mock.method(redis, "expire", async () => 1)
    const ttlMock = mock.method(redis, "ttl", async () => 60)
    const llmMock = mock.method(ChatGroq.prototype, "invoke", async () => {
      throw new Error("LLM must not be called when S3 is unconfigured")
    })

    try {
      await withEnv(
        { ...MISSING_S3_ENV, AUTH_SERVICE: services.authUrl, CHAT_SERVICE: services.chatUrl },
        async () => {
          for (const agentName of ["ppt", "pdf", "vision"]) {
            const { statusCode, jsonBody } = await invokeController({
              prompt: `Generate ${agentName}`,
              conversationId: `conv_missing_${agentName}`,
              agent: agentName,
            })
            assert.equal(statusCode, 503)
            assert.equal(jsonBody.code, "STORAGE_NOT_CONFIGURED")
            assert.deepEqual(jsonBody.missingEnv, [
              "AWS_REGION",
              "AWS_ACCESS_KEY_ID",
              "AWS_SECRET_KEY",
              "AWS_BUCKET_NAME",
            ])
          }
          assert.equal(llmMock.mock.callCount(), 0)
          assert.equal(services.deductCalls.length, 0)
        }
      )
    } finally {
      llmMock.mock.restore()
      ttlMock.mock.restore()
      expireMock.mock.restore()
      incrMock.mock.restore()
      await services.closeAll()
    }
  })

  it("rejects non-image responses from Pollinations without uploading or deducting credits", async () => {
    const services = await startMockServices()
    const incrMock = mock.method(redis, "incr", async () => 1)
    const expireMock = mock.method(redis, "expire", async () => 1)
    const ttlMock = mock.method(redis, "ttl", async () => 60)
    const s3Mock = mock.method(S3Client.prototype, "send", async () => ({}))
    const llmMock = mock.method(ChatGroq.prototype, "invoke", async () => ({
      content: "a mountain sunset",
    }))
    const axiosGetMock = mock.method(axios, "get", async () => ({
      data: Buffer.from("<html>error</html>"),
      headers: { "content-type": "text/html" },
    }))

    try {
      await withEnv(
        { ...VALID_S3_ENV, AUTH_SERVICE: services.authUrl, CHAT_SERVICE: services.chatUrl },
        async () => {
          const { statusCode, jsonBody } = await invokeController({
            prompt: "Generate sunset",
            conversationId: "conv_bad_img",
            agent: "vision",
          })
          assert.equal(statusCode, 502)
          assert.equal(jsonBody.code, "IMAGE_PROVIDER_ERROR")
          assert.equal(s3Mock.mock.callCount(), 0)
          assert.equal(services.deductCalls.length, 0)
        }
      )
    } finally {
      axiosGetMock.mock.restore()
      llmMock.mock.restore()
      s3Mock.mock.restore()
      ttlMock.mock.restore()
      expireMock.mock.restore()
      incrMock.mock.restore()
      await services.closeAll()
    }
  })

  it("surfaces Pollinations HTTP 402/429 and S3 AccessDenied errors without deducting credits", async () => {
    const services = await startMockServices()
    const incrMock = mock.method(redis, "incr", async () => 1)
    const expireMock = mock.method(redis, "expire", async () => 1)
    const ttlMock = mock.method(redis, "ttl", async () => 60)
    const s3Mock = mock.method(S3Client.prototype, "send", async () => {
      throw Object.assign(new Error("Access Denied"), {
        name: "AccessDenied",
        $metadata: { httpStatusCode: 403 },
      })
    })
    const llmMock = mock.method(ChatGroq.prototype, "invoke", async () => ({
      content: '{"title":"Deck","subtitle":"S","slides":[{"title":"S1","points":["p1"]}]}',
    }))
    const axiosGetMock = mock.method(axios, "get", async () => {
      throw Object.assign(new Error("Payment required"), { response: { status: 402 } })
    })

    try {
      await withEnv(
        { ...VALID_S3_ENV, AUTH_SERVICE: services.authUrl, CHAT_SERVICE: services.chatUrl },
        async () => {
          const imgRes = await visionAgent({ userId: "user_1", prompt: "cat" })
          assert.equal(imgRes.failed, true)
          assert.equal(imgRes.errorStatus, 502)
          assert.match(imgRes.aiResponse, /HTTP 402/)

          const pptRes = await pptAgent({ userId: "user_1", prompt: "deck" })
          assert.equal(pptRes.failed, true)
          assert.equal(pptRes.errorStatus, 502)
          assert.match(pptRes.aiResponse, /AccessDenied/)

          const pdfRes = await pdfAgent({ userId: "user_1", prompt: "doc" })
          assert.equal(pdfRes.failed, true)
          assert.equal(pdfRes.errorStatus, 502)
          assert.equal(pdfRes.errorData.code, "INVALID_MODEL_OUTPUT")

          assert.equal(services.deductCalls.length, 0)
        }
      )
    } finally {
      axiosGetMock.mock.restore()
      llmMock.mock.restore()
      s3Mock.mock.restore()
      ttlMock.mock.restore()
      expireMock.mock.restore()
      incrMock.mock.restore()
      await services.closeAll()
    }
  })
})
