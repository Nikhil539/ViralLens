# ViralLens Frontend Design Specification

> 🏷️ **Design: Frontend Layer** - This document contains the complete frontend design specification used to build the ViralLens application.

## Overview

This document specifies the complete frontend design for ViralLens, a document intelligence platform built with Next.js 16, React, TypeScript, and Tailwind CSS.

## Technology Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State**: React hooks (useState, useEffect, useContext)
- **HTTP Client**: Native fetch API
- **Sanitization**: DOMPurify for HTML content

## Project Structure

```
virallens-frontend/
├── app/
│   ├── layout.tsx              # Root layout with fonts and providers
│   ├── page.tsx                # Landing page
│   ├── globals.css             # Global styles
│   ├── (auth)/                 # Auth route group
│   │   ├── layout.tsx          # Auth layout (no header)
│   │   ├── login/
│   │   │   └── page.tsx       # Login page
│   │   └── signup/
│   │       └── page.tsx       # Signup page
│   └── dashboard/              # Protected route group
│       ├── layout.tsx          # Dashboard layout with header
│       ├── page.tsx            # Dashboard home (redirect to documents)
│       ├── documents/
│       │   └── page.tsx       # Documents list and upload
│       └── chat/
│           └── page.tsx       # Chat interface
├── components/
│   ├── ui/                     # Reusable UI components
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Modal.tsx
│   │   ├── LoadingSpinner.tsx
│   │   └── Card.tsx
│   ├── auth/
│   │   └── AuthForm.tsx       # Shared auth form component
│   ├── dashboard/
│   │   ├── Header.tsx         # Dashboard header with logout
│   │   ├── Sidebar.tsx        # Navigation sidebar
│   │   └── DocumentCard.tsx   # Document item component
│   ├── documents/
│   │   ├── UploadButton.tsx   # Document upload button
│   │   ├── DocumentList.tsx   # Documents list
│   │   └── DuplicateModal.tsx # Duplicate handling modal
│   └── chat/
│       ├── ChatInput.tsx      # Chat message input
│       ├── ChatMessage.tsx    # Message display
│       ├── DocumentSelector.tsx # Document selection panel
│       ├── SourcePanel.tsx    # Source details panel
│       └── Citation.tsx       # Citation link component
├── lib/
│   ├── api.ts                 # API client functions
│   ├── auth.ts                # Auth utilities (token management)
│   └── types.ts               # TypeScript types
├── hooks/
│   ├── useAuth.ts             # Auth hook
│   └── useDocuments.ts        # Documents hook
└── public/                    # Static assets
```

## Color Palette

```css
--primary-green: #1a5f45;      /* Dark green for primary actions */
--primary-green-hover: #144a36;
--light-green: #e8f5e9;        /* Light green for backgrounds */
--text-dark: #1a1a1a;         /* Primary text */
--text-gray: #666666;         /* Secondary text */
--bg-white: #ffffff;           /* White backgrounds */
--bg-gray: #f5f5f5;           /* Light gray backgrounds */
--border-color: #e0e0e0;       /* Border color */
--error-red: #dc2626;          /* Error messages */
--success-green: #16a34a;      /* Success messages */
```

## Page Specifications

### 1. Landing Page (`/`)

**Purpose**: Simple landing page with links to auth pages

**Components**:
- Hero section with app name and tagline
- "Sign Up" button (links to /signup)
- "Log In" button (links to /login)
- Privacy-focused messaging

**Layout**:
```
┌─────────────────────────────────────┐
│                                     │
│         ViralLens                   │
│   Your documents, your intelligence │
│                                     │
│    [ Sign Up ]    [ Log In ]        │
│                                     │
└─────────────────────────────────────┘
```

**Component Code**:
```tsx
// app/page.tsx
import Link from 'next/link';

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
      <h1 className="text-4xl font-bold text-gray-900 mb-2">ViralLens</h1>
      <p className="text-lg text-gray-600 mb-8">Your documents, your intelligence</p>
      <div className="flex gap-4">
        <Link
          href="/signup"
          className="px-6 py-3 bg-[#1a5f45] text-white rounded-lg hover:bg-[#144a36] transition-colors"
        >
          Sign Up
        </Link>
        <Link
          href="/login"
          className="px-6 py-3 border border-[#1a5f45] text-[#1a5f45] rounded-lg hover:bg-[#e8f5e9] transition-colors"
        >
          Log In
        </Link>
      </div>
    </div>
  );
}
```

