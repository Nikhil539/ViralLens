import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { RenderedAnswer } from './RenderedAnswer';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string; // Now HTML instead of JSON
  sources?: Source[];
  hasSources?: boolean;
  searchedDocuments?: Array<{
    id: string;
    name: string;
    versionNumber: number;
  }>;
}

interface Source {
  id: number;
  chunkId: string;
  documentName: string;
  version: string;
  page: number;
  content: string;
  similarity: number;
}

interface ChatPanelProps {
  messages: Message[];
  onSendMessage: (content: string) => void;
  checkedCount: number;
  onSourceClick: (source: Source) => void;
  isLoading?: boolean;
}

export function ChatPanel({ messages, onSendMessage, checkedCount, onSourceClick, isLoading = false }: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onSendMessage(input.trim());
      setInput('');
    }
  };

  const toggleSources = (messageId: string) => {
    setExpandedSources(prev => ({
      ...prev,
      [messageId]: !prev[messageId]
    }));
  };

  return (
    <div className="flex-1 flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h1 className="text-lg font-semibold text-gray-900">
          Chat with your documents
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          {checkedCount} document{checkedCount !== 1 ? 's' : ''} selected
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((message) => (
          <div key={message.id} className="space-y-4">
            {message.role === 'user' ? (
              <div className="flex justify-end">
                <div className="bg-primary-600 text-gray-900 px-4 py-3 rounded-2xl rounded-br-sm max-w-2xl">
                  <p className="text-sm font-medium">{message.content}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-gray-100 px-4 py-3 rounded-2xl rounded-bl-sm max-w-2xl">
                  <RenderedAnswer html={message.content} />
                </div>

                {/* Sources - Collapsible */}
                {message.sources && message.sources.length > 0 && (
                  <div className="space-y-2">
                    {/* Source Header with Info Icon */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleSources(message.id)}
                        className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 hover:bg-green-200 transition-colors"
                      >
                        {message.sources.length} source{message.sources.length !== 1 ? 's' : ''}
                      </button>
                      <button
                        onClick={() => toggleSources(message.id)}
                        className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-gray-100 hover:bg-gray-200 transition-colors group"
                        title="View sources used for this response"
                      >
                        <svg className="w-3 h-3 text-gray-600 group-hover:text-gray-800" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </button>
                    </div>

                    {/* Expanded Sources */}
                    {expandedSources[message.id] && (
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        {message.sources.map((source) => (
                          <button
                            key={source.chunkId}
                            onClick={() => onSourceClick(source)}
                            className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                          >
                            {source.documentName} (p.{source.page})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Not Found State */}
                {message.hasSources === false && message.searchedDocuments && (
                  <div className="space-y-3">
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <p className="text-sm text-yellow-800 font-medium mb-2">
                        I couldn't find information to answer this question in your documents.
                      </p>
                      <p className="text-xs text-yellow-700">
                        Searched {message.searchedDocuments.length} document{message.searchedDocuments.length !== 1 ? 's' : ''}:
                      </p>
                      <ul className="mt-2 space-y-1">
                        {message.searchedDocuments.map((doc) => (
                          <li key={doc.id} className="text-xs text-yellow-700">
                            • {doc.name} (v{doc.versionNumber})
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="flex items-start space-x-3">
            <div className="bg-gray-100 px-4 py-3 rounded-2xl rounded-bl-sm max-w-2xl">
              <div className="flex items-center space-x-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-600"></div>
                <p className="text-sm text-gray-600">Searching documents and generating answer...</p>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-200">
        <form onSubmit={handleSubmit} className="flex space-x-3">
          <input
            type="text"
            placeholder="Ask about your documents..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent text-gray-900 placeholder-gray-400 disabled:bg-gray-100 disabled:text-gray-500"
          />
          <Button type="submit" disabled={!input.trim() || isLoading}>
            {isLoading ? 'Searching...' : 'Ask'}
          </Button>
        </form>
      </div>
    </div>
  );
}
