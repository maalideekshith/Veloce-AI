## Architecture

```mermaid
flowchart TB

    subgraph CLIENT["🖥️ Client Layer — React 19 + Vite"]
        direction LR
        UI["⚛️ React 19 + Tailwind v4<br/>Motion UI • Markdown • GFM"]:::frontend
        STATE["🗃️ Redux Toolkit<br/>user • conversation • message"]:::frontend
        EDITOR["💻 Monaco Editor<br/>Live HTML/CSS/JS Artifact Preview"]:::frontend
        CLIENT_SDK["🔑 Firebase Auth & Razorpay SDK<br/>Google OAuth • Checkout"]:::frontend
    end

    subgraph GW["🚪 API Gateway — Express 5 (Port 10000)"]
        direction LR
        PROXY["🔀 HTTP Reverse Proxy<br/>CORS • Cookie Parser • Morgan"]:::gateway
        MW_FLEX["🛡️ attachIdentity Middleware<br/>Redis Session or Guest Cookie"]:::gateway
        MW_STRICT["🔒 protect Middleware<br/>Strict Authenticated Session"]:::gateway
    end

    subgraph SERVICES["⚙️ Backend Microservices"]
        direction LR
        AUTH["🔐 Auth Service<br/>Google Login • Guest Sessions<br/>Credit Check & Atomic Deduction"]:::auth
        CHAT["💬 Chat Service<br/>Conversations & Messages CRUD<br/>Guest Migration"]:::chat
        BILLING["💳 Billing Service<br/>Razorpay Orders & HMAC Verify<br/>Free • Starter • Pro Plans"]:::billing
        AGENT["🤖 Agent Service<br/>Multer Uploads • Credit Guard<br/>Rate Limiter • Memory Cache"]:::agent
    end

    subgraph LANGGRAPH["🧠 LangGraph Multi-Agent Orchestrator"]
        direction TB
        ROUTER["🎯 Router Node<br/>Groq LLM or Auto File Detection"]:::router

        subgraph AGENTS["Specialized AI Agents"]
            direction LR
            AG_CHAT["💬 Chat Agent<br/>Groq gpt-oss-120b"]:::agChat
            AG_SEARCH["🌐 Search Agent<br/>Tavily Web Search"]:::agSearch
            AG_CODE["🧑‍💻 Coding Agent<br/>Intent + DeepSeek"]:::agCode
            AG_PDF["📄 PDF Gen Agent<br/>PDFKit"]:::agDoc
            AG_PPT["📊 PPT Gen Agent<br/>PptxGenJS"]:::agDoc
            AG_VISION["🎨 Vision Agent<br/>Pollinations AI"]:::agMedia
            AG_RAG["📚 PDF RAG Agent<br/>pdf-parse + Embeddings"]:::agRag
            AG_IMG["🔍 Image Analyzer<br/>Gemini 2.5 Flash"]:::agMedia
        end
    end

    subgraph DATA["🗄️ Data & Storage Layer"]
        direction LR
        MONGO[("🍃 MongoDB<br/>Users • Guests • Chats<br/>Messages • Payments")]:::dbMongo
        REDIS[("⚡ Redis<br/>Sessions • IP & Agent Limits<br/>20-Msg Memory Cache")]:::dbRedis
        QDRANT[("🧮 Qdrant Vector DB<br/>PDF Chunks & Embeddings")]:::dbVector
        S3[("☁️ AWS S3<br/>PDF • PPTX • Images<br/>Presigned URLs")]:::dbStorage
    end

    subgraph EXTERNAL["🌍 External AI & Cloud Providers"]
        direction LR
        EXT_FB["🔥 Firebase Admin<br/>ID Token Verify"]:::extCloud
        EXT_RZP["💰 Razorpay API<br/>Orders & Payments"]:::extCloud
        EXT_GROQ["⚡ Groq<br/>openai/gpt-oss-120b"]:::extAi
        EXT_OR["🧭 OpenRouter<br/>deepseek-chat"]:::extAi
        EXT_GEM["✨ Google Gemini<br/>2.5 Flash • embedding-001"]:::extAi
        EXT_TAV["🔎 Tavily API<br/>Web & Image Search"]:::extAi
        EXT_POL["🖼️ Pollinations AI<br/>Image Generation"]:::extAi
    end

    %% Client to Gateway
    UI --> STATE
    UI --> EDITOR
    UI --> CLIENT_SDK
    UI -->|"Cookies + REST (/api/*)"| PROXY
    CLIENT_SDK -.->|"Google ID Token"| AUTH
    CLIENT_SDK -.->|"Payment Verification"| EXT_RZP

    %% Gateway Routing
    PROXY -->|"/api/auth"| AUTH
    PROXY --> MW_FLEX
    PROXY --> MW_STRICT
    MW_FLEX -->|"/api/chat"| CHAT
    MW_FLEX -->|"/api/agent"| AGENT
    MW_STRICT -->|"/api/billing"| BILLING
    MW_FLEX -.->|"Session Lookup"| REDIS
    MW_STRICT -.->|"Session Verify"| REDIS
    PROXY -.->|"Claim Guest Chats on Login"| CHAT

    %% Inter-Service Calls
    BILLING -->|"Update Plan & Credits"| AUTH
    AGENT -->|"Check & Deduct Credits"| AUTH
    AGENT -->|"Save & Fetch Messages"| CHAT

    %% Agent Service to LangGraph
    AGENT -->|"Invoke StateGraph"| ROUTER
    ROUTER --> AG_CHAT
    ROUTER --> AG_SEARCH
    ROUTER --> AG_CODE
    ROUTER --> AG_PDF
    ROUTER --> AG_PPT
    ROUTER --> AG_VISION
    ROUTER -->|"PDF Upload"| AG_RAG
    ROUTER -->|"Image Upload"| AG_IMG
    AG_SEARCH -->|"Search Context"| AG_CHAT

    %% Data Connections
    AUTH --> MONGO
    AUTH --> REDIS
    CHAT --> MONGO
    BILLING --> MONGO
    AGENT --> REDIS
    AG_CHAT -.->|"Memory"| REDIS
    AG_RAG --> QDRANT
    AG_PDF --> S3
    AG_PPT --> S3
    AG_VISION --> S3

    %% External Provider Connections
    AUTH --> EXT_FB
    BILLING --> EXT_RZP
    ROUTER -.-> EXT_GROQ
    AG_CHAT --> EXT_GROQ
    AG_SEARCH --> EXT_TAV
    AG_CODE --> EXT_GROQ
    AG_CODE --> EXT_OR
    AG_PDF --> EXT_GROQ
    AG_PPT --> EXT_GROQ
    AG_VISION --> EXT_GROQ
    AG_VISION --> EXT_POL
    AG_RAG --> EXT_GEM
    AG_RAG --> EXT_GROQ
    AG_IMG --> EXT_GEM

    %% Subgraph Styling (dual Light/Dark theme friendly)
    style CLIENT fill:rgba(59,130,246,0.08),stroke:#3b82f6,stroke-width:2px
    style GW fill:rgba(139,92,246,0.08),stroke:#8b5cf6,stroke-width:2px
    style SERVICES fill:rgba(16,185,129,0.07),stroke:#10b981,stroke-width:2px
    style LANGGRAPH fill:rgba(236,72,153,0.07),stroke:#ec4899,stroke-width:2px
    style AGENTS fill:rgba(236,72,153,0.05),stroke:#f472b6,stroke-width:1.5px,stroke-dasharray:5 5
    style DATA fill:rgba(245,158,11,0.08),stroke:#f59e0b,stroke-width:2px
    style EXTERNAL fill:rgba(14,165,233,0.08),stroke:#0ea5e9,stroke-width:2px

    %% Node Color Palette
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
```
