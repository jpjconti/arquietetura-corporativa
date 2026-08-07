# RAG e IA

O projeto tem duas integrações de IA independentes: **enriquecimento de sistemas** (Gemini, no
frontend) e **chat RAG** sobre a arquitetura (frontend + backend Python opcional).

## 1. Enriquecimento de sistemas — `src/services/aiService.ts`

Usa o SDK `@google/genai` (Gemini) diretamente no navegador, com a chave em
`process.env.GEMINI_API_KEY` (injetada por `vite.config.ts`).

| Função | Modelo | Retorno |
|--------|--------|---------|
| `generateToolDetails(toolName)` | `gemini-3-flash-preview` | JSON `{ description, website }` (resposta estruturada via `responseSchema`) |
| `generateToolIcon(toolName)` | `gemini-2.5-flash-image` | `data:` URL (PNG base64) do ícone gerado |

Ambas lançam erro se `GEMINI_API_KEY` não estiver configurada e retornam `null` em caso de falha.
São acionadas nos modais de criação/edição de sistema em `App.tsx`.

## 2. Chat RAG — `RagChatPanel.tsx` + `rag_backend.py`

### Frontend (`src/components/RagChatPanel.tsx`)

Painel de chat que envia a pergunta do usuário **junto com todo o contexto do portal** (settings,
grupos, categorias, sistemas, tags, casos de uso). Detecta o modo automaticamente:

- **`local`** — sem endpoint configurado: opera em modo simulação/local.
- **`custom_endpoint`** — quando `settings.ragEndpoint` está definido (nas Configurações do
  Projeto): envia `POST` para o endpoint, opcionalmente com `settings.ragHeaders` (JSON).

Oferece chips de sugestão (resumo geral, sistemas por grupos, análise de tags, casos de uso).

### Backend (`rag_backend.py`) — FastAPI, opcional e agnóstico

Servidor Python que recebe as perguntas e injeta o contexto do portal como conhecimento (RAG).

**Execução:**

```bash
pip install fastapi uvicorn pydantic requests google-genai openai
uvicorn rag_backend:app --reload --host 0.0.0.0 --port 8000
```

No portal, configure em **Configurações do Projeto**:
- Endpoint RAG: `http://localhost:8000/api/chat`
- Headers customizados (opcional): `{ "X-API-Key": "sua-chave-secreta" }`

**Endpoints:**

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/` | Health check (`{ status: "online", ... }`) |
| `POST` | `/api/chat` | Processa a pergunta com contexto RAG |

**Contrato de `/api/chat`:**

```jsonc
// Request (ChatRequest)
{
  "message": "string",
  "history": [{ "role": "user|assistant", "content": "string" }],
  "context": { "settings": {}, "groups": [], "categories": [],
               "tools": [], "tags": [], "useCases": [] }
}

// Response (ChatResponse)
{
  "response": "string (markdown)",
  "strategy": "gemini-2.5-flash-rag | gpt-4o-mini-rag | local-fallback-simulation"
}
```

**Estratégia de resposta (ordem de precedência):**

1. **`perform_simple_semantic_rag`** filtra o contexto: seleciona sistemas e casos de uso cujo
   nome/descrição casam com a query (ou um resumo geral, se genérica) e monta um bloco de
   conhecimento (Knowledge Base) em texto.
2. Se `GEMINI_API_KEY` estiver no ambiente → chama **`gemini-2.5-flash`** (SDK `google-genai`,
   `temperature=0.3`) com uma _system instruction_ que restringe respostas ao contexto fornecido.
3. Senão, se `OPENAI_API_KEY` estiver no ambiente → chama **`gpt-4o-mini`** (SDK `openai`).
4. Senão → **fallback local**: retorna uma resposta simulada em markdown mostrando o contexto
   filtrado (útil para desenvolvimento sem credenciais).

**CORS:** liberado para todas as origens (`allow_origins=["*"]`), adequado a desenvolvimento local.

> O backend é **agnóstico**: recebe todo o contexto do portal a cada requisição, então não mantém
> índice/estado próprio. É possível trocar o LLM ou apontar `ragEndpoint` para outra implementação
> que respeite o mesmo contrato.
