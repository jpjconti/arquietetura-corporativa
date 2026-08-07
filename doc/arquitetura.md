# Arquitetura

## Panorama

A aplicação é uma **SPA React** que roda inteiramente no navegador e persiste seu estado num
**documento único do Firebase Firestore**. Não há um backend de aplicação próprio para os dados —
o cliente fala diretamente com o Firestore. Há dois pontos opcionais de IA: o SDK do **Gemini**
no frontend (enriquecimento de sistemas) e um **backend RAG em Python/FastAPI** para o chat.

```mermaid
flowchart TD
    subgraph Browser["Navegador (Cliente)"]
        UI["React SPA - App.tsx\n(view modes, sidebar, modais)"]
        Hook["useLandscape\n(estado central + CRUD)"]
        FB["services/firebase.ts"]
        AI["services/aiService.ts"]
        LS["localStorage\n(fallback + auth flag)"]
        UI <--> Hook
        Hook <--> FB
        Hook <--> LS
        UI --> AI
    end

    subgraph Cloud["Firebase"]
        Doc["landscapes/default\n(estado principal)"]
        Img["landscape_images/{id}\n(diagramas base64)"]
    end

    subgraph Google["Google AI"]
        Gemini["Gemini API"]
    end

    subgraph RAG["Backend RAG (opcional)"]
        Py["rag_backend.py (FastAPI)"]
    end

    FB <--> Doc
    FB <--> Img
    AI --> Gemini
    UI -->|"chat, se ragEndpoint\nconfigurado"| Py
    Py -->|Gemini / OpenAI| Gemini
```

## Camadas

1. **Apresentação (`App.tsx` + `src/components/`)**
   Componente raiz monolítico (~3.5k linhas) que gerencia header, sidebar de navegação, modais de
   CRUD e a troca entre view modes. Os componentes especializados (diagramas, charts, chat, export)
   ficam em `src/components/`.

2. **Estado e lógica de negócio (`src/hooks/useLandscape.ts`)**
   Hook central que expõe `data` (o `LandscapeData` completo) e todas as operações de CRUD
   (grupos, categorias, sistemas, tags, casos de uso, settings), além de import/export CSV/JSON,
   reset e refresh. Também orquestra a sincronização com a nuvem e o fallback local.

3. **Persistência (`src/services/firebase.ts`)**
   Encapsula leitura/escrita no Firestore e a estratégia de _offload_ de imagens pesadas.

4. **IA (`src/services/aiService.ts` + `rag_backend.py`)**
   `aiService.ts` chama o Gemini para gerar descrição/ícone de sistemas. O `rag_backend.py` é um
   servidor FastAPI opcional que responde ao chat RAG. Ver [rag-e-ia.md](./rag-e-ia.md).

## Fluxo de dados

### Carga inicial (`useLandscape` → `loadData`)

```mermaid
flowchart TD
    Start([App monta]) --> Check{"localStorage tem\nedições não sincronizadas?"}
    Check -->|Sim| Local["Carrega fallback local\n(dbError = unsynced-local-changes)"]
    Check -->|Não| Fetch["fetchLandscapeData()\nFirestore landscapes/default"]
    Fetch -->|Sucesso| Merge["Mescla com initialData\n+ atualiza fallback local"]
    Fetch -->|Erro/Cota| Local2["Carrega fallback local\n(dbError = quota-exceeded / loading-error)"]
    Merge --> Ready([isLoaded = true])
    Local --> Ready
    Local2 --> Ready
    Ready --> Lazy["Lazy-load do diagrama E2E\n(fetchImageByRef, se ref:e2e_main)"]
```

### Gravação (sincronização)

- Toda mudança em `data` dispara: (1) escrita imediata no `localStorage`; (2) um **debounce de 1s**
  que, **se o usuário estiver autenticado** (`boxinbox_auth === "true"`), chama `saveLandscapeData`.
- Antes de gravar, compara o estado atual com o último estado salvo (`lastSavedDataStringRef`) para
  **evitar escritas redundantes** (economia de cota).
- Falhas de escrita marcam `boxinbox_has_unsynced_changes` no `localStorage` e ativam `dbError`, de
  forma que a próxima carga priorize a cópia local para não perder progresso.

Detalhes de cota, regras e offload de imagens em [backend-firebase.md](./backend-firebase.md).

## Autenticação (client-side)

O login administrativo é validado no próprio `App.tsx` contra credenciais fixas
(`admin` / `boxinbox@123`) e persiste a flag `boxinbox_auth` no `localStorage`. Essa autenticação
serve apenas para **habilitar o modo de edição e a gravação na nuvem** no cliente. As regras do
Firestore (`firestore.rules`) permitem leitura e escrita públicas no documento `landscapes/default`,
validando apenas o formato do payload.

## Origem do projeto e ferramental de geração

O projeto foi gerado no **Google AI Studio** (ver `.env.example`, `metadata.json`,
`firebase-applet-config.json`). Dois scripts Node — `gen_builder.cjs` e `gen_renderer.cjs` —
**emitem** os arquivos `src/components/C4DiagramBuilder.tsx` e `C4DiagramRenderer.tsx` a partir de
strings de código. São ferramental legado: ao editar esses componentes, esteja ciente de que rodar
os geradores sobrescreve os `.tsx`.
