# Backend / Firebase

O projeto não possui um servidor de aplicação para os dados: o cliente conversa **diretamente** com
o Firebase Firestore. Toda a lógica de persistência está em
[`src/services/firebase.ts`](../src/services/firebase.ts), consumida pelo hook `useLandscape`.

## Configuração

`firebase-applet-config.json` contém a configuração do app web (project ID, app ID, API key,
`authDomain`, `firestoreDatabaseId`, `storageBucket`, IDs de OAuth). É importado em
`services/firebase.ts` para inicializar o SDK:

```ts
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
```

Observação: o Firestore é instanciado com um **database ID nomeado**
(`firestoreDatabaseId`), não o banco `(default)`.

## Coleções

Ver o schema completo em [modelo-de-dados.md](./modelo-de-dados.md).

| Documento | Conteúdo |
|-----------|----------|
| `landscapes/default` | Estado completo do portal (`LandscapeData` + `updatedAt`). |
| `landscape_images/{imageId}` | `{ dataUrl }` — diagramas/imagens base64 offloaded. |

## Operações principais (`firebase.ts`)

- **`saveLandscapeData(data)`** — separa imagens `data:` para `landscape_images/*`, substitui os
  campos por referências `ref:<imageId>`, e grava o documento leve em `landscapes/default` com
  `serverTimestamp()`. Usa cache em memória (`lastSavedImages`) para pular regravações e valida o
  limite de ~1MB por imagem.
- **`fetchLandscapeData()`** — lê `landscapes/default` e retorna o `LandscapeData` (ou `null`).
- **`fetchImageByRef(refId)`** — resolve uma referência `ref:*`, buscando o `dataUrl` em
  `landscape_images/` (com cache).
- **`handleFirestoreError`** — normaliza erros em um objeto `{ error, operationType, path }` e os
  relança para tratamento no hook.

## Regras de segurança (`firestore.rules`)

Comportamento atual das regras:

- **Deny por padrão** para qualquer documento não explicitamente liberado.
- **`landscapes/default`**: `get` liberado publicamente; `write` permitido quando o payload passa
  em `isValidLandscape` (exige as chaves `settings`, `groups`, `categories`, `tools`, `tags` com os
  tipos corretos).
- **`landscape_images/{imageId}`**: `get` liberado publicamente; `write` permitido quando o payload
  contém o campo `dataUrl` (string).

As regras existem para permitir persistência compartilhada entre dispositivos sem um sistema de
autenticação de usuários finais; o controle de edição fica no cliente (ver seção Autenticação em
[arquitetura.md](./arquitetura.md)).

## Sincronização, fallback e cota (`useLandscape.ts`)

O hook implementa uma estratégia progressiva de persistência resiliente:

- **Espelho local:** toda alteração de `data` é gravada em `localStorage`
  (`boxinbox_landscape_fallback`) imediatamente.
- **Gravação em nuvem com debounce:** um `setTimeout` de 1s agenda a escrita no Firestore, **apenas
  se autenticado** (`boxinbox_auth === "true"`). Antes de gravar, compara com
  `lastSavedDataStringRef` e pula escritas redundantes.
- **Flags de estado:**
  - `boxinbox_has_unsynced_changes` — marca que há edições locais ainda não confirmadas na nuvem.
  - `dbError` — assume `quota-exceeded`, `unsynced-local-changes`, `write-error` ou `loading-error`
    conforme o cenário; a UI exibe um banner explicativo.
  - `isLocalFallback` / `isSyncing` — indicadores de estado exibidos no header.
- **Prioridade na carga:** se houver edições locais não sincronizadas, o fallback local é carregado
  **antes** de tentar a nuvem, evitando sobrescrever progresso do usuário.
- **Recuperação:** ao gravar com sucesso, as flags de erro/pendência são limpas e o fallback local
  é atualizado com a cópia saudável da nuvem.

Esse desenho garante que, mesmo com a cota gratuita do Firebase esgotada ou conexão instável, os
dados do usuário permaneçam salvos localmente e sejam reconciliados na próxima gravação bem-sucedida.
