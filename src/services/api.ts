// API Configuration - Centralized backend URLs
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const API_ENDPOINTS = {
  upload: `${API_BASE_URL}/upload`,
  chat: `${API_BASE_URL}/chat`,
  files: `${API_BASE_URL}/files`,
} as const;

export type FileMeta = {
  id?: string;
  job_id?: string;
  name: string;
  status?: 'uploading' | 'queued' | 'processing' | 'ready' | 'failed';
  error_message?: string;
  size?: number;
  uploadedAt?: string;
};

// Upload file to backend
export async function uploadFile(
  file: File,
  userHash: string
): Promise<{ success: boolean; message: string; job_id?: string; status?: 'queued' | 'processing' | 'ready' | 'failed' }> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('userHash', userHash);

  const response = await fetch(API_ENDPOINTS.upload, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    let message = 'Failed to upload file';
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const data = await response.json().catch(() => null);
      if (data?.detail) message = String(data.detail);
      else if (data?.message) message = String(data.message);
    } else {
      const error = await response.text();
      if (error) message = error;
    }

    throw new Error(message);
  }

  return response.json();
}

// List uploaded files for the current user
export async function listFiles(userHash?: string): Promise<FileMeta[]> {
  const url = new URL(API_ENDPOINTS.files);
  if (userHash) url.searchParams.set('userHash', userHash);

  const response = await fetch(url.toString(), {
    method: 'GET',
  });

  if (!response.ok) {
    let message = 'Failed to list files';
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const data = await response.json().catch(() => null);
      if (data?.detail) message = String(data.detail);
    } else {
      const text = await response.text();
      if (text) message = text;
    }

    if (message.toLowerCase().includes('no files found')) {
      return [];
    }

    throw new Error(message);
  }

  return response.json();
}

// Send chat message to backend
export async function sendChatMessage(question: string, userHash: string): Promise<{ answer: string }> {
  const response = await fetch(API_ENDPOINTS.chat, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ question, userHash }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || 'Failed to get response');
  }

  return response.json();
}


// Delete file for the current user
export async function deleteFile(fileId: string, userHash: string): Promise<{ success: boolean; message: string; content_hash?: string }> {
  const url = new URL(`${API_BASE_URL}/files/${encodeURIComponent(fileId)}`);
  if (userHash) url.searchParams.set('userHash', userHash);

  const response = await fetch(url.toString(), {
    method: 'DELETE',
  });

  if (!response.ok) {
    let message = 'Failed to delete file';
    const contentType = response.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const data = await response.json().catch(() => null);
      if (data?.detail) message = String(data.detail);
      else if (data?.message) message = String(data.message);
    } else {
      const text = await response.text();
      if (text) message = text;
    }

    throw new Error(message);
  }

  return response.json();
}