---

### 2. Signup Page (`/signup`)

**Purpose**: User registration with two-column layout

**Layout**:
```
┌──────────────────┬──────────────────────┐
│                  │  Your documents      │
│  Documents       │  stay yours          │
│                  │                      │
│  Create your     │  • End-to-end        │
│  account         │    encryption       │
│                  │  • No data sharing   │
│  [Email]         │  • Local processing │
│  [Password]      │  • You control      │
│                  │    everything       │
│  [Sign Up]       │                      │
│                  │                      │
│  Already have    │                      │
│  account? Log in │                      │
└──────────────────┴──────────────────────┘
```

**Components**:
- Two-column layout (50% white, 50% dark green)
- Form with email and password inputs
- Validation (email format, password length)
- Loading state during submission
- Error message display
- Link to login page

**Form Fields**:
| Field | Type | Validation |
|-------|------|------------|
| Email | email | Required, valid email format |
| Password | password | Required, min 6 characters |

**Component Code**:
```tsx
// app/(auth)/signup/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.signup(email, password);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left column - White */}
      <div className="w-1/2 flex flex-col justify-center px-16 bg-white">
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Documents</h2>
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Create your account</h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1a5f45] focus:border-transparent"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1a5f45] focus:border-transparent"
              required
              minLength={6}
            />
          </div>

          {error && <p className="text-red-600 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#1a5f45] text-white rounded-lg hover:bg-[#144a36] transition-colors disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <p className="mt-6 text-sm text-gray-600">
          Already have an account?{' '}
          <Link href="/login" className="text-[#1a5f45] hover:underline">
            Log in
          </Link>
        </p>
      </div>

      {/* Right column - Dark green */}
      <div className="w-1/2 flex flex-col justify-center px-16 bg-[#1a5f45] text-white">
        <h2 className="text-3xl font-bold mb-8">Your documents stay yours</h2>
        <ul className="space-y-4 text-lg">
          <li className="flex items-start">
            <span className="mr-3">•</span>
            <span>End-to-end encryption</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3">•</span>
            <span>No data sharing with third parties</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3">•</span>
            <span>Local document processing</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3">•</span>
            <span>You control everything</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
```

---

### 3. Login Page (`/login`)

**Purpose**: User authentication

**Layout**: Similar two-column layout as signup

**Components**:
- Two-column layout (50% white, 50% dark green)
- Form with email and password inputs
- Loading state during submission
- Error message display
- Link to signup page

**Component Code**:
```tsx
// app/(auth)/login/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.login(email, password);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left column - White */}
      <div className="w-1/2 flex flex-col justify-center px-16 bg-white">
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Documents</h2>
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Log in to your account</h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1a5f45] focus:border-transparent"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1a5f45] focus:border-transparent"
              required
            />
          </div>

          {error && <p className="text-red-600 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#1a5f45] text-white rounded-lg hover:bg-[#144a36] transition-colors disabled:opacity-50"
          >
            {loading ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="mt-6 text-sm text-gray-600">
          Don't have an account?{' '}
          <Link href="/signup" className="text-[#1a5f45] hover:underline">
            Sign up
          </Link>
        </p>
      </div>

      {/* Right column - Dark green */}
      <div className="w-1/2 flex flex-col justify-center px-16 bg-[#1a5f45] text-white">
        <h2 className="text-3xl font-bold mb-8">Your documents stay yours</h2>
        <ul className="space-y-4 text-lg">
          <li className="flex items-start">
            <span className="mr-3">•</span>
            <span>End-to-end encryption</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3">•</span>
            <span>No data sharing with third parties</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3">•</span>
            <span>Local document processing</span>
          </li>
          <li className="flex items-start">
            <span className="mr-3">•</span>
            <span>You control everything</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
```

---

### 4. Dashboard Layout (`/dashboard/*`)

