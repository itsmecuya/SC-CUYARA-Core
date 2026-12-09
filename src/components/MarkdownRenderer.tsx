import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import { resolveMarkdownHref, resolveMarkdownImageSrc } from '../core/githubReadme';
import { Check, Copy, ExternalLink, ImageOff } from 'lucide-react';

const CUYARA_SANITIZE_SCHEMA = {
  ...defaultSchema,
  tagNames: [
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'p',
    'div',
    'span',
    'br',
    'hr',
    'strong',
    'b',
    'em',
    'i',
    'del',
    's',
    'blockquote',
    'pre',
    'code',
    'ul',
    'ol',
    'li',
    'input',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'a',
    'img',
    'sub',
    'sup',
  ],
  attributes: {
    '*': [],
    div: ['align'],
    p: ['align'],
    h1: ['align'],
    h2: ['align'],
    h3: ['align'],
    a: ['href', 'title'],
    img: ['src', 'alt', 'title', 'width', 'height'],
    code: ['className'],
    input: ['type', 'checked', 'disabled'],
    th: ['align'],
    td: ['align'],
  },
  protocols: {
    href: ['http', 'https'],
    src: ['https'],
  },
};

const SafeMarkdownImage: React.FC<{
  src?: string;
  alt?: string;
  title?: string;
  width?: string | number;
  height?: string | number;
}> = ({ src, alt, title, width, height }) => {
  const [failed, setFailed] = useState(false);
  const safeSrc = resolveMarkdownImageSrc(src);

  if (!safeSrc || failed) {
    return (
      <span className="my-1 inline-flex items-center gap-1.5 rounded-md border border-[#302833] bg-[#1C1720] px-2.5 py-1 text-xs text-[#AAA1AC]">
        <ImageOff className="h-3.5 w-3.5 text-[#E92E9A]" aria-hidden="true" />
        <span>{alt || 'Image'}</span>
      </span>
    );
  }

  const isBadge =
    safeSrc.includes('img.shields.io') ||
    safeSrc.includes('badgen.net') ||
    safeSrc.includes('readme-typing-svg');

  return (
    <img
      src={safeSrc}
      alt={alt ?? ''}
      title={title}
      width={width}
      height={height}
      loading="lazy"
      onError={() => setFailed(true)}
      className={
        isBadge
          ? 'inline-block max-w-full align-middle my-1 mx-0.5 rounded'
          : 'my-3 inline-block max-w-full rounded-lg border border-[#302833]/70'
      }
    />
  );
};

function renderSyntaxTokens(code: string): React.ReactNode {
  const tokenRe =
    /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|async|await|import|export|from|if|else|for|while|class|interface|type|fun|val|package|override|suspend|true|false|null|undefined)\b|\b\d+(?:\.\d+)?\b)/g;

  const lines = code.split('\n');
  return lines.map((line, lineIdx) => {
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    tokenRe.lastIndex = 0;
    let match: RegExpExecArray | null;
    let tokIdx = 0;

    while ((match = tokenRe.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }
      const token = match[0];
      let cls = 'text-[#F6F2F6]';
      if (token.startsWith('//') || token.startsWith('#') || token.startsWith('/*')) {
        cls = 'text-[#AAA1AC] italic';
      } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) {
        cls = 'text-[#35C98A]';
      } else if (/^\d/.test(token)) {
        cls = 'text-[#F0B44D]';
      } else {
        cls = 'text-[#F44BAA] font-medium';
      }
      parts.push(
        <span key={`${lineIdx}-${tokIdx++}`} className={cls}>
          {token}
        </span>
      );
      lastIndex = tokenRe.lastIndex;
    }

    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }

    return (
      <React.Fragment key={lineIdx}>
        {parts}
        {lineIdx < lines.length - 1 ? '\n' : ''}
      </React.Fragment>
    );
  });
}

