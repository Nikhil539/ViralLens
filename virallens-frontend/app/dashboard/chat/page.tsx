"use client";

import { useState, useEffect } from 'react';
import { DocumentsPanel } from '@/components/chat/DocumentsPanel';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { SourcePanel } from '@/components/chat/SourcePanel';
import { getChatDocuments, searchChunks, type RetrievedChunk } from '@/lib/api-client';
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
          version: 'v1',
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

      const chunks = response.data.chunks;

      if (chunks.length === 0) {
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: 'I couldn\'t find any relevant information in your documents.',
          notFound: true,
        }]);
      } else {
        const sources: Source[] = chunks.map((chunk, index) => ({
          id: index + 1,
          documentName: chunk.documentName,
          version: 'v1',
          page: chunk.pageNumber || 0,
          content: chunk.content,
        }));

        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Found ${chunks.length} relevant passages from your documents.`,
          sources,
        }]);
      }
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
