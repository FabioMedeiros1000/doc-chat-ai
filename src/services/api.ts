// API Configuration - Centralized backend URLs
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// VITE_API_BASE_URL pode ser absoluto (http://localhost:8000) ou relativo ("/api", como no Docker).
// `new URL` sozinho lança "Invalid URL" no relativo, então ele recebe a origem da página como base
// (a base é ignorada quando o endereço já é absoluto).
function buildUrl(path: string): URL {
  return new URL(path, window.location.origin);
}

export const API_ENDPOINTS = {
  upload: `${API_BASE_URL}/upload`,
  chatStream: `${API_BASE_URL}/chat/stream`,
  chatHistory: `${API_BASE_URL}/chat/history`,
  files: `${API_BASE_URL}/files`,
} as const;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export type FileMeta = {
  id?: string;
  job_id?: string;
  name: string;
  status?: 'uploading' | 'queued' | 'processing' | 'ready' | 'failed';
  error_message?: string;
  size?: number;
  uploadedAt?: string;
  embedding_model?: string;
  compatible?: boolean;
  recommend_reupload?: boolean;
};

export type ChatMessageRole = 'user' | 'assistant' | 'ai';
export type ChatMessageStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type ChatHistoryItem = {
  id: number;
  role: ChatMessageRole;
  content: string;
  status?: ChatMessageStatus | string;
  created_at: string;
};

export type DeleteChatHistoryResponse = {
  success: boolean;
  message: string;
  deleted_count: number;
  user_hash: string;
};

export type LLMSettings = {
  provider: string;
  apiKey: string;
  chatModel: string;
  embeddingModel: string;
};

export type LLMProvider = {
  id: string;
  label: string;
  chat_models: string[];
  embedding_models: string[];
};

export type LLMProvidersResponse = {
  default_provider: string;
  providers: LLMProvider[];
};

export type ApiRequestOptions = {
  llm?: LLMSettings | null;
  documentIds?: string[];
};

export async function listProviders(): Promise<LLMProvidersResponse> {
  const response = await fetch(`${API_BASE_URL}/providers`);

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response, 'Failed to load providers'), response.status);
  }

  return response.json();
}

const ISO_TZ_SUFFIX_REGEX = /(Z|[+\-]\d{2}:\d{2})$/i;

export function parseApiUtcDate(value: string): Date {
  const normalized = value.trim();
  if (!normalized) {
    return new Date(NaN);
  }

  const withTimezone = ISO_TZ_SUFFIX_REGEX.test(normalized)
    ? normalized
    : `${normalized}Z`;
  return new Date(withTimezone);
}

async function extractErrorMessage(response: Response, fallbackMessage: string): Promise<string> {
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const data = await response.json().catch(() => null);
    if (data?.detail) return String(data.detail);
    if (data?.message) return String(data.message);
    if (typeof data?.error === 'string') return data.error;
  }

  const text = await response.text().catch(() => '');
  return text || fallbackMessage;
}

function buildOptionalHeaders(options?: ApiRequestOptions): HeadersInit | undefined {
  const llm = options?.llm;
  if (!llm?.apiKey) return undefined;

  return {
    'X-LLM-Provider': llm.provider,
    'X-LLM-API-Key': llm.apiKey,
    'X-LLM-Chat-Model': llm.chatModel,
    'X-LLM-Embedding-Model': llm.embeddingModel,
  };
}

// Upload file to backend
export async function uploadFile(
  file: File,
  userHash: string,
  options?: ApiRequestOptions
): Promise<{ success: boolean; message: string; job_id?: string; status?: 'queued' | 'processing' | 'ready' | 'failed' }> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('userHash', userHash);

  const response = await fetch(API_ENDPOINTS.upload, {
    method: 'POST',
    headers: buildOptionalHeaders(options),
    body: formData,
  });

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response, 'Failed to upload file'), response.status);
  }

  return response.json();
}

