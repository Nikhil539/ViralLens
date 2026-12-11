"use client";

import { useState, useEffect } from 'react';
import { fetchDocuments, uploadDocument, deleteDocument, type Document } from '@/lib/api-client';

export function useDocuments() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchDocuments();
      setDocuments(data);
    } catch (err) {
      setError('Failed to load documents');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (file: File) => {
    try {
      const response = await uploadDocument(file);
      await loadDocuments();
      return response;
    } catch (err) {
      setError('Failed to upload document');
      console.error(err);
      throw err;
    }
  };

  const handleDelete = async (documentId: string) => {
    try {
      await deleteDocument(documentId);
      setDocuments((prev) => prev.filter((doc) => doc.id !== documentId));
    } catch (err) {
      setError('Failed to delete document');
      console.error(err);
      throw err;
    }
  };

  return {
    documents,
    loading,
    error,
    uploadDocument: handleUpload,
    deleteDocument: handleDelete,
    refreshDocuments: loadDocuments,
  };
}
