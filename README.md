# 🤖 Veloce AI

> **A multi-agent AI workspace for chat, live code previews, web research, document generation, PDF Q&A, and image workflows — powered by LangGraph microservices.**

---

## 📖 About Veloce AI

**Veloce AI** solves the friction of switching between separate tools for coding, research, document creation, and image analysis by combining **8 specialized AI agents** inside one unified web workspace.
A **LangGraph `StateGraph` router** automatically directs each prompt or uploaded file (PDF/image) to the right agent — selecting between **Groq**, **OpenRouter (DeepSeek)**, **Google Gemini**, **Tavily Search**, and **Pollinations AI** depending on the task.
Users can **chat instantly as guests** (with persistent sessions and automatic conversation migration on Google sign-in), preview generated HTML/CSS/JS projects live in a built-in **Monaco Editor**, and download generated PDFs, presentations, and images via presigned **AWS S3** links.
Under the hood, an **Express 5 API Gateway** secures isolated Node.js microservices for auth, chat, agent orchestration, and **Razorpay** billing — using **Redis** for sessions, memory caching, and rate limiting, and **MongoDB** for atomic credit tracking and persistence.

---

## 🛠️ Tech Stack

<table>
<tr>
<td width="50%" valign="top">

### 💻 Languages

<p>
  <img src="https://skillicons.dev/icons?i=js,html,css" alt="Languages" height="40" />
</p>

- **JavaScript (ES Modules)** — Full-stack frontend & microservices
- **HTML5** — App shell & live artifact previews
- **CSS3** — Styling, responsive layouts & themes

</td>
<td width="50%" valign="top">

### 🌐 Frontend

<p>
  <img src="https://skillicons.dev/icons?i=react,vite,tailwind,redux" alt="Frontend" height="40" />
</p>
<p>
  <img src="https://img.shields.io/badge/Framer_Motion-0055FF?style=flat-square&logo=framer&logoColor=white" alt="Framer Motion" />
  <img src="https://img.shields.io/badge/Monaco_Editor-007ACC?style=flat-square&logo=visualstudiocode&logoColor=white" alt="Monaco Editor" />
  <img src="https://img.shields.io/badge/Axios-5A29E4?style=flat-square&logo=axios&logoColor=white" alt="Axios" />
  <img src="https://img.shields.io/badge/React_Markdown-000000?style=flat-square&logo=markdown&logoColor=white" alt="React Markdown" />
</p>

- **React 19** + **Vite 8** + **Tailwind CSS v4**
- **Redux Toolkit** — `user`, `conversation` & `message` state
- **Monaco Editor** — In-browser code editor & live preview
- **Framer Motion**, **Axios**, **React Markdown** (`remark-gfm`), **Lucide React**

</td>
</tr>

<tr>
<td width="50%" valign="top">

### 🏗️ Backend & AI

<p>
  <img src="https://skillicons.dev/icons?i=nodejs,express" alt="Backend" height="40" />
</p>
<p>
  <img src="https://img.shields.io/badge/LangGraph-1C3C3C?style=flat-square&logo=langchain&logoColor=white" alt="LangGraph" />
  <img src="https://img.shields.io/badge/LangChain-1C3C3C?style=flat-square&logo=langchain&logoColor=white" alt="LangChain" />
  <img src="https://img.shields.io/badge/Mongoose-880000?style=flat-square&logo=mongoose&logoColor=white" alt="Mongoose" />
  <img src="https://img.shields.io/badge/PDFKit-E34F26?style=flat-square" alt="PDFKit" />
  <img src="https://img.shields.io/badge/PptxGenJS-D24726?style=flat-square" alt="PptxGenJS" />
  <img src="https://img.shields.io/badge/Multer-4B5563?style=flat-square" alt="Multer" />
</p>

- **Node.js (ESM)** & **Express 5** — Gateway & 4 microservices
- **LangGraph** & **LangChain** — `StateGraph` multi-agent routing
- **Mongoose**, **express-http-proxy**, **Multer** (20 MB uploads)
- **PDFKit**, **PptxGenJS** & **pdf-parse** — Document generation & parsing

</td>
<td width="50%" valign="top">

### 🗄️ Databases & Infrastructure

<p>
  <img src="https://skillicons.dev/icons?i=mongodb,redis" alt="Databases" height="40" />
</p>
<p>
  <img src="https://img.shields.io/badge/Qdrant-DC244C?style=flat-square&logo=qdrant&logoColor=white" alt="Qdrant" />
</p>

- **MongoDB** — Users, guests, conversations, messages & payments
- **Redis (`ioredis`)** — Sessions, chat memory cache & rate limits
- **Qdrant Vector DB** *(optional)* — Required for PDF Q&A (RAG) embeddings

</td>
</tr>

<tr>
<td width="50%" valign="top">

### 🔌 AI Models & Integrations

<p>
  <img src="https://skillicons.dev/icons?i=firebase" alt="Firebase" height="40" />
</p>
<p>
  <img src="https://img.shields.io/badge/Groq-gpt--oss--120b-F55036?style=flat-square" alt="Groq" />
  <img src="https://img.shields.io/badge/OpenRouter-DeepSeek_Chat-6366F1?style=flat-square" alt="OpenRouter" />
  <img src="https://img.shields.io/badge/Google_Gemini-2.5_Flash-4285F4?style=flat-square&logo=googlegemini&logoColor=white" alt="Google Gemini" />
  <img src="https://img.shields.io/badge/Tavily_Search-0EA5E9?style=flat-square" alt="Tavily Search" />
  <img src="https://img.shields.io/badge/Pollinations_AI-EC4899?style=flat-square" alt="Pollinations AI" />
  <img src="https://img.shields.io/badge/Razorpay-0C2451?style=flat-square&logo=razorpay&logoColor=white" alt="Razorpay" />
</p>

- **Firebase Auth & Admin SDK** — Google OAuth & token verification
- **Groq** (`openai/gpt-oss-120b`) — Chat, routing, intent & doc JSON
- **OpenRouter** (`deepseek/deepseek-chat`) — Code & artifact generation
- **Google Gemini** (`2.5-flash` & `embedding-001`) — Vision & PDF RAG
- **Tavily Search** (web search), **Pollinations AI** (image gen) & **Razorpay** (payments)

</td>
<td width="50%" valign="top">

### ☁️ Deployment & DevOps

<p>
  <img src="https://skillicons.dev/icons?i=docker,aws,npm,git,github" alt="Deployment and DevOps" height="40" />
</p>

- **Docker** — Individual containers for Gateway & all 4 services (ports `8000`–`8004`)
- **Docker Compose** — Local Redis service (`6379`)
- **AWS S3** *(optional)* — Presigned storage for generated PDFs, PPTX & images
- **npm**, **Git** & **GitHub** — Package & source management *(no CI/CD workflows configured yet)*

</td>
</tr>
</table>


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
