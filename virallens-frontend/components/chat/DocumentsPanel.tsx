import { useState } from 'react';
import { DocumentUpload } from '@/components/documents/DocumentUpload';

interface Document {
  id: string;
  name: string;
  version: string;
  checked: boolean;
}

interface DocumentsPanelProps {
  documents: Document[];
  onToggleDocument: (id: string) => void;
  checkedCount: number;
  onUpload?: (file: File) => Promise<void>;
}

export function DocumentsPanel({ documents, onToggleDocument, checkedCount, onUpload }: DocumentsPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredDocuments = documents.filter(doc =>
    doc.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="w-80 border-r border-gray-200 flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Documents</h2>
        <DocumentUpload onUpload={onUpload || (async () => {})} />
      </div>

      {/* Search */}
      <div className="p-4 border-b border-gray-200">
        <input
          type="text"
          placeholder="Filter documents..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-gray-900 placeholder-gray-400"
        />
      </div>

      {/* Documents List */}
      <div className="flex-1 overflow-y-auto p-4">
        {filteredDocuments.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-sm text-gray-500">No documents available</p>
          </div>
        ) : (
          <>
            <p className="text-xs font-medium text-gray-500 mb-3">SELECT TO SEARCH</p>
            <div className="space-y-2">
              {filteredDocuments.map((doc) => (
                <label
                  key={doc.id}
                  className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={doc.checked}
                    onChange={() => onToggleDocument(doc.id)}
                    className="h-4 w-4 text-primary-600 rounded focus:ring-primary-500"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{doc.name}</p>
                    <p className="text-xs text-gray-500">v{doc.version}</p>
                  </div>
                </label>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <p className="text-xs text-gray-500">
          {checkedCount} of {documents.length} selected
        </p>
      </div>
    </div>
  );
}
