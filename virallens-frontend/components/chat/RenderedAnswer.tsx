import DOMPurify from 'dompurify';

interface RenderedAnswerProps {
  html: string;
}

/**
 * Render HTML content from the LLM with sanitization to prevent XSS.
 * Citations are styled with a specific class for frontend customization.
 */
export function RenderedAnswer({ html }: RenderedAnswerProps) {
  // Sanitize HTML to prevent XSS attacks
  const cleanHtml = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'strong', 'em', 'u', 'span', 'br', 'blockquote'],
    ALLOWED_ATTR: ['class'],
  });

  return (
    <div
      className="text-sm text-gray-900 leading-relaxed prose prose-sm max-w-none"
      dangerouslySetInnerHTML={{ __html: cleanHtml }}
    />
  );
}
