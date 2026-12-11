// Placeholder API client - Replace with actual API calls when backend is ready

export interface Document {
  id: string;
  name: string;
  version: string;
  status: 'processing' | 'completed' | 'failed';
  pages: number;
  createdAt: string;
  updatedAt: string;
}

export interface UploadResponse {
  documentId: string;
  status: string;
}

export interface DeleteResponse {
  success: boolean;
  message: string;
}

// Placeholder: Fetch all documents
export async function fetchDocuments(): Promise<Document[]> {
  // TODO: Replace with actual API call
  // const response = await fetch('/api/documents');
  // return response.json();
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve([
        {
          id: '1',
          name: 'Scanned_Policy.pdf',
          version: 'v1.0',
          status: 'completed',
          pages: 12,
          createdAt: '2024-01-15T10:00:00Z',
          updatedAt: '2024-01-15T10:00:00Z',
        },
        {
          id: '2',
          name: 'Employee_Handbook.pdf',
          version: 'v2.1',
          status: 'completed',
          pages: 45,
          createdAt: '2024-01-14T14:30:00Z',
          updatedAt: '2024-01-14T14:30:00Z',
        },
        {
          id: '3',
          name: 'Product_Specs.pdf',
          version: 'v1.0',
          status: 'processing',
          pages: 0,
          createdAt: '2024-01-13T09:15:00Z',
          updatedAt: '2024-01-13T09:15:00Z',
        },
      ]);
    }, 500);
  });
}

// Placeholder: Upload a document
export async function uploadDocument(file: File): Promise<UploadResponse> {
  // TODO: Replace with actual API call
  // const formData = new FormData();
  // formData.append('file', file);
  // const response = await fetch('/api/documents/upload', {
  //   method: 'POST',
  //   body: formData,
  // });
  // return response.json();
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        documentId: 'new-' + Date.now(),
        status: 'processing',
      });
    }, 1000);
  });
}

// Placeholder: Delete a document
export async function deleteDocument(documentId: string): Promise<DeleteResponse> {
  // TODO: Replace with actual API call
  // const response = await fetch(`/api/documents/${documentId}`, {
  //   method: 'DELETE',
  // });
  // return response.json();
  
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        success: true,
        message: 'Document deleted successfully',
      });
    }, 500);
  });
}