**Purpose**: Protected layout with header and navigation

**Components**:
- Header with app logo, navigation links, and user menu
- Sidebar with navigation (Documents, Chat)
- Protected route middleware

**Layout**:
```
┌─────────────────────────────────────────┐
│  ViralLens  [Documents] [Chat]  [▼]    │
├─────────────────────────────────────────┤
│                                         │
│  Page Content                           │
│                                         │
└─────────────────────────────────────────┘
```

**Component Code**:
```tsx
// app/dashboard/layout.tsx
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-[#1a5f45]">ViralLens</h1>
          <nav className="flex items-center gap-6">
            <Link
              href="/dashboard/documents"
              className="text-gray-700 hover:text-[#1a5f45]"
            >
              Documents
            </Link>
            <Link
              href="/dashboard/chat"
              className="text-gray-700 hover:text-[#1a5f45]"
            >
              Chat
            </Link>
            <button
              onClick={handleLogout}
              className="text-gray-700 hover:text-[#1a5f45]"
            >
              Logout
            </button>
          </nav>
        </div>
      </header>

      {/* Page content */}
      <main className="p-6">{children}</main>
    </div>
  );
}
```

---

### 5. Dashboard Home (`/dashboard`)

**Purpose**: Landing page that redirects to documents

**Component Code**:
```tsx
// app/dashboard/page.tsx
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DashboardPage() {
  const router = useRouter();

  useEffect(() => {
    router.push('/dashboard/documents');
  }, [router]);

  return null;
}
```

---

### 6. Documents Page (`/dashboard/documents`)

**Purpose**: Document management and upload

