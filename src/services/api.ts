// API Configuration - Centralized backend URLs
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export const API_ENDPOINTS = {
  upload: `${API_BASE_URL}/upload`,
  chat: `${API_BASE_URL}/chat`,
} as const;

// Upload file to backend
export async function uploadFile(file: File): Promise<{ success: boolean; message: string }> {
  const formData = new FormData();
  formData.append('file', file);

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

// Send chat message to backend
export async function sendChatMessage(question: string): Promise<{ answer: string }> {
  const response = await fetch(API_ENDPOINTS.chat, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ question }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || 'Failed to get response');
  }

  return response.json();
}
