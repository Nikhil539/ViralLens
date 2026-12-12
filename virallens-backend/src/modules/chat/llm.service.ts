import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../../config/env.js";
import { logger } from "../../lib/logger.js";

export interface LLMChunk {
  content: string;
  documentName: string;
  pageNumber: number;
  pageNumbers?: number[];
  headings?: string[];
}

export interface LLMGenerationOptions {
  query: string;
  chunks: LLMChunk[];
  /** When true, the excerpts contain the full document context and the
   *  user asked for an exhaustive list — the model should compile ALL
   *  matching items rather than summarizing top hits. */
  exhaustiveList?: boolean;
}

/** Detect the user's intent from their query */
function detectIntent(query: string): 'explain' | 'summarize' | 'compare' | 'list' | 'find' | 'general' {
  const q = query.toLowerCase();

  if (/\b(explain|explain to me|explain what|explain how|explain why|describe|describe the|tell me about|give me an overview|what is|what does|how does|how do|how would|what are the|what do you understand by)\b/i.test(q)) {
    return 'explain';
  }
  if (/\b(summarize|summary|summarize the|give me a summary|what's the summary|briefly summarize|overview|in short)\b/i.test(q)) {
    return 'summarize';
  }
  if (/\b(compare|difference|similarities|vs|versus|contrast|how are.*different|how do.*compare)\b/i.test(q)) {
    return 'compare';
  }
  if (/\b(list|lists|listed|listing|enumerate|itemize|outline|all|every|each)\b[\s\S]*\b(problem|problems|statement|statements|requirement|requirements|item|items|task|tasks|issue|issues|risk|risks|action|actions|point|points|section|sections|heading|headings|chapter|chapters|step|steps|feature|features|topic|topics|question|questions|benefit|benefits|limitation|limitations|deliverable|deliverables)s?\b/i.test(q) ||
      /\bwhat (are|were) (all )?the\b/i.test(q) ||
      /\bname all\b/i.test(q)) {
    return 'list';
  }
  if (/\b(find|search|look for|locate|where is|what page|which section|what's the.*for|what's the.*about|tell me the.*of)\b/i.test(q)) {
    return 'find';
  }
  return 'general';
}

export class LLMService {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor() {
    if (!env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is required for LLM generation");
    }
    this.genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
    // Use gemini-3.8-flash for quality explanations
    this.model = this.genAI.getGenerativeModel({ model: "gemini-3.8-flash" });
  }

  private formatPageRange(chunk: LLMChunk): string {
    const pages = chunk.pageNumbers && chunk.pageNumbers.length > 0
      ? chunk.pageNumbers
      : [chunk.pageNumber];
    const min = Math.min(...pages);
    const max = Math.max(...pages);
    return min === max ? `p.${min}` : `pp.${min}-${max}`;
  }

  /**
   * Replace citation markers in the HTML answer with resolved citations
   */
  private resolveCitations(html: string, chunks: LLMChunk[]): string {
    return html.replace(/\[CITATION_(\d+)\]/g, (_match, num) => {
      const chunk = chunks[parseInt(num, 10) - 1];
      if (!chunk) return "";
      return `<span class="citation">[${chunk.documentName}, ${this.formatPageRange(chunk)}]</span>`;
    });
  }

  /**
   * Build a prompt tailored to the user's intent, requesting HTML output
   */
  private buildPrompt(query: string, intent: string, context: string, exhaustiveList: boolean): string {
    const baseRules = `You are a helpful assistant that answers questions based ONLY on the provided document excerpts. Follow these rules strictly:

1. Use ONLY the information from the provided document excerpts below. Do not use any outside knowledge.
2. If the answer cannot be found in the excerpts, say "I couldn't find the answer in your documents."
3. Cite your sources using [CITATION_N] notation where N is the source number (e.g., [CITATION_1], [CITATION_2]). Place each citation right after the claim it supports.
4. DO NOT copy large blocks of text from the documents. Explain in your own words. Use direct quotes only when the user asks for exact wording.
5. Be concise and direct.
6. If the information is insufficient or conflicting, state that clearly.
7. Excerpts begin with a source marker like ||SOURCE:N|DocName|p.N|| — this tells you which document each excerpt comes from. The number N is the source index for citations.
8. Excerpts may contain "[Page N]" markers and section headings — these are location/structure hints only, NOT content. When asked to list items (e.g., problem statements, requirements, action items), list the actual item text extracted from the excerpts. NEVER answer with page numbers or source markers alone.
9. If the requested list may continue beyond the provided excerpts, list everything you found and note that the list may be incomplete.
10. Respond in HTML format. Use semantic HTML tags: <p> for paragraphs, <h3> for section headings, <ul> and <li> for lists, <strong> for emphasis. DO NOT use markdown.`;

    let intentInstructions = '';

    switch (intent) {
      case 'explain':
        intentInstructions = `
11. The user asked for an EXPLANATION. Provide a clear, plain-language explanation that directly addresses their question. Start with a brief conversational introduction, then use headings (<h3>) or bullet lists (<ul><li>) to organize key points. Define technical terms when needed. Focus on the main idea and important details.`;
        break;

      case 'summarize':
        intentInstructions = `
11. The user asked for a SUMMARY. Provide a concise overview that captures the main points without unnecessary detail. Use bullet lists for key items. Keep it to 3-5 main points maximum.`;
        break;

      case 'compare':
        intentInstructions = `
11. The user asked for a COMPARISON. Identify the subjects being compared and show similarities and differences clearly. Use a structured format with headings for each subject.`;
        break;

      case 'list':
        intentInstructions = `
11. The user asked for a LIST. Compile ALL matching items, preserving the document's own wording and ordering. Do not summarize or sample. Each item should be a complete, self-contained statement rendered as a list item (<li>).`;
        break;

      case 'find':
        intentInstructions = `
11. The user asked to FIND a specific detail. Answer directly with the specific information they requested. Include the context around it so it's clear where it came from.`;
        break;

      default:
        intentInstructions = '';
    }

    if (exhaustiveList) {
      intentInstructions += `\n12. The excerpts below contain the FULL document text in order. The user asked for an exhaustive list — compile EVERY matching item. Do not summarize or sample.`;
    }

    return `${baseRules}
${intentInstructions}

DOCUMENT EXCERPTS:
${context}

QUESTION: ${query}

Respond with ONLY the HTML content. No markdown, no JSON wrapper.`;
  }

  /**
   * Generate a grounded answer from retrieved chunks
   * Returns HTML formatted content with citations
   */
  async generateAnswer(options: LLMGenerationOptions): Promise<string> {
    const { query, chunks, exhaustiveList } = options;

    logger.info('LLMService', 'generateAnswer called', { query, chunkCount: chunks.length, exhaustiveList });

    // Check for greetings or casual conversation
    // Use word boundaries to avoid matching substrings like "hi" in "highlighting"
    const greetings = ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'how are you'];
    const queryLower = query.toLowerCase();
    const isGreeting = greetings.some(greeting => {
      const regex = new RegExp(`\\b${greeting}\\b`, 'i');
      return regex.test(queryLower);
    });

    if (isGreeting) {
      logger.info('LLMService', 'Returning greeting response');
      return "<p>Hello! I'm here to help you search through your documents. Please ask a question about your uploaded documents, and I'll find the relevant information for you.</p>";
    }

    // If no chunks found, return explicit refusal
    if (chunks.length === 0) {
      return "<p>I couldn't find any relevant information in your documents to answer this question. Please try rephrasing your question or upload more documents.</p>";
    }

    // Check if chunks have meaningful content (not just page headers)
    const hasMeaningfulContent = chunks.some(chunk => {
      const contentWithoutHeaders = chunk.content
        .replace(/\[Pages? \d+(?:-\d+)?\]/g, '')
        .replace(/^Section headings:.*$/gm, '')
        .trim();
      return contentWithoutHeaders.length > 50; // At least 50 characters of actual content
    });

    if (!hasMeaningfulContent) {
      return "<p>I found references to your documents, but the content appears to be empty or unextractable. This can happen with image-based PDFs (scanned documents). Please try uploading a PDF with selectable text, or use OCR to convert scanned documents first.</p>";
    }

    // Detect user intent
    const intent = detectIntent(query);
    logger.info('LLMService', 'Detected intent', { intent, query });

    // Build context from chunks with source citations.
    // Put doc/page info in a comment marker so the LLM won't copy it into
    // the answer text. Markers are stripped on the frontend for display.
    const SOURCE_MARKER = "||SOURCE:";
    const context = chunks
      .map((chunk, index) => {
        const headings = chunk.headings && chunk.headings.length > 0
          ? `\nSection headings: ${chunk.headings.join(" | ")}`
          : "";
        return `${SOURCE_MARKER}${index + 1}|${chunk.documentName}|${this.formatPageRange(chunk)}||\n${headings}\n${chunk.content}\n`;
      })
      .join("\n");

    // Build intent-aware prompt requesting HTML output
    const prompt = this.buildPrompt(query, intent, context, exhaustiveList ?? false);

    try {
      logger.info('LLMService', 'Starting LLM generation', {
        chunkCount: chunks.length,
        queryLength: query.length,
        intent,
        contextLength: context.length,
      });

      const startTime = Date.now();
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const html = response.text();
      const generationTime = Date.now() - startTime;

      logger.info('LLMService', 'LLM response received', {
        rawHtmlLength: html.length,
        generationTimeMs: generationTime,
      });

      // Resolve citations
      const resolvedHtml = this.resolveCitations(html, chunks);

      logger.info('LLMService', 'Answer generated successfully', {
        finalHtmlLength: resolvedHtml.length,
        totalProcessingTimeMs: Date.now() - startTime,
      });

      return resolvedHtml;
    } catch (error) {
      logger.error('LLMService', 'Failed to generate answer', { error: error instanceof Error ? error.message : String(error) });

      // Fallback: return a simple answer based on chunks
      if (chunks.length > 0) {
        const fallback = `<p>Based on your documents, here are the most relevant passages:</p>
${chunks
  .slice(0, 3)
  .map((chunk) => `<p><strong>[${chunk.documentName}, ${this.formatPageRange(chunk)}]</strong></p><p>${chunk.content}</p>`)
  .join('\n')}`;
        return fallback;
      }

      return "<p>I encountered an error while generating an answer. Please try again.</p>";
    }
  }
}
