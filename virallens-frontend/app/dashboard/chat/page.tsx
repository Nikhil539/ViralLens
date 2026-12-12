"use client";

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { DocumentsPanel } from '@/components/chat/DocumentsPanel';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { SourcePanel } from '@/components/chat/SourcePanel';
import { getChatDocuments, searchChunks, type RetrievedChunk, type ChatDocument } from '@/lib/api-client';
import { Header } from '@/components/Header';

interface Document {
  id: string;
  name: string;
  version: string;
  checked: boolean;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  notFound?: boolean;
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

function ChatPageContent() {
  const searchParams = useSearchParams();
  const documentId = searchParams.get('documentId');

  const [documents, setDocuments] = useState<Document[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSourcePanelCollapsed, setIsSourcePanelCollapsed] = useState(true);
  const [selectedDocumentName, setSelectedDocumentName] = useState<string | null>(null);

  // Fetch documents on mount
  useEffect(() => {
    async function fetchDocs() {
      try {
        const docs = await getChatDocuments();

        // If documentId is provided, pre-select only that document
        if (documentId) {
          const selectedDoc = docs.find(doc => doc.id === documentId);
          if (selectedDoc) {
            setDocuments(docs.map(doc => ({
              id: doc.id,
              name: doc.name,
              version: `v${doc.versionNumber}`,
              checked: doc.id === documentId,
            })));
            setSelectedDocumentName(selectedDoc.name);
            return;
          }
        }

        // Default: select all documents
        setDocuments(docs.map(doc => ({
          id: doc.id,
          name: doc.name,
          version: `v${doc.versionNumber}`,
          checked: true,
        })));
      } catch (error) {
        console.error('Failed to fetch documents:', error);
      }
    }
    fetchDocs();
  }, [documentId]);

  const handleToggleDocument = (id: string) => {
    setDocuments(docs =>
      docs.map(doc =>
        doc.id === id ? { ...doc, checked: !doc.checked } : doc
      )
    );
  };

  const handleSendMessage = async (content: string) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
    };
    setMessages([...messages, newMessage]);
    setIsLoading(true);

    try {
      const checkedDocs = documents.filter(d => d.checked);
      const response = await searchChunks({
        query: content,
        documentIds: checkedDocs.map(d => d.id),
        searchAcrossDocuments: checkedDocs.length === 0,
        topK: 10,
      });

      const answer = response.data.answer;
      const chunks = response.data.sources;

      // Deduplicate sources by document and page
      const uniqueSources = new Map<string, Source>();
      chunks.forEach((chunk, index) => {
        const key = `${chunk.documentId}-${chunk.pageNumber}`;
        if (!uniqueSources.has(key)) {
          uniqueSources.set(key, {
            id: index + 1,
            chunkId: chunk.chunkId,
            documentName: chunk.documentName,
            version: 'latest',
            page: chunk.pageNumber || 0,
            content: chunk.content,
            similarity: chunk.similarity,
          });
        }
      });

      const sources = Array.from(uniqueSources.values());

      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: answer,
        sources,
      }]);
    } catch (error) {
      console.error('Search failed:', error);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, something went wrong while searching your documents.',
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSourceClick = (source: Source) => {
    setSelectedSource(source);
    setIsSourcePanelCollapsed(false); // Auto-expand when source is selected
  };

  const checkedCount = documents.filter(d => d.checked).length;

  return (
    <div className="h-screen flex flex-col bg-white">
      <Header />
      {/* Document Context Banner */}
      {selectedDocumentName && (
        <div className="bg-primary-50 border-b border-primary-200 px-4 py-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span className="text-sm text-primary-800 font-medium">
                Chatting with: <strong>{selectedDocumentName}</strong>
              </span>
            </div>
            <button
              onClick={() => {
                window.history.pushState({}, '', '/dashboard/chat');
                window.location.reload();
              }}
              className="text-xs text-primary-600 hover:text-primary-800 font-medium"
            >
              Chat with all documents
            </button>
          </div>
        </div>
      )}
      {/* Chat Panels */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Sidebar Toggle Button - Top Right */}
        <button
          onClick={() => setIsSourcePanelCollapsed(!isSourcePanelCollapsed)}
          className="absolute top-4 right-4 z-20 bg-green-600 hover:bg-green-700 text-white rounded-lg p-2 shadow-md transition-colors"
          title={isSourcePanelCollapsed ? "Show source details" : "Hide source details"}
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            {isSourcePanelCollapsed ? (
              // Panel left open icon
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h18v14H3V5zm9 0v14" />
            ) : (
              // Panel left closed icon
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h18v14H3V5zm4 0v14" />
            )}
          </svg>
        </button>

        {/* Left Panel - Documents */}
        <DocumentsPanel
          documents={documents}
          onToggleDocument={handleToggleDocument}
          checkedCount={checkedCount}
        />

        {/* Middle Panel - Chat */}
        <ChatPanel
          messages={messages}
          onSendMessage={handleSendMessage}
          checkedCount={checkedCount}
          onSourceClick={handleSourceClick}
          isLoading={isLoading}
        />

        {/* Right Panel - Source */}
        {!isSourcePanelCollapsed && (
          <div className="relative bg-white border-l border-gray-200 w-96 transition-all duration-300">
            <SourcePanel source={selectedSource} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={
      <div className="h-screen flex items-center justify-center bg-white">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    }>
      <ChatPageContent />
    </Suspense>
  );
}
