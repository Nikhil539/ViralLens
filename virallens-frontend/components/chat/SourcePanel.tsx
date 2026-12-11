import { Button } from '@/components/ui/Button';

interface Source {
  id: number;
  documentName: string;
  version: string;
  page: number;
  section?: string;
  content: string;
  type?: 'text' | 'table';
  tableData?: {
    headers: string[];
    rows: string[][];
  };
}

interface SourcePanelProps {
  source: Source | null;
}

export function SourcePanel({ source }: SourcePanelProps) {
  if (!source) {
    return (
      <div className="w-96 border-l border-gray-200 flex flex-col bg-gray-50">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Source</h2>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-gray-500">Click a source to view details</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-96 border-l border-gray-200 flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center space-x-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary-100 text-primary-700 text-sm font-medium">
            {source.id}
          </span>
          <h2 className="text-lg font-semibold text-gray-900">Source</h2>
        </div>
      </div>

      {/* Document Info */}
      <div className="p-4 border-b border-gray-200">
        <h3 className="font-medium text-gray-900">{source.documentName}</h3>
        <div className="flex flex-wrap gap-2 mt-2">
          <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
            {source.version} latest
          </span>
          <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-700">
            Page {source.page}
          </span>
          {source.section && (
            <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-700">
              {source.section}
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {source.type === 'table' && source.tableData ? (
          <div className="space-y-4">
            <p className="text-sm font-medium text-gray-700">
              SOURCE {source.id}: TABLE, PAGE {source.page}
            </p>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {source.tableData.headers.map((header, index) => (
                      <th
                        key={index}
                        className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {source.tableData.rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="px-4 py-2 text-sm text-gray-900"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-gray-50 rounded-lg p-4">
            <p
              className="text-sm text-gray-700 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: source.content }}
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200">
        <Button variant="secondary" className="w-full">
          Open full page
        </Button>
      </div>
    </div>
  );
}
