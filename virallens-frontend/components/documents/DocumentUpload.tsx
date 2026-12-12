"use client";

import { useState, useRef } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';

interface DocumentUploadProps {
  onUpload: (file: File) => Promise<any>;
  onReplace?: (file: File, documentId: string) => Promise<any>;
}

interface UploadedFile {
  file: File;
  name: string;
}

interface ExistingDocument {
  id: string;
  name: string;
  createdAt: string;
}

export function DocumentUpload({ onUpload, onReplace }: DocumentUploadProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [existingDocument, setExistingDocument] = useState<ExistingDocument | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const processFile = (file: File) => {
    const uploadedFile: UploadedFile = {
      file,
      name: file.name,
    };
    setUploadedFile(uploadedFile);
    setUploadError(null);
  };

  const handleUpload = async () => {
    if (!uploadedFile) return;

    setIsUploading(true);
    setUploadError(null);
    try {
      await onUpload(uploadedFile.file);
      handleClose();
    } catch (err: any) {
      if (err.code === 'DUPLICATE_DOCUMENT' && err.data) {
        setExistingDocument(err.data);
        setShowDuplicateModal(true);
      } else {
        setUploadError(err instanceof Error ? err.message : 'Upload failed');
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleReplace = async () => {
    if (!uploadedFile || !existingDocument || !onReplace) return;

    setIsUploading(true);
    setShowDuplicateModal(false);
    try {
      await onReplace(uploadedFile.file, existingDocument.id);
      handleClose();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Replace failed');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRename = () => {
    setShowDuplicateModal(false);
    // For now, let the user cancel and rename the file locally
    // In a more advanced version, we could allow inline renaming
    setUploadError('Please rename your file locally and try again, or choose Replace to overwrite the existing document.');
  };

  const handleClose = () => {
    setIsOpen(false);
    setUploadedFile(null);
    setUploadError(null);
    setShowDuplicateModal(false);
    setExistingDocument(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <svg className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Upload documents
      </Button>

      <Dialog
        isOpen={isOpen}
        onClose={handleClose}
        title="Upload documents"
      >
        <div className="space-y-6">
          {/* Drop Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              isDragging
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-300 hover:border-gray-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx"
              onChange={handleFileSelect}
              className="hidden"
              disabled={isUploading}
            />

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
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>

            <p className="mt-2 text-sm text-gray-600">
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="font-medium text-primary-700 hover:text-primary-800 focus:outline-none disabled:opacity-50"
              >
                choose files
              </button>
              {' '}or drag and drop your PDF or DOCX files here
            </p>
          </div>

          {/* Error Message */}
          {uploadError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-sm text-red-800">{uploadError}</p>
            </div>
          )}

          {/* Uploaded File */}
          {uploadedFile && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-start space-x-3">
                  <svg className="h-8 w-8 text-gray-400 mt-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <div>
                    <p className="font-medium text-gray-900">{uploadedFile.name}</p>
                    <p className="text-sm text-green-600">Ready to upload</p>
                  </div>
                </div>
              </div>

              {/* Processing Info */}
              <div className="text-sm text-gray-500">
                <p>
                  Your document will be processed in the background. We'll extract text, tables, headings, and generate embeddings for semantic search.
                </p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button
              variant="secondary"
              onClick={handleClose}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!uploadedFile || isUploading}
            >
              {isUploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Uploading...
                </>
              ) : (
                'Upload'
              )}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Duplicate Document Modal */}
      <Dialog
        isOpen={showDuplicateModal}
        onClose={() => setShowDuplicateModal(false)}
        title="Document already exists"
      >
        <div className="space-y-6">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-sm text-yellow-800">
              A document with the name <strong>{uploadedFile?.name}</strong> already exists in your library.
            </p>
          </div>

          <div className="text-sm text-gray-600">
            <p className="mb-4">What would you like to do?</p>
            <ul className="space-y-2">
              <li className="flex items-start">
                <svg className="h-5 w-5 text-gray-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span><strong>Replace:</strong> Delete the existing document and upload this new version. All previous versions and chunks will be removed.</span>
              </li>
              <li className="flex items-start">
                <svg className="h-5 w-5 text-gray-400 mr-2 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                <span><strong>Rename:</strong> Cancel this upload and rename your file locally before trying again.</span>
              </li>
            </ul>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button
              variant="secondary"
              onClick={handleRename}
              disabled={isUploading}
            >
              Cancel (Rename)
            </Button>
            <Button
              onClick={handleReplace}
              disabled={!onReplace || isUploading}
              className="bg-orange-600 hover:bg-orange-700"
            >
              {isUploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Replacing...
                </>
              ) : (
                'Replace'
              )}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
