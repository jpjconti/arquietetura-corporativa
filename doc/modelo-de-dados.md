# Modelo de Dados

As definições canônicas ficam em [`src/types.ts`](../src/types.ts). O schema declarativo
correspondente (entidades e coleções) está em [`firebase-blueprint.json`](../firebase-blueprint.json).

## Entidades e relacionamentos

```mermaid
erDiagram
    LandscapeData ||--|| LandscapeSettings : settings
    LandscapeData ||--o{ Group : groups
    LandscapeData ||--o{ Category : categories
    LandscapeData ||--o{ Tool : tools
    LandscapeData ||--o{ Tag : tags
    LandscapeData ||--o{ UseCase : useCases

    Group ||--o{ Category : "groupId"
    Category ||--o{ Tool : "categoryId"
    Tool }o--o{ Tag : "tagIds[]"
```

- **Group** (macro-camada) agrupa **Categories**.
- **Category** pertence a um Group (`groupId`) e agrupa **Tools**.
- **Tool** (sistema mapeado) pertence a uma Category (`categoryId`) e referencia várias **Tags**
  (`tagIds[]`).
- **Tag** classifica sistemas transversalmente.
- **UseCase** é independente da hierarquia (documenta fluxos de negócio).

## Definições (TypeScript)

```ts
interface Tool {
  id: string;
  name: string;
  logoUrl?: string;
  description: string;
  website?: string;
  stars?: number;
  isCustomLogo?: boolean;
  categoryId: string;
  tagIds?: string[];
}

interface Tag {
  id: string;
  name: string;
  color?: string;        // classe Tailwind, ex.: "bg-indigo-600"
}

interface Category {
  id: string;
  title: string;
  description?: string;
  groupId: string;
  size?: 1 | 2 | 3;      // peso/tamanho no layout
}

interface Group {
  id: string;
  title: string;
  description?: string;
  size?: 1 | 2 | 3;
  mermaidCode?: string;  // diagrama do grupo
  imageUrl?: string;     // imagem do diagrama (data: URL ou ref:group_<id>)
}

interface UseCase {
  id: string;
  title: string;
  description?: string;
  mermaidCode?: string;
  imageUrl?: string;     // data: URL ou ref:usecase_<id>
}

interface LandscapeSettings {
  projectName: string;
  projectDescription?: string;
  version?: string;
  themeColor?: string;      // classe Tailwind
  e2eMermaid?: string;
  e2eDiagramJson?: string;  // estado JSON do diagrama C4 E2E
  e2eImageUrl?: string;     // data: URL ou ref:e2e_main
  lastUpdated?: string;
  internalStatus?: string;
  ragEndpoint?: string;     // URL do backend RAG
  ragHeaders?: string;      // headers HTTP em JSON
  ragEnabled?: boolean;
}

interface LandscapeData {
  settings: LandscapeSettings;
  groups: Group[];
  categories: Category[];
  tools: Tool[];
  tags: Tag[];
  useCases?: UseCase[];
}
```

## Convenções de ID

IDs são gerados no cliente em `useLandscape.ts`, combinando prefixo + timestamp:

| Entidade | Prefixo | Exemplo |
|----------|---------|---------|
| Tool | `t_` | `t_1717000000000` |
| Category | `c_` | `c_1717000000000` |
| Group | `g_` | `g_1717000000000` |
| Tag | `tag_` | `tag_1` (padrão) / `tag_1717000000000` |
| UseCase | `uc_` | `uc_1717000000000` |

Ao importar via CSV, um sufixo com o índice da linha é adicionado para evitar colisões
(`g_<ts>_<i>`).

## Estado inicial

`src/data/initialData.ts` define o estado semente: listas vazias de `groups`, `categories`,
`tools`, `useCases`, e 6 tags padrão (Fixa, Móvel, Transp., Core, Infra, Plataf.). Settings padrão:
`projectName: "Custom Landscape"`, `version: "1.3.0"`, `themeColor: "bg-indigo-600"`,
`internalStatus: "Homologado"`.

## Persistência no Firestore

| Coleção/Documento | Schema | Conteúdo |
|-------------------|--------|----------|
| `landscapes/default` | `LandscapeState` | Estado completo (`settings`, `groups`, `categories`, `tools`, `tags`, `useCases`, `updatedAt`) |
| `landscape_images/{imageId}` | `LandscapeImage` | `{ dataUrl }` — diagramas/imagens em base64 |

### Estratégia de offload de imagens

O Firestore limita cada documento a ~1MB. Para não estourar esse limite, imagens de diagramas
(E2E, por grupo e por caso de uso) **não** são gravadas dentro de `landscapes/default`. Em vez disso
(`src/services/firebase.ts`):

1. Ao salvar, cada `imageUrl`/`e2eImageUrl` que começa com `data:` é extraído e gravado num
   documento próprio em `landscape_images/` com um ID determinístico:
   - `e2e_main` — diagrama principal E2E
   - `group_<groupId>` — diagrama de um grupo
   - `usecase_<useCaseId>` — diagrama de um caso de uso
2. No documento principal, o campo passa a guardar uma **referência** `ref:<imageId>`.
3. Um cache em memória (`lastSavedImages`) evita regravar imagens inalteradas.
4. Imagens acima de ~1MB são rejeitadas (log de erro) preservando a referência existente.
5. Na leitura, `fetchImageByRef` recarrega o conteúdo sob demanda (lazy) e o injeta no estado via
   `setImageDataUrl` (ver o `useEffect` de lazy-load do E2E em `useLandscape.ts`).

## Import/Export

- **Export CSV** (`exportToCSV`): colunas `Group, Group Description, Group Size, Category,
  Category Description, Category Size, Tool Name, Website, Description, Tags`.
- **Import CSV** (`importFromCSV`): parser que detecta delimitador (`,` ou `;`), suporta formatos
  com 6, 8 ou 10 colunas, faz upsert de grupos/categorias/sistemas e mapeia tags por nome.
- **Export/Import JSON**: serialização direta do `LandscapeData`.
