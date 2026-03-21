// API Configuration - Centralized backend URLs
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const API_ENDPOINTS = {
  upload: `${API_BASE_URL}/upload`,
  chat: `${API_BASE_URL}/chat`,
  files: `${API_BASE_URL}/files`,
} as const;

export type FileMeta = {
  id: string;
  name: string;
  size: number;
  uploadedAt: string;
  status?: 'processing' | 'ready' | 'error';
};

// Upload file to backend
export async function uploadFile(file: File, userHash: string): Promise<{ success: boolean; message: string }> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('userHash', userHash);

  const response = await fetch(API_ENDPOINTS.upload, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || 'Failed to upload file');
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
    const error = await response.text();
    throw new Error(error || 'Failed to list files');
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
