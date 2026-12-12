"use client";

import { useState, useEffect } from 'react';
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

export default function ChatPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Fetch documents on mount
  useEffect(() => {
    async function fetchDocs() {
      try {
        const docs = await getChatDocuments();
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
  }, []);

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
  };

  const checkedCount = documents.filter(d => d.checked).length;

  return (
    <div className="h-screen flex flex-col bg-white">
      <Header />
      {/* Chat Panels */}
      <div className="flex-1 flex overflow-hidden">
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
        <SourcePanel source={selectedSource} />
      </div>
    </div>
  );
}
