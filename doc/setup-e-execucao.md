# Setup e Execução

## Pré-requisitos

- **Node.js** 18+ (recomendado 20+) e **npm**
- **Python** 3.9+ (apenas se for usar o backend RAG)
- Acesso ao projeto Firebase (config já incluída em `firebase-applet-config.json`)

## Instalação

```bash
npm install
```

## Variáveis de ambiente

Copie `.env.example` para `.env` (ou `.env.local`) e preencha:

```bash
GEMINI_API_KEY="sua-chave-do-gemini"   # necessária para IA no frontend (aiService.ts)
APP_URL="http://localhost:3000"        # URL de hospedagem do app
```

- `GEMINI_API_KEY` é exposta ao frontend via `vite.config.ts`
  (`define: { 'process.env.GEMINI_API_KEY': ... }`).
- Arquivos `.env*` estão no `.gitignore` (exceto `.env.example`).

## Scripts npm (`package.json`)

| Script | Ação |
|--------|------|
| `npm run dev` | Inicia o Vite em `http://localhost:3000` (`--host 0.0.0.0`) |
| `npm run build` | Gera o build de produção em `dist/` |
| `npm run preview` | Serve o build de produção localmente |
| `npm run lint` | Checagem de tipos com `tsc --noEmit` |
| `npm run clean` | Remove `dist/` |

> Não há framework de testes configurado no momento. `npm run lint` (type-check) é a verificação
> estática disponível.

## Executando o app

```bash
npm run dev
# abrir http://localhost:3000
```

Para **editar dados** (e gravar na nuvem), faça login pelo ícone de login no header
(`admin` / `boxinbox@123`). Sem login, o portal é somente leitura e alterações não são sincronizadas.

## Backend RAG (opcional)

```bash
pip install fastapi uvicorn pydantic requests google-genai openai
export GEMINI_API_KEY="sua-chave"      # ou OPENAI_API_KEY; sem chave, usa fallback local
uvicorn rag_backend:app --reload --host 0.0.0.0 --port 8000
```

Depois, no portal → **Configurações do Projeto** → definir:
- Endpoint RAG: `http://localhost:8000/api/chat`
- Headers (opcional): `{ "X-API-Key": "..." }`

Ver [rag-e-ia.md](./rag-e-ia.md) para o contrato completo.

## Arquivos de configuração

| Arquivo | Papel |
|---------|-------|
| `vite.config.ts` | Plugins (React, Tailwind), alias `@`, injeção de `GEMINI_API_KEY`, HMR |
| `tsconfig.json` | Target ES2022, JSX react-jsx, `noEmit`, alias `@/*` |
| `firebase-applet-config.json` | Config do app Firebase (web) |
| `firebase-blueprint.json` | Schema declarativo das entidades/coleções |
| `firestore.rules` | Regras de acesso do Firestore |
| `metadata.json` | Metadados do applet (nome, descrição, permissões) |
| `gen_builder.cjs` / `gen_renderer.cjs` | Scripts que geram os componentes C4 (`node gen_builder.cjs`) |

## Deploy

O build (`npm run build`) produz artefatos estáticos em `dist/`, hospedáveis em qualquer servidor
estático (o projeto foi concebido para Cloud Run via Google AI Studio — ver `APP_URL` em
`.env.example`). O Firestore e suas regras (`firestore.rules`) são gerenciados no console/projeto
Firebase correspondente.
