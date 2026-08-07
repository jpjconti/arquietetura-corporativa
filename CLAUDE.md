# CLAUDE.md

Orientações para o Claude Code (e para a equipe) trabalhar neste repositório. Documentação
detalhada em [`/doc`](./doc/README.md).

## Visão geral

**BoxInBox / Portal de Arquitetura de Referência** é um portal web estilo _landscape_ (inspirado
no CNCF Landscape) para mapear, visualizar e documentar a arquitetura de sistemas corporativos/
telecom. Organiza sistemas em uma hierarquia `Grupo → Categoria → Sistema (Tool)`, com diagramas
(C4, Sankey, Heatmap, Mermaid), classificações por Tags, Casos de Uso e um assistente de chat RAG.
O projeto foi originalmente gerado no Google AI Studio.

## Stack

- **Frontend:** React 19 + TypeScript 5.8 + Vite 6 + TailwindCSS 4
- **Persistência:** Firebase Firestore (documento único + offload de imagens)
- **IA:** `@google/genai` (Gemini) no frontend; backend RAG opcional em Python/FastAPI
- **Libs de UI:** `lucide-react` (ícones), `motion/react` (animações), `mermaid`,
  `html2canvas`/`html2canvas-pro` + `jspdf` (export PNG/PDF), `file-saver`

## Comandos

```bash
npm install            # instalar dependências
npm run dev            # Vite dev server em http://localhost:3000
npm run build          # build de produção (dist/)
npm run preview        # servir o build
npm run lint           # checagem de tipos (tsc --noEmit)
npm run clean          # remover dist/

# Backend RAG opcional (Python)
pip install fastapi uvicorn pydantic requests google-genai openai
uvicorn rag_backend:app --reload --host 0.0.0.0 --port 8000
```

> Variável de ambiente `GEMINI_API_KEY` (ver `.env.example`) é injetada em `process.env` via
> `vite.config.ts`. O backend RAG lê `GEMINI_API_KEY` ou `OPENAI_API_KEY` do ambiente.

## Estrutura e arquivos-chave

```
├── src/
│   ├── App.tsx                 # SPA principal (~3.5k linhas): header, sidebar, view modes, modais
│   ├── main.tsx                # bootstrap React
│   ├── types.ts                # modelo de dados (Tool, Category, Group, Tag, UseCase, Settings)
│   ├── hooks/useLandscape.ts   # estado central + CRUD + sync Firebase + fallback localStorage
│   ├── services/
│   │   ├── firebase.ts         # save/fetch Firestore + offload de imagens (ref:*)
│   │   └── aiService.ts        # Gemini: gera descrição e ícone de sistemas
│   ├── data/initialData.ts     # estado inicial (tags padrão, listas vazias)
│   ├── lib/utils.ts            # cn() — clsx + tailwind-merge
│   └── components/             # C4 Builder/Renderer, Sankey, Heatmap, Mermaid, Export, RAG chat...
├── rag_backend.py              # backend RAG FastAPI (Gemini/OpenAI/fallback local)
├── firestore.rules            # regras Firestore
├── firebase-applet-config.json # config do app Firebase (web)
├── firebase-blueprint.json    # schema declarativo das entidades/coleções
├── gen_builder.cjs / gen_renderer.cjs  # scripts que GERAM os componentes C4 (.tsx)
└── vite.config.ts / tsconfig.json
```

## Modelo de dados (resumo)

`LandscapeData` = `{ settings, groups[], categories[], tools[], tags[], useCases[] }`.

- **Group** → contém **Categories** → contêm **Tools** (os sistemas mapeados).
- **Tool** referencia `categoryId` e um array `tagIds`.
- **Tag** classifica sistemas (ex.: AS-IS, TO-BE, Legado, Core, Infra).
- **UseCase** documenta fluxos de negócio (com Mermaid/imagem).
- Persistido em `landscapes/default`; imagens pesadas (diagramas) vão para
  `landscape_images/{id}` e são referenciadas por `ref:<id>` no documento principal.

Detalhes em [`doc/modelo-de-dados.md`](./doc/modelo-de-dados.md).

## Convenções

- **Estilização:** TailwindCSS utility-first inline; usar `cn()` de `src/lib/utils.ts` para
  compor classes condicionais.
- **Ícones:** `lucide-react`. **Animações:** `motion/react` (`motion`, `AnimatePresence`).
- **Componentes** ficam em `src/components/`, um arquivo por componente, export nomeado.
- **Textos de UI em português (pt-BR)** — manter consistência ao adicionar features.
- Arquivos de código incluem cabeçalho de licença `SPDX-License-Identifier: Apache-2.0`.
- IDs gerados no cliente com prefixo + timestamp (`t_`, `c_`, `g_`, `tag_`, `uc_`).

## Notas operacionais (gotchas)

- **Sincronização:** `useLandscape` faz debounce de 1s e só grava no Firestore se o usuário
  estiver autenticado (flag `boxinbox_auth` no `localStorage`). Toda alteração também é salva em
  `localStorage` como fallback. Erros de cota do Firebase ativam modo cache local
  (`dbError`: `quota-exceeded` / `unsynced-local-changes` / `write-error`).
- **Autenticação:** login administrativo é client-side em `App.tsx` (`admin` / `boxinbox@123`),
  apenas para habilitar o modo de edição e gravação na nuvem. As regras em `firestore.rules`
  permitem leitura e escrita públicas em `landscapes/default` (com validação de forma).
- **Imagens:** nunca são embutidas inteiras no documento principal — são separadas para a coleção
  `landscape_images` e recarregadas de forma lazy (ver `fetchImageByRef`).
- **Componentes C4:** `C4DiagramBuilder.tsx` e `C4DiagramRenderer.tsx` são **gerados** por
  `gen_builder.cjs` / `gen_renderer.cjs`. Para editá-los de forma persistente, ajustar o script
  gerador ou o `.tsx` diretamente (ciente de que rodar o gerador sobrescreve o arquivo).
- **RAG:** sem endpoint configurado, o chat opera em modo local (mock). Com endpoint em
  Configurações do Projeto (`settings.ragEndpoint`), as perguntas vão para `rag_backend.py`.

## Documentação completa

Ver a pasta [`/doc`](./doc/README.md): visão geral, arquitetura, modelo de dados, frontend,
backend/Firebase, RAG/IA e setup.
