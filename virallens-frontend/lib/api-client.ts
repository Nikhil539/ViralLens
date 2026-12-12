// API client for backend communication

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

// Get JWT token from cookie (matching auth.ts implementation)
function getAuthToken(): string | null {
  if (typeof window !== 'undefined') {
    const match = document.cookie.match(/auth_token=([^;]+)/);
    return match ? match[1] : null;
  }
  return null;
}

// Helper to make authenticated API calls
async function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Don't set Content-Type for FormData (let the browser set it with boundary)
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed', code: 'UNKNOWN_ERROR' }));
    const errorMessage = error.error?.message || error.message || `HTTP error! status: ${response.status}`;
    const errorCode = error.error?.code || error.code || 'UNKNOWN_ERROR';

    // Include the full error object for special handling
    const errorObj = new Error(`${errorCode}: ${errorMessage}`);
    (errorObj as any).code = errorCode;
    (errorObj as any).data = error.error?.existingDocument || error.existingDocument;
    throw errorObj;
  }

  return response;
}

export interface Document {
  id: string;
  name: string;
  status: 'processing' | 'completed' | 'failed';
  totalPages: number | null;
  totalChunks: number;
  activeVersionId: string | null;
  versionNumber: number;
  activeVersionNumber: number | null;
  createdAt: string;
  updatedAt: string;
  embeddingStats?: {
    totalChunks: number;
    chunksWithEmbeddings: number;
    allChunksHaveEmbeddings: boolean;
  };
}

export interface UploadResponse {
  data: {
    documentId: string;
    totalPages: number;
    totalChunks: number;
    stats: {
      totalWords: number;
      totalTables: number;
      totalHeadings: number;
    };
  };
}

export interface DeleteResponse {
  data: {
    success: boolean;
    message: string;
    details?: {
      documentName: string;
      versionsDeleted: number;
      chunksDeleted: number;
    };
  };
}

// Fetch all documents
export async function fetchDocuments(): Promise<Document[]> {
  const response = await apiFetch('/api/documents');
  const result = await response.json();
  return result.data;
}

// Fetch a single document with details
export async function fetchDocument(documentId: string): Promise<Document> {
  const response = await apiFetch(`/api/documents/${documentId}`);
  const result = await response.json();
  return result.data;
}

// Upload a document
export async function uploadDocument(file: File): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiFetch('/api/documents/upload', {
    method: 'POST',
    body: formData,
  });

  return response.json();
}

// Replace a document (delete old, upload new)
export async function replaceDocument(file: File, documentId: string): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('documentId', documentId);

  const response = await apiFetch('/api/documents/replace', {
    method: 'POST',
    body: formData,
  });

  return response.json();
}

// Delete a document
export async function deleteDocument(documentId: string): Promise<DeleteResponse> {
  const response = await apiFetch(`/api/documents/${documentId}`, {
    method: 'DELETE',
  });

  return response.json();
}

// Chat/Search chunks
export interface ChatRequest {
  query: string;
  documentIds?: string[];
  searchAcrossDocuments?: boolean;
  topK?: number;
}

export interface RetrievedChunk {
  chunkId: string;
  content: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
  similarity: number;
  order: number;
  metadata: any;
}

export interface ChatResponse {
  data: {
    query: string;
    answer: string; // Now JSON string
    sources: RetrievedChunk[];
    searchedDocuments?: Array<{
      id: string;
      name: string;
      versionNumber: number;
    }>;
    hasSources: boolean;
  };
}

export async function searchChunks(request: ChatRequest): Promise<ChatResponse> {
  const response = await apiFetch('/api/chat/search', {
    method: 'POST',
    body: JSON.stringify(request),
  });

  return response.json();
}

// Get documents for chat
export interface ChatDocument {
  id: string;
  name: string;
  status: string;
  totalPages: number | null;
  totalChunks: number;
  activeVersionId: string | null;
  versionNumber: number;
  createdAt: string;
  updatedAt: string;
}

export async function getChatDocuments(): Promise<ChatDocument[]> {
  const response = await apiFetch('/api/chat/documents');
  const result = await response.json();
  return result.data;
}
