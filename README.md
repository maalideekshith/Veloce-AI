## System Architecture

Veloce AI is a multi-agent AI workspace where a React web app sends authenticated requests through an Express API gateway to backend microservices and a LangGraph engine that orchestrates specialized AI agents, LLMs, databases, and cloud integrations.

```mermaid
flowchart TB

    USER(["Web User"]):::user

    subgraph FE_LAYER["Frontend"]
        FE["Veloce AI Web App<br/>React 19 • Vite • Redux • Tailwind"]:::frontend
    end

    subgraph BE_LAYER["Backend"]
        direction LR
        GW["API Gateway<br/>Express 5 • Auth + Proxy"]:::gateway
        CORE["Core Services<br/>Auth • Chat • Billing"]:::backend
        AGENT["Agent Service<br/>Uploads • Credits • Rate Limits"]:::backend
    end

    subgraph AI_LAYER["AI Engine"]
        direction LR
        LG["LangGraph Orchestrator<br/>8 Specialized AI Agents"]:::ai
        LLM["LLM Providers<br/>Groq • OpenRouter • Gemini"]:::ai
    end

    subgraph DATA_LAYER["Data + Storage"]
        direction LR
        MONGO[("MongoDB<br/>Users • Chats • Payments")]:::data
        REDIS[("Redis<br/>Sessions • Cache • Limits")]:::data
        QDRANT[("Qdrant<br/>PDF Vector Search")]:::data
        S3[("AWS S3<br/>PDF • PPTX • Images")]:::data
    end

    subgraph EXT_LAYER["External Integrations"]
        direction LR
        EXT_AUTH[/"Firebase Auth<br/>Google Sign-In"/]:::ext
        EXT_PAY[/"Razorpay<br/>Payments + Credits"/]:::ext
        EXT_TOOLS[/"Tavily + Pollinations AI<br/>Web Search + Image Gen"/]:::ext
    end

    USER --> FE
    FE -->|"REST + Cookies"| GW
    GW --> CORE
    GW --> AGENT
    AGENT -.->|"Credits + Messages"| CORE

    CORE --> MONGO
    CORE --> REDIS
    CORE --> EXT_AUTH
    CORE --> EXT_PAY

    AGENT --> LG
    AGENT --> REDIS
    LG --> LLM
    LG --> QDRANT
    LG --> S3
    LG --> EXT_TOOLS

    %% Clean minimal layer styling (GitHub-safe hex colors)
    style FE_LAYER fill:#eff6ff,stroke:#3b82f6,stroke-width:1.5px,color:#1e3a8a
    style BE_LAYER fill:#eef2ff,stroke:#6366f1,stroke-width:1.5px,color:#312e81
    style AI_LAYER fill:#f5f3ff,stroke:#8b5cf6,stroke-width:1.5px,color:#4c1d95
    style DATA_LAYER fill:#f0fdfa,stroke:#14b8a6,stroke-width:1.5px,color:#134e4a
    style EXT_LAYER fill:#f8fafc,stroke:#64748b,stroke-width:1.5px,color:#0f172a

    classDef user fill:#1e293b,stroke:#0f172a,stroke-width:1.5px,color:#ffffff
    classDef frontend fill:#2563eb,stroke:#1d4ed8,stroke-width:1.5px,color:#ffffff
    classDef gateway fill:#4338ca,stroke:#3730a3,stroke-width:1.5px,color:#ffffff
    classDef backend fill:#4f46e5,stroke:#4338ca,stroke-width:1.5px,color:#ffffff
    classDef ai fill:#7c3aed,stroke:#6d28d9,stroke-width:1.5px,color:#ffffff
    classDef data fill:#0d9488,stroke:#0f766e,stroke-width:1.5px,color:#ffffff
    classDef ext fill:#475569,stroke:#334155,stroke-width:1.5px,color:#ffffff
```
