# Documentação — Portal de Arquitetura de Referência (BoxInBox)

Documentação técnica do projeto, refletindo o estado atual do código. Para orientações rápidas de
desenvolvimento, veja também o [`CLAUDE.md`](../CLAUDE.md) na raiz.

## Índice

| Documento | Conteúdo |
|-----------|----------|
| [visao-geral.md](./visao-geral.md) | O que é o produto, público-alvo, funcionalidades e modos de visualização |
| [arquitetura.md](./arquitetura.md) | Arquitetura do sistema, fluxo de dados e ciclo de carga/sincronização |
| [modelo-de-dados.md](./modelo-de-dados.md) | Entidades, relacionamentos e schema do Firestore |
| [frontend.md](./frontend.md) | Mapa de componentes, view modes, estado e padrões de UI |
| [backend-firebase.md](./backend-firebase.md) | Persistência Firebase, regras, fallback e cota |
| [rag-e-ia.md](./rag-e-ia.md) | Integração com Gemini e backend RAG em Python |
| [setup-e-execucao.md](./setup-e-execucao.md) | Pré-requisitos, variáveis, scripts e execução |

## Resumo do projeto

**BoxInBox** é um portal web (SPA React) que funciona como um _landscape_ de arquitetura corporativa:
cataloga sistemas em uma hierarquia navegável, associa classificações e casos de uso, e produz
diagramas e relatórios exportáveis. A persistência é feita no Firebase Firestore, com um assistente
de chat RAG opcional para consultar a arquitetura em linguagem natural.

- **Frontend:** React 19, TypeScript, Vite, TailwindCSS
- **Persistência:** Firebase Firestore + fallback em `localStorage`
- **IA:** Google Gemini (`@google/genai`) e backend RAG FastAPI opcional
- **Estado atual:** aplicação funcional; dados iniciais vazios (exceto tags padrão); documentação
  criada nesta base para suportar a evolução de novas features.
