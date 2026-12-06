# Doc Chat AI — frontend

Interface do **Doc Chat AI**, um chat com RAG sobre documentos enviados pela pessoa (PDF, DOCX e TXT). Ela envia
os arquivos, acompanha a indexação, escolhe quais documentos entram na conversa e recebe as respostas aos poucos,
com as etapas do processamento (buscando, analisando, escrevendo).

O backend (FastAPI, Celery, Agno, MySQL, Qdrant, Redis) fica em
[doc-chat-ai-backend](https://github.com/FabioMedeiros1000/doc-chat-ai-backend), que também traz o
`docker compose` para subir tudo de uma vez.

## Rodar o projeto completo

O jeito mais simples é pelo repositório do backend, sem instalar Node nem Python:

```bash
# os dois repositórios lado a lado
git clone https://github.com/FabioMedeiros1000/doc-chat-ai-backend.git
git clone https://github.com/FabioMedeiros1000/doc-chat-ai.git
cd doc-chat-ai-backend
docker compose up --build
# abra http://localhost:8080 e informe a sua chave do Gemini no cartão "Chave de API"
```

Neste modo o `Dockerfile` e o `nginx.conf` deste repositório compilam o site e o servem junto com a API, na mesma
origem (`/api`).

## Desenvolver só o frontend

Requisitos: Node.js 22 (ou mais novo) e o backend rodando em `http://localhost:8000` (veja o
[guia de desenvolvimento](https://github.com/FabioMedeiros1000/doc-chat-ai-backend/blob/main/docs/desenvolvimento.md)).

```bash
cp .env.example .env     # Windows: Copy-Item .env.example .env
npm install
npm run dev              # http://localhost:8080
```

Abra `http://localhost:8080` (**não** `127.0.0.1`): o CORS do backend em desenvolvimento só aceita `localhost`.

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento com recarga automática |
| `npm run build` | build de produção em `dist/` |
| `npm run lint` | ESLint |
| `npx tsc --noEmit -p tsconfig.app.json` | checagem de tipos |

### Variável de ambiente

| Variável | Exemplo | Para que serve |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8000` | endereço da API. É gravado no código **na hora do build**; no Docker vale `/api` |

## Como a tela conversa com a API

- **Chave de API:** a pessoa escolhe o provedor (Gemini, OpenRouter ou OpenAI) e os modelos e informa a própria
  chave. Ela fica em `sessionStorage` (some ao fechar a aba) e vai nos headers `X-LLM-Provider`,
  `X-LLM-API-Key`, `X-LLM-Chat-Model` e `X-LLM-Embedding-Model`.
- **Identificação:** não há login. Um `userHash` aleatório é criado e guardado em `localStorage`; ele separa os
  documentos e o histórico de cada navegador.
- **Upload e status:** os arquivos entram numa fila no servidor. A lista de documentos consulta a API a cada 3
  segundos enquanto houver algo em processamento.
- **Documentos incompatíveis:** se o modelo de embedding escolhido mudou, documentos indexados com outro modelo
  ficam marcados como "Modelo antigo" e saem da busca até serem reindexados (botão **Reindexar**).
- **Chat em streaming:** `POST /chat/stream` devolve *Server-Sent Events* (`status`, `token`, `done`, `error`),
  lidos com `fetch`. O cliente está em `src/services/api.ts`.

## Estrutura

```text
src/
  pages/Index.tsx            página única: chave, upload, documentos e chat
  components/
    ApiKeySettings.tsx       provedor, modelos e chave da pessoa
    UploadSection.tsx        área de envio
    FileUpload.tsx           seleção e envio dos arquivos
    UploadedFiles.tsx        lista de documentos (seleção, exclusão, reindexação)
    Chat.tsx, Message.tsx    conversa com rolagem interna e streaming
    ui/                      componentes do shadcn/ui
  hooks/use-llm-settings.tsx escolha de provedor e chave (sessionStorage)
  services/api.ts            cliente da API (REST e SSE)
  types/                     tipos compartilhados
Dockerfile, nginx.conf       build do site e proxy de /api (usados pelo docker compose do backend)
```

## Tecnologias

Vite, React, TypeScript, Tailwind CSS, shadcn/ui, React Query e React Router.

## Origem

O projeto começou no [Lovable](https://lovable.dev) e segue sendo editado no repositório. Como o Lovable
sincroniza com este repositório, **mudanças feitas aqui aparecem lá**.