// List uploaded files for the current user
export async function listFiles(userHash?: string, options?: ApiRequestOptions): Promise<FileMeta[]> {
  const url = buildUrl(API_ENDPOINTS.files);
  if (userHash) url.searchParams.set('userHash', userHash);

  // A selecao define quais documentos sao compativeis com o modelo atual
  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: buildOptionalHeaders(options),
  });

  if (!response.ok) {
    const message = await extractErrorMessage(response, 'Failed to list files');

    if (message.toLowerCase().includes('no files found')) {
      return [];
    }

    throw new ApiError(message, response.status);
  }

  return response.json();
}

export async function getChatHistory(userHash: string): Promise<ChatHistoryItem[]> {
  const url = buildUrl(API_ENDPOINTS.chatHistory);
  url.searchParams.set('userHash', userHash);

  const response = await fetch(url.toString(), {
    method: 'GET',
  });

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response, 'Failed to load chat history'), response.status);
  }

  return response.json();
}

export async function deleteChatHistory(userHash: string): Promise<DeleteChatHistoryResponse> {
  const url = buildUrl(API_ENDPOINTS.chatHistory);
  url.searchParams.set('userHash', userHash);

  const response = await fetch(url.toString(), {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response, 'Failed to delete chat history'), response.status);
  }

  return response.json();
}

export type ChatStage = 'routing' | 'searching' | 'analyzing' | 'searching_again' | 'writing';

export type ChatProgress = {
  stage: ChatStage;
  documents: string[];
};

export type ChatStreamHandlers = {
  // Um status novo descarta o texto parcial ja recebido
  onStatus: (progress: ChatProgress) => void;
  onToken: (text: string) => void;
};

function parseServerEvent(block: string): { event: string; data: string } {
  let event = 'message';
  const data: string[] = [];

  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).trim());
  }

  // O backend manda o JSON de cada evento numa linha so
  return { event, data: data.join('') };
}

// Envia a pergunta e acompanha a resposta por Server-Sent Events.
// EventSource nao serve: so faz GET e nao envia os headers da chave propria
export async function streamChatMessage(
  question: string,
  userHash: string,
  handlers: ChatStreamHandlers,
  options?: ApiRequestOptions
): Promise<{ answer: string }> {
  const documentIds = options?.documentIds?.filter((item) => item && item.trim()) ?? [];
  const payload: { question: string; userHash: string; documentIds?: string[] } = {
    question,
    userHash,
  };
  if (documentIds.length > 0) {
    payload.documentIds = documentIds;
  }

  const response = await fetch(API_ENDPOINTS.chatStream, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildOptionalHeaders(options),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok || !response.body) {
    throw new ApiError(await extractErrorMessage(response, 'Failed to get response'), response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split(/\r?\n\r?\n/);
    // O ultimo pedaco pode estar incompleto
    buffer = blocks.pop() ?? '';

    for (const block of blocks) {
      const { event, data } = parseServerEvent(block);
      if (!data) continue;
      const body = JSON.parse(data);

      if (event === 'status') handlers.onStatus(body);
      else if (event === 'token') handlers.onToken(body.text);
      else if (event === 'error') throw new ApiError(body.detail, body.status);
      else if (event === 'done') return body;
    }
  }

  throw new ApiError('A conexão caiu antes do fim da resposta. Recarregue a página para ver o histórico.', 0);
}


// Gera vetores do documento com o modelo de embedding atual
export async function reindexFile(
  fileId: string,
  userHash: string,
  options?: ApiRequestOptions
): Promise<{ success: boolean; message: string }> {
  const url = buildUrl(`${API_BASE_URL}/files/${encodeURIComponent(fileId)}/reindex`);
  url.searchParams.set('userHash', userHash);

  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: buildOptionalHeaders(options),
  });

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response, 'Failed to reindex file'), response.status);
  }

  return response.json();
}

// Delete file for the current user
export async function deleteFile(fileId: string, userHash: string): Promise<{ success: boolean; message: string; content_hash?: string }> {
  const url = buildUrl(`${API_BASE_URL}/files/${encodeURIComponent(fileId)}`);
  if (userHash) url.searchParams.set('userHash', userHash);

  const response = await fetch(url.toString(), {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response, 'Failed to delete file'), response.status);
  }

  return response.json();
}
