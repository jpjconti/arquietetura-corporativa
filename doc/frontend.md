# Frontend

## Estrutura

```
src/
├── main.tsx                # bootstrap: createRoot + <App/>
├── App.tsx                 # componente raiz (~3.5k linhas)
├── index.css               # estilos globais / Tailwind
├── types.ts                # modelo de dados
├── hooks/
│   └── useLandscape.ts     # estado central e CRUD
├── services/
│   ├── firebase.ts         # persistência
│   └── aiService.ts        # Gemini
├── data/
│   └── initialData.ts      # estado semente
├── lib/
│   └── utils.ts            # cn()
└── components/             # componentes de visualização
```

## `App.tsx` — componente raiz

Concentra a orquestração da UI. Principais responsabilidades:

- **Layout:** header (busca, status de sync, login/logout, toggle do chat RAG), sidebar de
  navegação (macro-camadas, casos de uso, tags) e área principal.
- **View modes:** controla `viewMode` (`e2e | landscape | editor | documentation | tag | usecases`)
  e renderiza a visão correspondente.
- **Estado de UI:** grupos colapsados/expandidos, categorias expandidas, filtros por busca e por
  tags ativas, item selecionado, submodos de visualização por grupo
  (`componentes | sankey | heatmap | architecture`) e por categoria (`table | sankey`).
- **Modais de CRUD:** ferramenta, categoria, grupo, tag, configurações — abrindo formulários que
  chamam as funções do `useLandscape`.
- **Autenticação:** formulário de login (`handleLogin`/`handleLogout`) que gerencia
  `boxinbox_auth` e habilita o modo `editor`.
- **Enriquecimento por IA:** ao criar/editar um sistema, botões acionam `generateToolDetails` e
  `generateToolIcon` de `aiService.ts`.

### Funções auxiliares de derivação (memoizadas)

`filteredTools`, `visibleGroups`, `groupedMatchingData`, `matchingTools` etc. combinam busca
textual e filtros de tags para produzir as listas exibidas. Ao adicionar features de filtragem,
reutilize esses `useMemo` em vez de recomputar.

## Hook `useLandscape`

Fonte única de verdade do estado da aplicação. Retorna:

- `data`, `isLoaded`, `isSyncing`, `dbError`, `isLocalFallback`
- CRUD: `addTool/updateTool/deleteTool`, `addCategory/updateCategory/deleteCategory`,
  `addGroup/updateGroup/deleteGroup/moveGroup`, `addTag/updateTag/deleteTag`,
  `addUseCase/updateUseCase/deleteUseCase/moveUseCase`
- `updateSettings`, `importData`, `exportToCSV`, `importFromCSV`, `resetData`, `refreshData`,
  `setImageDataUrl`

Detalhes de sincronização em [arquitetura.md](./arquitetura.md) e
[backend-firebase.md](./backend-firebase.md).

## Componentes (`src/components/`)

| Componente | Papel |
|------------|-------|
| `C4DiagramBuilder.tsx` | Editor interativo de diagramas C4 (blocos + conexões, zoom, drag). **Gerado** por `gen_builder.cjs`. |
| `C4DiagramRenderer.tsx` | Renderização read-only de diagramas C4. **Gerado** por `gen_renderer.cjs`. |
| `E2EArchitectureView.tsx` | Visão da arquitetura end-to-end. |
| `GroupArchitectureViewer.tsx` | Visão de arquitetura por grupo. |
| `GroupComponents.tsx` | Lista/cards de sistemas de um grupo. |
| `SankeyChart.tsx` / `GroupSankeyChart.tsx` | Diagramas de fluxo Sankey. |
| `GroupHeatmap.tsx` | Mapa de calor por grupo. |
| `MermaidViewer.tsx` | Renderiza código Mermaid. |
| `UseCaseViewer.tsx` | Exibe um caso de uso (descrição + diagrama). |
| `DocumentationView.tsx` | Visão de documentação consolidada. |
| `ImageUploader.tsx` | Upload/definição de imagem de diagrama. |
| `ExportButton.tsx` | Exporta um elemento do DOM como PNG/PDF (html2canvas + jsPDF). |
| `RagChatPanel.tsx` | Painel de chat RAG (ver [rag-e-ia.md](./rag-e-ia.md)). |

### Componentes C4 gerados

`C4DiagramBuilder.tsx` e `C4DiagramRenderer.tsx` são **produzidos** pelos scripts
`gen_builder.cjs` / `gen_renderer.cjs`, que carregam o código como string e o escrevem em disco via
`fs`. Os tipos `C4Block` e `C4Connection` são exportados de `C4DiagramBuilder.tsx` e reaproveitados
pelo renderer. **Ao alterar esses componentes**, edite o `.tsx` diretamente ou o script gerador —
sabendo que reexecutar o gerador sobrescreve o arquivo.

## Padrões de UI

- **TailwindCSS 4** (utility-first inline), integrado via `@tailwindcss/vite`. Use `cn()` de
  `src/lib/utils.ts` (`clsx` + `tailwind-merge`) para classes condicionais.
- **Ícones:** `lucide-react`.
- **Animações:** `motion/react` — `motion.*` e `AnimatePresence` para transições de views e
  colapsos de sidebar.
- **Responsividade:** breakpoints `sm/md/lg`; sidebar vira drawer com backdrop em telas pequenas.
- **Idioma:** todos os textos de UI em **português (pt-BR)**.
- **Export visual:** para tornar uma seção exportável, envolva-a com um `id` e use `ExportButton`
  apontando para esse `elementId`.
