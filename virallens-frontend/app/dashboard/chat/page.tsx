"use client";

import { useState } from 'react';
import { DocumentsPanel } from '@/components/chat/DocumentsPanel';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { SourcePanel } from '@/components/chat/SourcePanel';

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
  const [documents, setDocuments] = useState<Document[]>([
    { id: '1', name: 'Lease_2024.pdf', version: 'v3', checked: true },
    { id: '2', name: 'Employee_Handbook.pdf', version: 'v1', checked: true },
    { id: '3', name: 'Q3_Report.pdf', version: 'v2', checked: true },
    { id: '4', name: 'Vendor_Contract.docx', version: 'v1', checked: false },
  ]);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'user',
      content: 'What is the notice period to end the lease, and is there a penalty?',
    },
    {
      id: '2',
      role: 'assistant',
      content: 'You must give **90 days\'** written notice. 1 Ending early costs **two months\'** rent as a fee, unless the landlord agrees to waive it. 2',
      sources: [
        {
          id: 1,
          documentName: 'Lease_2024.pdf',
          version: 'v3',
          page: 14,
          section: 'Section 12.2',
          content: '...the Tenant may terminate this Agreement by giving the Landlord **not less than ninety (90) days\' written notice** prior to the intended date of termination...',
        },
        {
          id: 2,
          documentName: 'Lease_2024.pdf',
          version: 'v3',
          page: 15,
          section: 'Section 12.2',
          type: 'table',
          content: '',
          tableData: {
            headers: ['Item', 'Amount'],
            rows: [['Early exit fee', '2 x monthly rent']],
          },
        },
      ],
    },
    {
      id: '3',
      role: 'user',
      content: 'What is the parking fee?',
    },
    {
      id: '4',
      role: 'assistant',
      content: 'I couldn\'t find this in your documents. The closest passage covers storage, not parking, so I won\'t guess.',
      notFound: true,
      closestPassage: 'The Tenant shall have access to one (1) storage unit in the basement...',
    },
  ]);

  const [selectedSource, setSelectedSource] = useState<Source | null>(null);

  const handleToggleDocument = (id: string) => {
    setDocuments(docs =>
      docs.map(doc =>
        doc.id === id ? { ...doc, checked: !doc.checked } : doc
      )
    );
  };

  const handleSendMessage = (content: string) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
    };
    setMessages([...messages, newMessage]);
  };

  const handleSourceClick = (source: Source) => {
    setSelectedSource(source);
  };

  const checkedCount = documents.filter(d => d.checked).length;

  return (
    <div className="h-screen flex overflow-hidden bg-white">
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
      />

      {/* Right Panel - Source */}
      <SourcePanel source={selectedSource} />
    </div>
  );
}
