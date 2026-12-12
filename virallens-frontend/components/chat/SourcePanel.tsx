import { Button } from '@/components/ui/Button';

interface Source {
  id: number;
  chunkId: string;
  documentName: string;
  version: string;
  page: number;
  content: string;
  similarity: number;
}

interface SourcePanelProps {
  source: Source | null;
}

export function SourcePanel({ source }: SourcePanelProps) {
  if (!source) {
    return (
      <div className="w-96 border-l border-gray-200 flex flex-col bg-gray-50">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Source Details</h2>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-gray-500">Select a source to view details</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-96 border-l border-gray-200 flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">Source Details</h2>
      </div>

      {/* Document Info */}
      <div className="p-4 border-b border-gray-200">
        <h3 className="font-medium text-gray-900">{source.documentName}</h3>
        <div className="flex flex-wrap gap-2 mt-2">
          <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-700">
            Page {source.page}
          </span>
          <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
            {source.version}
          </span>
          <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
            {(source.similarity * 100).toFixed(0)}% match
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="bg-gray-50 rounded-lg p-4">
          <p className="text-sm text-gray-700 leading-relaxed">
            {source.content}
          </p>
        </div>
      </div>
    </div>
  );
}