**Layout**:
```
┌─────────────────────────────────────────┐
│  ViralLens  [Documents] [Chat]  [▼]    │
├─────────────────────────────────────────┤
│                                         │
│  [Upload Document]                      │
│                                         │
│  ┌───────────────────────────────────┐ │
│  │ Document.pdf      v2   [Chat][×]  │ │
│  │ 10 pages • 150 chunks              │ │
│  │ Status: Completed                  │ │
│  └───────────────────────────────────┘ │
│                                         │
│  ┌───────────────────────────────────┐ │
│  │ Report.docx       v1   [Chat][×]  │ │
│  │ 5 pages • 80 chunks               │ │
│  │ Status: Completed                  │ │
│  └───────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

**Components**:
- Upload button with file input
- Document list with cards
- Status indicators (processing, completed, failed)
- Per-document chat icon
- Delete button
- Duplicate modal (when uploading same file)

**Component Code**:
```tsx
// app/dashboard/documents/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Document } from '@/lib/types';
import DocumentCard from '@/components/documents/DocumentCard';
import UploadButton from '@/components/documents/UploadButton';
import DuplicateModal from '@/components/documents/DuplicateModal';

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [duplicateDoc, setDuplicateDoc] = useState<Document | null>(null);

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      const data = await api.getDocuments();
      setDocuments(data);
    } catch (error) {
      console.error('Failed to load documents', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (file: File) => {
    const existing = documents.find((d) => d.name === file.name);
    if (existing) {
      setDuplicateDoc(existing);
      return;
    }

    await api.uploadDocument(file);
    loadDocuments();
  };

  const handleReplace = async (file: File) => {
    await api.uploadDocument(file);
    setDuplicateDoc(null);
    loadDocuments();
  };

  const handleDelete = async (id: string) => {
    await api.deleteDocument(id);
    loadDocuments();
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Documents</h2>
        <UploadButton onUpload={handleUpload} />
      </div>

      {documents.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          No documents yet. Upload your first document to get started.
        </div>
      ) : (
        <div className="space-y-4">
          {documents.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {duplicateDoc && (
        <DuplicateModal
          document={duplicateDoc}
          onReplace={handleReplace}
          onCancel={() => setDuplicateDoc(null)}
        />
      )}
    </div>
  );
}
```

---

### 7. Chat Page (`/dashboard/chat`)

**Purpose**: Chat interface with document selection

**Layout**:
```
┌─────────────────────────────────────────────────────┐
│  ViralLens  [Documents] [Chat]  [▼]                │
├──────────┬──────────────────────────────────────────┤
│          │                                          │
│ Docs     │  Chat with all documents                 │
│          │                                          │
│ ☑ Doc1   │  [Input field]                           │
│ ☑ Doc2   │                                          │
│ ☐ Doc3   │  AI: Here's the answer...               │
│          │      [[SOURCE_1]] [[SOURCE_2]]           │
│          │                                          │
│          │  [Sources panel toggle]                  │
└──────────┴──────────────────────────────────────────┘
```

**Components**:
- Document selector panel (left sidebar)
- Chat input field
- Message display area
- Citation links
- Source details panel (toggleable)

**Component Code**:
```tsx
// app/dashboard/chat/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Document, ChatMessage } from '@/lib/types';
import DocumentSelector from '@/components/chat/DocumentSelector';
import ChatInput from '@/components/chat/ChatInput';
import ChatMessage from '@/components/chat/ChatMessage';
import SourcePanel from '@/components/chat/SourcePanel';

export default function ChatPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSource, setSelectedSource] = useState<any>(null);
  const [showSourcePanel, setShowSourcePanel] = useState(false);

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    const data = await api.getDocuments();
    setDocuments(data);
    setSelectedDocIds(data.map((d) => d.id));
  };

  const handleSendMessage = async (query: string) => {
    setLoading(true);
    const userMessage: ChatMessage = { role: 'user', content: query };
    setMessages((prev) => [...prev, userMessage]);

    try {
      const response = await api.chat({
        query,
        documentIds: selectedDocIds,
      });

      const aiMessage: ChatMessage = {
        role: 'assistant',
        content: response.answer,
        sources: response.sources,
      };
      setMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      console.error('Chat failed', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleDocument = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId)
        ? prev.filter((id) => id !== docId)
        : [...prev, docId]
    );
  };

  const handleSelectAll = () => {
    setSelectedDocIds(documents.map((d) => d.id));
  };

  const handleClearSelection = () => {
    setSelectedDocIds([]);
  };

  return (
    <div className="flex h-[calc(100vh-73px)]">
      {/* Document selector */}
      <DocumentSelector
        documents={documents}
        selectedIds={selectedDocIds}
        onToggle={handleToggleDocument}
        onSelectAll={handleSelectAll}
        onClear={handleClearSelection}
      />

      {/* Chat area */}
      <div className="flex-1 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold">
            {selectedDocIds.length === documents.length
              ? 'Chat with all documents'
              : `Chat with ${selectedDocIds.length} document${selectedDocIds.length !== 1 ? 's' : ''}`}
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg, index) => (
            <ChatMessage
              key={index}
              message={msg}
              onCitationClick={(source) => {
                setSelectedSource(source);
                setShowSourcePanel(true);
              }}
            />
          ))}
          {loading && <div className="text-gray-500">Thinking...</div>}
        </div>

        <ChatInput onSend={handleSendMessage} disabled={loading} />
      </div>

      {/* Source panel */}
      {showSourcePanel && (
        <SourcePanel
          source={selectedSource}
          onClose={() => setShowSourcePanel(false)}
        />
      )}
    </div>
  );
}
```

---

## Component Specifications

### Button Component

```tsx
// components/ui/Button.tsx
interface ButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  type?: 'button' | 'submit' | 'reset';
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  loading = false,
  type = 'button',
}: ButtonProps) {
  const baseStyles = 'px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50';

  const variants = {
    primary: 'bg-[#1a5f45] text-white hover:bg-[#144a36]',
    secondary: 'border border-[#1a5f45] text-[#1a5f45] hover:bg-[#e8f5e9]',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`${baseStyles} ${variants[variant]}`}
    >
      {loading ? 'Loading...' : children}
    </button>
  );
}
```

---

### Input Component

```tsx
// components/ui/Input.tsx
interface InputProps {
  type?: 'text' | 'email' | 'password';
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  required?: boolean;
  error?: string;
}

