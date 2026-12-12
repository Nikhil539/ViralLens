"use client";

import { useDocuments } from '@/hooks/useDocuments';
import { DocumentList } from '@/components/documents/DocumentList';
import { DocumentUpload } from '@/components/documents/DocumentUpload';
import { Header } from '@/components/Header';
import { FloatingChatButton } from '@/components/FloatingChatButton';

export default function DocumentsPage() {
  const { documents, loading, error, uploadDocument, replaceDocument, deleteDocument } = useDocuments();

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <FloatingChatButton />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Documents</h1>
            <p className="mt-1 text-sm text-gray-600">
              Upload and manage your document library
            </p>
          </div>
          <DocumentUpload onUpload={uploadDocument} onReplace={replaceDocument} />
        </div>

        {/* Documents List */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">Your Documents</h2>
          </div>

          <div className="p-6">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
              </div>
            ) : error ? (
              <div className="text-center py-12">
                <p className="text-red-600">{error}</p>
              </div>
            ) : documents.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500">No documents yet. Upload your first document to get started.</p>
              </div>
            ) : (
              <DocumentList documents={documents} onDelete={deleteDocument} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
