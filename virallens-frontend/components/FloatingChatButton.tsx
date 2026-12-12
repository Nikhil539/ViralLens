"use client";

import { useState } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { DocumentsPanel } from '@/components/chat/DocumentsPanel';
import { SourcePanel } from '@/components/chat/SourcePanel';
import { getChatDocuments, searchChunks, uploadDocument, type RetrievedChunk, type ChatDocument } from '@/lib/api-client';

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

export function FloatingChatButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSourcePanelCollapsed, setIsSourcePanelCollapsed] = useState(true);

  // Fetch documents when dialog opens
  const handleOpen = async () => {
    try {
      const docs = await getChatDocuments();
      setDocuments(docs.map(doc => ({
        id: doc.id,
        name: doc.name,
        version: `v${doc.versionNumber}`,
        checked: true,
      })));
      setIsOpen(true);
    } catch (error) {
      console.error('Failed to fetch documents:', error);
    }
  };

  // Refresh documents list
  const refreshDocuments = async () => {
    try {
      const docs = await getChatDocuments();
      setDocuments(docs.map(doc => ({
        id: doc.id,
        name: doc.name,
        version: `v${doc.versionNumber}`,
        checked: true,
      })));
    } catch (error) {
      console.error('Failed to refresh documents:', error);
    }
  };

  // Handle document upload
  const handleUpload = async (file: File) => {
    try {
      await uploadDocument(file);
      await refreshDocuments();
    } catch (error) {
      console.error('Failed to upload document:', error);
      throw error;
    }
  };

  const handleClose = () => {
    setIsOpen(false);
  };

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
        topK: 5,
      });

      const answer = response.data.answer;
      const chunks = response.data.sources;
      const hasSources = response.data.hasSources;
      const searchedDocs = response.data.searchedDocuments || [];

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
        hasSources,
        searchedDocuments: searchedDocs,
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
    <>
      {/* Floating Button */}
      <button
        onClick={handleOpen}
        className="fixed bottom-6 right-6 bg-primary-700 hover:bg-primary-800 text-white p-4 rounded-full shadow-lg transition-all duration-200 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-primary-500 z-40"
        aria-label="Open chat"
        title="Chat with your documents"
      >
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      </button>

      {/* Chat Dialog */}
      <Dialog
        isOpen={isOpen}
        onClose={handleClose}
        title=""
        maxWidth="max-w-6xl"
      >
        <div className="h-[80vh] flex flex-col relative">
          {/* Close button */}
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 z-10 bg-white hover:bg-gray-100 p-2 rounded-full shadow transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
            aria-label="Close chat"
          >
            <svg className="w-5 h-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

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
              onUpload={handleUpload}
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
      </Dialog>
    </>
  );
}
