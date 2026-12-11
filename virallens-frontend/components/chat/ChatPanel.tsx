import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/Button';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  notFound?: boolean;
  closestPassage?: string;
}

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

interface ChatPanelProps {
  messages: Message[];
  onSendMessage: (content: string) => void;
  checkedCount: number;
  onSourceClick: (source: Source) => void;
  isLoading?: boolean;
}

export function ChatPanel({ messages, onSendMessage, checkedCount, onSourceClick, isLoading = false }: ChatPanelProps) {
  const [input, setInput] = useState('');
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

  const formatContent = (content: string) => {
    // Replace **text** with bold
    return content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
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
                <div className="bg-gray-900 text-white px-4 py-3 rounded-2xl rounded-br-sm max-w-2xl">
                  <p className="text-sm">{message.content}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-gray-100 px-4 py-3 rounded-2xl rounded-bl-sm max-w-2xl">
                  <p
                    className="text-sm text-gray-900 font-medium"
                    dangerouslySetInnerHTML={{ __html: formatContent(message.content) }}
                  />
                </div>

                {/* Sources */}
                {message.sources && message.sources.length > 0 && (
                  <div className="flex items-center space-x-2">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      Every claim sourced
                    </span>
                    {message.sources.map((source) => (
                      <button
                        key={source.id}
                        onClick={() => onSourceClick(source)}
                        className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                      >
                        {source.documentName} (latest version, {source.version})
                      </button>
                    ))}
                  </div>
                )}

                {/* Not Found with closest passage */}
                {message.notFound && (
                  <div className="space-y-2">
                    <button className="text-sm text-primary-600 hover:text-primary-700 font-medium">
                      Show closest passage
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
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
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-gray-100"
          />
          <Button type="submit" disabled={!input.trim() || isLoading}>
            {isLoading ? 'Searching...' : 'Ask'}
          </Button>
        </form>
      </div>
    </div>
  );
}
