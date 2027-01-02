## System Architecture

```mermaid
flowchart TB

    subgraph USER_LAYER["1. User / Client Layer"]
        direction LR
        USER(["👤 End User<br/>Guest or Authenticated"]):::user
        BROWSER(["🌐 Web Browser<br/>Cookies + HTTPS"]):::user
    end

    subgraph FRONTEND["2. Frontend Layer — frontend/ (React 19 + Vite)"]
        direction LR
        UI("⚛️ React 19 + Tailwind v4<br/>Motion UI • Markdown + GFM"):::frontend
        REDUX("🗃️ Redux Toolkit<br/>user • conversation • message"):::frontend
        ARTIFACT("💻 Artifact.jsx<br/>Monaco Editor + Live Preview"):::frontend
        AXIOS("📡 Axios Client<br/>VITE_SERVER_URL • Credentials"):::frontend
        FE_AUTH("🔑 Firebase Web SDK<br/>Google Sign-In Popup"):::frontend
        FE_PAY("💳 Razorpay Checkout JS<br/>VITE_RAZORPAY_KEY_ID"):::frontend
    end

    subgraph GATEWAY["3. API Gateway Layer — backend/gateway/ (Express 5)"]
        direction LR
        GW_ENTRY{{"🚪 Reverse Proxy + CORS<br/>cookie-parser • morgan<br/>express-http-proxy"}}:::gateway
        MW_FLEX{{"🛡️ attachIdentity<br/>Redis Session or veloce_guest<br/>Strips Spoofed x-user-* Headers"}}:::gateway
        MW_STRICT{{"🔒 protect<br/>Strict Redis Session Only<br/>Injects Trusted x-user-id"}}:::gateway
        GW_ME["GET /api/me<br/>getCurrentUser"]:::gateway
    end

    subgraph MICROSERVICES["4. Backend Microservices Layer — backend/services/"]
        direction LR
        SVC_AUTH[["🔐 Auth Service (auth/)<br/>/login • /logout • /guest<br/>/check-credits • /deduct-credits<br/>/update-plan • IP Limit"]]:::auth
        SVC_CHAT[["💬 Chat Service (chat/)<br/>/create- • /get- • /update-conversation<br/>/save-message • /get-messages<br/>/claim-guest-conversations"]]:::chat
        SVC_AGENT[["🤖 Agent Service (agent/)<br/>POST /chat (Multer 20MB)<br/>Agent Rate Limiter • Credit Guard<br/>20-Msg Memory Cache"]]:::agent
        SVC_BILLING[["💳 Billing Service (billing/)<br/>POST /create • POST /verify<br/>HMAC-SHA256 Verification<br/>Plans: Free • Starter • Pro"]]:::billing
    end

    subgraph ORCHESTRATION["5. AI Orchestration + Agent Layer — LangGraph StateGraph"]
        direction TB
        ROUTER{{"🎯 Router Node (router.js)<br/>PDF Upload → pdfRag<br/>Image Upload → imageAnalyzer<br/>Text → Groq LLM Router"}}:::router

        subgraph AGENTS["Specialized Agents (backend/services/agent/agents/)"]
            direction LR
            AG_CHAT("💬 chat.agent<br/>Groq gpt-oss-120b<br/>Markdown + Memory"):::agChat
            AG_SEARCH("🌐 search.agent<br/>Tavily Search<br/>maxResults: 5 + Images"):::agSearch
            AG_CODE("🧑‍💻 coding.agent<br/>Groq Intent Classifier<br/>OpenRouter DeepSeek"):::agCode
            AG_PDF("📄 pdf.agent<br/>Groq JSON + PDFKit<br/>A4 PDF → S3"):::agDoc
            AG_PPT("📊 ppt.agent<br/>Groq JSON + PptxGenJS<br/>6-Slide Deck → S3"):::agDoc
            AG_VISION("🎨 vision.agent<br/>Groq Prompt Enhancer<br/>Pollinations AI → S3"):::agMedia
            AG_RAG("📚 pdfRag.agent<br/>pdf-parse + TextSplitter<br/>Gemini Embed + Qdrant"):::agRag
            AG_IMG("🔍 imageAnalyzer.agent<br/>Base64 Image Input<br/>Gemini 2.5 Flash"):::agMedia
        end
    end

    subgraph DATA["6. Data + Storage Layer"]
        direction LR
        MONGO[("🍃 MongoDB (Mongoose)<br/>Users • Guests • Conversations<br/>Messages • Payments")]:::dbMongo
        REDIS[("⚡ Redis (ioredis)<br/>session-* • user-session-*<br/>guest-init:* • rate:* • messages-*")]:::dbRedis
        QDRANT[("🧮 Qdrant Vector DB<br/>PDF Chunk Embeddings<br/>Similarity Search (k=5)")]:::dbVector
        S3[("☁️ AWS S3<br/>PDF • PPTX • PNG Objects<br/>Presigned Download URLs")]:::dbStorage
    end

    subgraph EXTERNAL["7. External AI Providers + Third-Party Integrations"]
        direction LR
        EXT_FB[/"🔥 Firebase Auth / Admin<br/>Google OAuth + ID Token Verify"/]:::extCloud
        EXT_RZP[/"💰 Razorpay API<br/>Orders + Payment Checkout"/]:::extCloud
        EXT_GROQ[/"⚡ Groq API<br/>openai/gpt-oss-120b"/]:::extAi
        EXT_OR[/"🧭 OpenRouter API<br/>deepseek/deepseek-chat"/]:::extAi
        EXT_GEM[/"✨ Google Gemini API<br/>gemini-2.5-flash<br/>gemini-embedding-001"/]:::extAi
        EXT_TAV[/"🔎 Tavily Search API<br/>Web + Image Results"/]:::extAi
        EXT_POL[/"🖼️ Pollinations AI<br/>image.pollinations.ai"/]:::extAi
    end

    subgraph INFRA["8. Infrastructure + Deployment Layer (Implemented in Repo)"]
        direction LR
        DK_GW["🐳 gateway Dockerfile<br/>Node • shared/ • EXPOSE 8000<br/>(PORT fallback: 10000)"]:::infra
        DK_AUTH["🐳 auth Dockerfile<br/>Node • shared/ • EXPOSE 8001<br/>/etc/secrets symlink"]:::infra
        DK_CHAT["🐳 chat Dockerfile<br/>Node • shared/ • EXPOSE 8002"]:::infra
        DK_AGENT["🐳 agent Dockerfile<br/>Node • shared/ • EXPOSE 8003"]:::infra
        DK_BILL["🐳 billing Dockerfile<br/>Node • shared/ • EXPOSE 8004"]:::infra
        COMPOSE["📦 docker-compose.yml<br/>Local Redis Service (6379)"]:::infraLocal
    end

    %% User & Frontend Flows
    USER --> BROWSER --> UI
    UI --> REDUX
    UI --> ARTIFACT
    UI --> AXIOS
    UI --> FE_AUTH
    UI --> FE_PAY

    %% External Client Auth & Checkout
    FE_AUTH <-->|"Google OAuth Popup → ID Token"| EXT_FB
    FE_PAY <-->|"Open Checkout + Payment Signature"| EXT_RZP

    %% Frontend to Gateway
    AXIOS <-->|"REST JSON + Cookies (/api/*)"| GW_ENTRY

    %% Gateway Routing & Middleware
    GW_ENTRY -->|"/api/auth/*"| SVC_AUTH
    GW_ENTRY --> MW_FLEX
    GW_ENTRY --> MW_STRICT
    MW_FLEX -->|"/api/me"| GW_ME
    MW_FLEX -->|"/api/chat/*"| SVC_CHAT
    MW_FLEX -->|"/api/agent/*"| SVC_AGENT
    MW_STRICT -->|"/api/billing/*"| SVC_BILLING
    MW_FLEX -.->|"Read session-*"| REDIS
    MW_STRICT -.->|"Verify session-*"| REDIS
    GW_ENTRY -.->|"On /login: Claim Guest Chats"| SVC_CHAT

    %% Inter-Service Calls
    SVC_AGENT -->|"check-credits / deduct-credits"| SVC_AUTH
    SVC_AGENT -->|"save-message / get-messages"| SVC_CHAT
    SVC_BILLING -->|"POST /update-plan"| SVC_AUTH

    %% Agent Service to LangGraph
    SVC_AGENT -->|"Invoke StateGraph"| ROUTER
    ROUTER --> AG_CHAT
    ROUTER --> AG_SEARCH
    ROUTER --> AG_CODE
    ROUTER --> AG_PDF
    ROUTER --> AG_PPT
    ROUTER --> AG_VISION
    ROUTER -->|"PDF"| AG_RAG
    ROUTER -->|"Image"| AG_IMG
    AG_SEARCH -->|"searchResults + images"| AG_CHAT

    %% Data & Storage Connections
    SVC_AUTH <-->|"User • Guest (Atomic $inc)"| MONGO
    SVC_AUTH <-->|"Sessions + IP Rate Limit"| REDIS
    SVC_CHAT <-->|"Conversation • Message"| MONGO
    SVC_BILLING <-->|"Payment Records"| MONGO
    SVC_AGENT <-->|"Rate Limits + Memory Cache"| REDIS
    AG_CHAT -.->|"Read History"| REDIS
    AG_RAG <-->|"Upsert + Search Chunks"| QDRANT
    AG_PDF -->|"PutObject + Signed URL"| S3
    AG_PPT -->|"PutObject + Signed URL"| S3
    AG_VISION -->|"PutObject + Signed URL"| S3

    %% External Integrations
    SVC_AUTH -->|"verifyIdToken"| EXT_FB
    SVC_BILLING <-->|"orders.create"| EXT_RZP
    ROUTER -.->|"Classify Query"| EXT_GROQ
    AG_CHAT -->|"LLM Completion"| EXT_GROQ
    AG_SEARCH <-->|"Search Query"| EXT_TAV
    AG_CODE -->|"Intent"| EXT_GROQ
    AG_CODE -->|"Code / Artifacts"| EXT_OR
    AG_PDF -->|"Doc JSON"| EXT_GROQ
    AG_PPT -->|"Slide JSON"| EXT_GROQ
    AG_VISION -->|"Enhance Prompt"| EXT_GROQ
    AG_VISION <-->|"Fetch Image"| EXT_POL
    AG_RAG -->|"Embeddings"| EXT_GEM
    AG_RAG -->|"Answer"| EXT_GROQ
    AG_IMG -->|"Vision Analysis"| EXT_GEM

    %% Deployment Mapping (Docker builds)
    DK_GW -.->|"Packages"| GW_ENTRY
    DK_AUTH -.->|"Packages"| SVC_AUTH
    DK_CHAT -.->|"Packages"| SVC_CHAT
    DK_AGENT -.->|"Packages"| SVC_AGENT
    DK_BILL -.->|"Packages"| SVC_BILLING
    COMPOSE -.->|"Local Dev"| REDIS

    %% Subgraph Styles (Dual Light/Dark Theme Friendly)
    style USER_LAYER fill:rgba(100,116,139,0.08),stroke:#64748b,stroke-width:2px
    style FRONTEND fill:rgba(59,130,246,0.08),stroke:#3b82f6,stroke-width:2px
    style GATEWAY fill:rgba(139,92,246,0.08),stroke:#8b5cf6,stroke-width:2px
    style MICROSERVICES fill:rgba(16,185,129,0.07),stroke:#10b981,stroke-width:2px
    style ORCHESTRATION fill:rgba(236,72,153,0.07),stroke:#ec4899,stroke-width:2px
    style AGENTS fill:rgba(236,72,153,0.04),stroke:#f472b6,stroke-width:1.5px,stroke-dasharray:5 5
    style DATA fill:rgba(245,158,11,0.08),stroke:#f59e0b,stroke-width:2px
    style EXTERNAL fill:rgba(14,165,233,0.08),stroke:#0ea5e9,stroke-width:2px
    style INFRA fill:rgba(71,85,105,0.08),stroke:#475569,stroke-width:2px,stroke-dasharray:6 4

    %% Node Color Palette
    classDef user fill:#334155,stroke:#1e293b,stroke-width:2px,color:#ffffff
    classDef frontend fill:#2563eb,stroke:#1d4ed8,stroke-width:2px,color:#ffffff
    classDef gateway fill:#7c3aed,stroke:#6d28d9,stroke-width:2px,color:#ffffff
    classDef auth fill:#059669,stroke:#047857,stroke-width:2px,color:#ffffff
    classDef chat fill:#0d9488,stroke:#0f766e,stroke-width:2px,color:#ffffff
    classDef billing fill:#d97706,stroke:#b45309,stroke-width:2px,color:#ffffff
    classDef agent fill:#db2777,stroke:#be185d,stroke-width:2px,color:#ffffff

    classDef router fill:#9333ea,stroke:#7e22ce,stroke-width:2.5px,color:#ffffff
    classDef agChat fill:#10b981,stroke:#059669,stroke-width:1.5px,color:#ffffff
    classDef agSearch fill:#0ea5e9,stroke:#0284c7,stroke-width:1.5px,color:#ffffff
    classDef agCode fill:#6366f1,stroke:#4f46e5,stroke-width:1.5px,color:#ffffff
    classDef agDoc fill:#f59e0b,stroke:#d97706,stroke-width:1.5px,color:#ffffff
    classDef agMedia fill:#f43f5e,stroke:#e11d48,stroke-width:1.5px,color:#ffffff
    classDef agRag fill:#8b5cf6,stroke:#7c3aed,stroke-width:1.5px,color:#ffffff

    classDef dbMongo fill:#16a34a,stroke:#15803d,stroke-width:2px,color:#ffffff
    classDef dbRedis fill:#dc2626,stroke:#b91c1c,stroke-width:2px,color:#ffffff
    classDef dbVector fill:#7c3aed,stroke:#6d28d9,stroke-width:2px,color:#ffffff
    classDef dbStorage fill:#ea580c,stroke:#c2410c,stroke-width:2px,color:#ffffff

    classDef extCloud fill:#475569,stroke:#334155,stroke-width:2px,color:#ffffff
    classDef extAi fill:#0284c7,stroke:#0369a1,stroke-width:2px,color:#ffffff

    classDef infra fill:#1e293b,stroke:#475569,stroke-width:2px,color:#f8fafc
    classDef infraLocal fill:#0f766e,stroke:#115e59,stroke-width:2px,color:#ffffff
```
