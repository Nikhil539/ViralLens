"use client";

import { useState, useRef } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';

interface DocumentUploadProps {
  onUpload: (file: File, replaceExisting?: boolean) => Promise<void>;
}

interface UploadedFile {
  file: File;
  name: string;
  pages?: number;
  tables?: number;
  isNewerVersion?: boolean;
  existingVersion?: string;
}

export function DocumentUpload({ onUpload }: DocumentUploadProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [replaceExisting, setReplaceExisting] = useState(true);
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
    // Simulate analyzing the file (in real app, this would be done on server)
    const uploadedFile: UploadedFile = {
      file,
      name: file.name,
      pages: Math.floor(Math.random() * 50) + 10, // Simulated
      tables: Math.floor(Math.random() * 10) + 1, // Simulated
    };

    // Check if this looks like a newer version of an existing file
    const baseName = file.name.replace(/_\d+\.|\.pdf$/i, '');
    if (file.name.includes('_') && file.name.match(/_\d+\./)) {
      uploadedFile.isNewerVersion = true;
      uploadedFile.existingVersion = `${baseName}.pdf (v3)`;
    }

    setUploadedFile(uploadedFile);
  };

  const handleUpload = async () => {
    if (!uploadedFile) return;
    
    setIsUploading(true);
    try {
      await onUpload(uploadedFile.file, replaceExisting);
      handleClose();
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setUploadedFile(null);
    setReplaceExisting(true);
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
              accept=".pdf,.doc,.docx,.txt"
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
                browse
              </button>
              {' '}Drop PDF, Word or text files here, or <span className="font-medium text-primary-700">browse</span>
            </p>
          </div>

          {/* Uploaded File */}
          {uploadedFile && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    <svg className="h-8 w-8 text-gray-400 mt-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <div>
                      <p className="font-medium text-gray-900">{uploadedFile.name}</p>
                      <p className="text-sm text-green-600">Ready to process</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {uploadedFile.pages} pages, {uploadedFile.tables} tables
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Version Detection */}
              {uploadedFile.isNewerVersion && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <p className="text-sm text-amber-800 mb-3">
                    This looks like a newer version of {uploadedFile.existingVersion}
                  </p>
                  <div className="space-y-2">
                    <label className="flex items-center space-x-3 cursor-pointer">
                      <input
                        type="radio"
                        name="versionAction"
                        checked={replaceExisting}
                        onChange={() => setReplaceExisting(true)}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="text-sm text-gray-700">
                        Replace {uploadedFile.existingVersion} <span className="text-primary-600 font-medium">(recommended)</span>
                      </span>
                    </label>
                    <label className="flex items-center space-x-3 cursor-pointer">
                      <input
                        type="radio"
                        name="versionAction"
                        checked={!replaceExisting}
                        onChange={() => setReplaceExisting(false)}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="text-sm text-gray-700">
                        Keep both as separate documents
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Processing Info */}
              <div className="text-sm text-gray-500">
                <p>
                  Your files will be processed in the background. We'll extract tables, figures, and key information from your documents.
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
                uploadedFile?.isNewerVersion ? 'Upload and replace' : 'Upload'
              )}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
