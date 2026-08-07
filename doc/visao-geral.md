# Visão Geral

## O que é

O **Portal de Arquitetura de Referência** (codinome **BoxInBox**) é uma aplicação de página única
(SPA) que serve como um _landscape_ interativo da arquitetura de sistemas de uma organização —
inspirado no formato do [CNCF Landscape](https://landscape.cncf.io/). Ele permite catalogar
sistemas, organizá-los em camadas, classificá-los, relacioná-los a casos de uso de negócio e
gerar visualizações e relatórios.

O `metadata.json` descreve o produto como _"A fully customizable landscape portal inspired by CNCF,
now with persistent server-side storage for data survival across different computers."_

## Público-alvo

- **Arquitetos de software / corporativos** — mapeiam e mantêm o panorama de sistemas.
- **Gerentes de produto e engenharia** — consultam dependências, camadas e casos de uso.
- **Times de desenvolvimento** — usam como referência de "onde cada sistema vive" na malha.

O domínio dos textos e das diretrizes de governança sugere uso em contexto de **telecom**
(sistemas fixos/móveis, transporte, core, infraestrutura, plataformas).

## Principais funcionalidades

- **Catálogo hierárquico:** organização em `Grupos (macro-camadas) → Categorias → Sistemas`.
- **Classificação por Tags:** rótulos como AS-IS, TO-BE, Legado, Core, Infra, Plataforma, com
  diretrizes de governança associadas e relatório por tag.
- **Casos de Uso:** documentação de fluxos de negócio, cada um com diagrama Mermaid/imagem.
- **Diagramas:** construtor e renderizador C4 (blocos + conexões), gráficos Sankey, heatmaps,
  visualização Mermaid e diagrama E2E da arquitetura.
- **Assistente RAG:** chat que responde perguntas sobre a arquitetura usando os dados do portal
  como contexto (Gemini/OpenAI/backend próprio, ou simulação local).
- **Edição autenticada:** modo de edição protegido por login administrativo (client-side).
- **Import/Export:** JSON e CSV para os dados; PNG/PDF para diagramas e relatórios.
- **Enriquecimento por IA:** geração automática de descrição e ícone para novos sistemas (Gemini).
- **Persistência resiliente:** nuvem (Firestore) com fallback local automático em caso de falha/cota.

## Modos de visualização (view modes)

A aplicação alterna entre modos controlados por estado em `App.tsx` (`viewMode`):

| Modo | Descrição |
|------|-----------|
| `e2e` | Visão da **Arquitetura End-to-End** (diagrama geral). Modo padrão. |
| `landscape` | Navegação hierárquica por grupos, categorias e sistemas. |
| `editor` | Modo de edição (requer login) para gerenciar dados e diagramas. |
| `documentation` | Visão de documentação consolidada. |
| `tag` | Relatório detalhado de uma classificação/tag específica. |
| `usecases` | Visualização de um caso de uso selecionado. |

## Estado atual

A aplicação está **funcional**. O `initialData` (em `src/data/initialData.ts`) traz apenas as
_tags_ padrão e listas vazias de grupos, categorias, sistemas e casos de uso — os dados reais são
carregados do Firestore (`landscapes/default`) ou do fallback em `localStorage`. Esta documentação
foi criada como base para o desenvolvimento de **novas features**.
