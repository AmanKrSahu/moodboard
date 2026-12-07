'use client';

import * as React from 'react';
import { Eye, PenLine } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[0.85em] text-secondary-foreground"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground underline underline-offset-2 hover:opacity-75"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

/**
 * Safe, XSS-free Markdown preview component for Moodboard personal notes.
 */
function MarkdownPreview({
  content,
  className,
}: {
  content: string | null | undefined;
  className?: string;
}) {
  if (!content || !content.trim()) {
    return (
      <p className={cn('text-sm italic text-muted-foreground', className)}>
        No notes recorded yet. Add your key takeaways, context, or next steps.
      </p>
    );
  }

  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      i++;
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={key++} className="mt-3 first:mt-0 text-sm font-semibold text-foreground">
          {renderInline(line.slice(4))}
        </h4>
      );
      i++;
      continue;
    }

    if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={key++} className="mt-3.5 first:mt-0 text-base font-semibold text-foreground">
          {renderInline(line.slice(3))}
        </h3>
      );
      i++;
      continue;
    }

    if (line.startsWith('# ')) {
      blocks.push(
        <h2 key={key++} className="mt-4 first:mt-0 text-lg font-semibold text-foreground">
          {renderInline(line.slice(2))}
        </h2>
      );
      i++;
      continue;
    }

    if (line.startsWith('> ')) {
      blocks.push(
        <blockquote
          key={key++}
          className="border-l border-border pl-3 text-sm italic text-muted-foreground"
        >
          {renderInline(line.slice(2))}
        </blockquote>
      );
      i++;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={key++} className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={key++} className="list-decimal space-y-1 pl-5 text-sm leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3}\s|>\s|[-*]\s|\d+\.\s)/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push(
      <p key={key++} className="text-sm leading-relaxed text-foreground/90">
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return <div className={cn('space-y-2 max-w-[70ch]', className)}>{blocks}</div>;
}

export function MarkdownNotesEditor({
  value,
  onChange,
  placeholder = 'Write takeaways, context, or next steps (supports Markdown)...',
  minHeightClass = 'min-h-[160px]',
  id,
  label,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  id?: string;
  label?: React.ReactNode;
}) {
  const [tab, setTab] = React.useState<'write' | 'preview'>('write');

  const tabsToggle = (
    <TabsList className="h-7 p-0.5">
      <TabsTrigger value="write" className="px-2.5 py-0.5 text-[11px]">
        <PenLine className="h-3 w-3" />
        Write
      </TabsTrigger>
      <TabsTrigger value="preview" className="px-2.5 py-0.5 text-[11px]">
        <Eye className="h-3 w-3" />
        Preview
      </TabsTrigger>
    </TabsList>
  );

  return (
    <Tabs
      value={tab}
      onValueChange={next => setTab(next === 'preview' ? 'preview' : 'write')}
      className="w-full"
    >
      <div className="flex items-center justify-between gap-2">
        {label ? <Label htmlFor={id}>{label}</Label> : null}
        {tabsToggle}
      </div>

      <TabsContent value="write" className="mt-1.5">
        <Textarea
          id={id}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn('font-sans leading-relaxed', minHeightClass)}
        />
      </TabsContent>

      <TabsContent value="preview" className="mt-1.5">
        <div
          className={cn(
            'no-scrollbar rounded-2xl border border-input bg-background px-3.5 py-2.5 text-sm shadow-2xs',
            minHeightClass
          )}
        >
          <MarkdownPreview content={value} />
        </div>
      </TabsContent>
    </Tabs>
  );
}