export function Input({
  type = 'text',
  value,
  onChange,
  placeholder,
  label,
  required = false,
  error,
}: InputProps) {
  return (
    <div>
      {label && (
        <label className="block text-sm font-medium text-gray-700 mb-1">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-[#1a5f45] focus:border-transparent ${
          error ? 'border-red-500' : 'border-gray-300'
        }`}
        required={required}
      />
      {error && <p className="text-red-600 text-sm mt-1">{error}</p>}
    </div>
  );
}
```

---

### Document Card Component

```tsx
// components/documents/DocumentCard.tsx
import { Document } from '@/lib/types';
import { Button } from '@/components/ui/Button';

interface DocumentCardProps {
  document: Document;
  onDelete: (id: string) => void;
}

export function DocumentCard({ document, onDelete }: DocumentCardProps) {
  const handleChat = () => {
    window.location.href = `/dashboard/chat?docId=${document.id}`;
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between">
      <div>
        <h3 className="font-semibold text-gray-900">{document.name}</h3>
        <p className="text-sm text-gray-600">
          {document.totalPages} pages • {document.totalChunks} chunks
        </p>
        <p className="text-sm text-gray-500">
          Version: {document.versionNumber || 1}
        </p>
        <span
          className={`inline-block px-2 py-1 rounded text-xs font-medium ${
            document.status === 'completed'
              ? 'bg-green-100 text-green-800'
              : document.status === 'processing'
              ? 'bg-yellow-100 text-yellow-800'
              : 'bg-red-100 text-red-800'
          }`}
        >
          {document.status}
        </span>
      </div>
      <div className="flex gap-2">
        <button
          onClick={handleChat}
          className="p-2 text-[#1a5f45] hover:bg-[#e8f5e9] rounded"
          title="Chat with this document"
        >
          💬
        </button>
        <button
          onClick={() => onDelete(document.id)}
          className="p-2 text-red-600 hover:bg-red-50 rounded"
          title="Delete document"
        >
          🗑️
        </button>
      </div>
    </div>
  );
}
```

---

## API Client

```typescript
// lib/api.ts
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem('token');

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || 'Request failed');
  }

  return response.json();
}

export const api = {
  // Auth
  async signup(email: string, password: string) {
    return request<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async login(email: string, password: string) {
    return request<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  // Documents
  async getDocuments() {
    return request<any[]>('/api/documents');
  },

  async uploadDocument(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const token = localStorage.getItem('token');
    const response = await fetch(`${API_URL}/api/documents/upload`, {
      method: 'POST',
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    });

    if (!response.ok) {
      throw new Error('Upload failed');
    }

    return response.json();
  },

  async deleteDocument(id: string) {
    return request(`/api/documents/${id}`, { method: 'DELETE' });
  },

  // Chat
  async chat(params: { query: string; documentIds?: string[] }) {
    return request<any>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },
};
```

---

## TypeScript Types

```typescript
// lib/types.ts
export interface User {
  id: string;
  email: string;
  createdAt: string;
}

export interface Document {
  id: string;
  name: string;
  status: 'processing' | 'completed' | 'failed';
  totalPages: number | null;
  totalChunks: number;
  versionNumber: number;
  activeVersionNumber: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
}

export interface Source {
  chunkId: string;
  content: string;
  documentId: string;
  documentName: string;
  pageNumber: number;
  similarity: number;
  order: number;
  metadata: any;
}
```

---

## Environment Variables

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

---

## Global Styles

```css
/* app/globals.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --primary-green: #1a5f45;
  --primary-green-hover: #144a36;
  --light-green: #e8f5e9;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

/* Custom scrollbar */
::-webkit-scrollbar {
  width: 8px;
}

::-webkit-scrollbar-track {
  background: #f1f1f1;
}

::-webkit-scrollbar-thumb {
  background: #888;
  border-radius: 4px;
}

::-webkit-scrollbar-thumb:hover {
  background: #555;
}
```

---

## Routing Configuration

```typescript
// next.config.js
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  },
};

module.exports = nextConfig;
```

---

## Accessibility Considerations

- All form inputs have associated labels
- Buttons have descriptive text or aria-labels
- Color contrast meets WCAG AA standards
- Keyboard navigation support
- Focus states visible on all interactive elements
- ARIA labels for icon-only buttons