const CodeBlock: React.FC<{ language?: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="my-4 w-full max-w-full overflow-hidden rounded-xl border border-[#302833] bg-[#09090B]">
      <div className="flex items-center justify-between border-b border-[#302833] bg-[#1C1720]/70 px-3.5 py-2">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#AAA1AC]">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-[#AAA1AC] hover:text-[#F6F2F6]"
        >
          {copied ? (
            <Check className="h-3 w-3 text-[#35C98A]" aria-hidden="true" />
          ) : (
            <Copy className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="w-full max-w-full overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#F6F2F6]">
        <code>{renderSyntaxTokens(code)}</code>
      </pre>
    </div>
  );
};

interface MarkdownRendererProps {
  markdown: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ markdown }) => {
  return (
    <div className="cuyara-markdown min-w-0 w-full max-w-full space-y-4 text-sm leading-relaxed text-[#F6F2F6] [overflow-wrap:anywhere]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, CUYARA_SANITIZE_SCHEMA]]}
        components={{
          div: ({ node: _node, ...props }) => {
            const align = (props as { align?: string }).align;
            return (
              <div
                {...props}
                className={
                  align === 'center'
                    ? 'flex min-w-0 max-w-full flex-col items-center text-center gap-2 my-3'
                    : 'my-2 min-w-0 max-w-full'
                }
              />
            );
          },
          h1: ({ children }) => (
            <h1 className="font-display mt-6 mb-3 border-b border-[#302833] pb-2.5 text-2xl font-extrabold tracking-tight text-[#F6F2F6] sm:text-3xl">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="font-display mt-7 mb-3 border-b border-[#302833] pb-2 text-xl font-bold tracking-tight text-[#F6F2F6]">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="font-display mt-5 mb-2 text-lg font-semibold text-[#F6F2F6]">
              {children}
            </h3>
          ),
          h4: ({ children }) => (
            <h4 className="font-display mt-4 mb-1.5 text-base font-semibold text-[#F6F2F6]">
              {children}
            </h4>
          ),
          h5: ({ children }) => (
            <h5 className="font-display mt-3 mb-1 text-sm font-semibold text-[#F44BAA]">
              {children}
            </h5>
          ),
          h6: ({ children }) => (
            <h6 className="font-display mt-3 mb-1 text-xs font-semibold uppercase tracking-wider text-[#AAA1AC]">
              {children}
            </h6>
          ),
          p: ({ children }) => (
            <p className="max-w-full text-sm leading-relaxed text-[#F6F2F6]/90 break-words [overflow-wrap:anywhere]">
              {children}
            </p>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-[#F6F2F6]">{children}</strong>
          ),
          em: ({ children }) => <em className="italic text-[#F6F2F6]/90">{children}</em>,
          del: ({ children }) => (
            <del className="line-through text-[#AAA1AC]">{children}</del>
          ),
          sub: ({ children }) => (
            <sub className="text-xs text-[#AAA1AC]">{children}</sub>
          ),
          sup: ({ children }) => (
            <sup className="text-xs text-[#AAA1AC]">{children}</sup>
          ),
          hr: () => <hr className="my-6 border-t border-[#302833]" />,
          blockquote: ({ children }) => (
            <blockquote className="my-4 rounded-r-lg border-l-2 border-[#E92E9A] bg-[#1C1720]/70 px-4 py-3 text-sm text-[#AAA1AC]">
              {children}
            </blockquote>
          ),
          ul: ({ children }) => (
            <ul className="my-3 list-disc space-y-1.5 pl-6 text-sm text-[#F6F2F6]/90">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="my-3 list-decimal space-y-1.5 pl-6 text-sm text-[#F6F2F6]/90">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          input: ({ type, checked }) => {
            if (type !== 'checkbox') return null;
            return (
              <input
                type="checkbox"
                checked={Boolean(checked)}
                readOnly
                disabled
                aria-label={checked ? 'Completed task' : 'Pending task'}
                className="mr-2 h-3.5 w-3.5 align-middle accent-[#E92E9A]"
              />
            );
          },
          a: ({ href, children, title }) => {
            const safeHref = resolveMarkdownHref(href);
            if (!safeHref) {
              return <span className="text-[#AAA1AC]">{children}</span>;
            }
            const isAnchor = safeHref.startsWith('#');
            return (
              <a
                href={safeHref}
                title={title}
                target={isAnchor ? undefined : '_blank'}
                rel={isAnchor ? undefined : 'noopener noreferrer'}
                className="inline break-words [overflow-wrap:anywhere] font-medium text-[#F44BAA] underline decoration-[#E92E9A]/40 underline-offset-2 transition-colors hover:text-[#F6F2F6]"
              >
                {children}
              </a>
            );
          },
          img: ({ src, alt, title, width, height }) => (
            <SafeMarkdownImage
              src={src}
              alt={alt}
              title={title}
              width={width}
              height={height}
            />
          ),
          table: ({ children }) => (
            <div className="my-4 w-full max-w-full overflow-x-auto rounded-xl border border-[#302833] bg-[#09090B]/80">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-[#302833] bg-[#1C1720] text-[#F6F2F6]">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-[#302833]">{children}</tbody>
          ),
          tr: ({ children }) => <tr className="hover:bg-[#1C1720]/40">{children}</tr>,
          th: ({ children }) => (
            <th className="px-4 py-2.5 font-display text-xs font-semibold uppercase tracking-wider text-[#F6F2F6] whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-4 py-2.5 align-top text-xs leading-relaxed text-[#AAA1AC] sm:text-sm">
              {children}
            </td>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const text = String(children).replace(/\n$/, '');
            const match = /language-(\w+)/.exec(className || '');
            const isMultiline = Boolean(match) || text.includes('\n');
            if (isMultiline) {
              return <CodeBlock language={match?.[1]} code={text} />;
            }
            return (
              <code className="break-words [overflow-wrap:anywhere] rounded border border-[#302833] bg-[#1C1720] px-1.5 py-0.5 font-mono text-xs text-[#F44BAA]">
                {text}
              </code>
            );
          },
        }}
      >
        {markdown}
      </ReactMarkdown>

      <div className="sr-only" aria-hidden="true">
        <ExternalLink />
      </div>
    </div>
  );
};
