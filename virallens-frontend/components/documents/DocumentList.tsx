"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Document } from '@/lib/api-client';
import { DocumentStatus } from './DocumentStatus';
import { DeleteDocumentDialog } from './DeleteDocumentDialog';

interface DocumentListProps {
  documents: Document[];
  onDelete: (documentId: string) => Promise<{ documentName: string; versionsDeleted: number; chunksDeleted: number } | undefined>;
}

export function DocumentList({ documents, onDelete }: DocumentListProps) {
  const router = useRouter();
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    documentId: string | null;
    documentName: string;
    deletionDetails?: {
      versionsDeleted: number;
      chunksDeleted: number;
    };
  }>({
    isOpen: false,
    documentId: null,
    documentName: '',
  });

  const handleDeleteClick = async (document: Document) => {
    // Get accurate deletion details from the document itself
    setDeleteDialog({
      isOpen: true,
      documentId: document.id,
      documentName: document.name,
      deletionDetails: {
        versionsDeleted: document.versionNumber,
        chunksDeleted: document.totalChunks,
      },
    });
  };

  const handleDeleteConfirm = async () => {
    if (deleteDialog.documentId) {
      try {
        const details = await onDelete(deleteDialog.documentId);
        if (details) {
          setDeleteDialog({
            isOpen: true,
            documentId: null,
            documentName: details.documentName,
            deletionDetails: details,
          });
        } else {
          setDeleteDialog({ isOpen: false, documentId: null, documentName: '' });
        }
      } catch (error) {
        // Keep dialog open to show error
      }
    }
  };

  const handleDeleteCancel = () => {
    setDeleteDialog({ isOpen: false, documentId: null, documentName: '' });
  };

  if (documents.length === 0) {
    return (
      <div className="text-center py-12">
        <svg
          className="mx-auto h-12 w-12 text-gray-400"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
        <h3 className="mt-2 text-sm font-medium text-gray-900">No documents yet</h3>
        <p className="mt-1 text-sm text-gray-500">
          Upload a PDF or DOCX file to start chatting with your documents
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Name
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Version
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Pages
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Chunks
              </th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Uploaded
              </th>
              <th className="text-right py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => (
              <tr key={document.id} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="py-4 px-4">
                  <div className="flex items-center">
                    <svg
                      className="h-5 w-5 text-gray-400 mr-3"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <span className="text-sm font-medium text-gray-900">{document.name}</span>
                  </div>
                </td>
                <td className="py-4 px-4">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-600">v{document.versionNumber}</span>
                    {document.activeVersionNumber && document.activeVersionNumber === document.versionNumber && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                        Current
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-4 px-4">
                  <DocumentStatus status={document.status} />
                </td>
                <td className="py-4 px-4">
                  <span className="text-sm text-gray-600">{document.totalPages ?? '-'}</span>
                </td>
                <td className="py-4 px-4">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-600">{document.totalChunks}</span>
                    {document.embeddingStats && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded ${
                          document.embeddingStats.allChunksHaveEmbeddings
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {document.embeddingStats.chunksWithEmbeddings}/{document.embeddingStats.totalChunks} embedded
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-4 px-4">
                  <span className="text-sm text-gray-600">
                    {new Date(document.createdAt).toLocaleDateString()}
                  </span>
                </td>
                <td className="py-4 px-4 text-right">
                  <div className="flex items-center justify-end space-x-2">
                    <button
                      onClick={() => router.push(`/dashboard/chat?documentId=${document.id}`)}
                      className="text-gray-400 hover:text-primary-600 transition-colors"
                      title="Chat with this document"
                    >
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                        />
                      </svg>
                    </button>
                    <button
                      onClick={() => handleDeleteClick(document)}
                      className="text-gray-400 hover:text-red-600 transition-colors"
                      title="Delete document"
                    >
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <DeleteDocumentDialog
        isOpen={deleteDialog.isOpen}
        documentName={deleteDialog.documentName}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
        deletionDetails={deleteDialog.deletionDetails}
      />
    </>
  );
}
