import { useState } from 'react';
import Markdown from 'markdown-to-jsx';
import { toast } from 'sonner';
import { Check, Copy, RotateCcw } from 'lucide-react';
import type { QAEntry, QAKind } from '@/lib/copilot/types';

export const KIND_LABEL: Record<QAKind, string> = {
  ask: 'Q',
  followup: 'Follow up',
  coach: 'Coach',
  screen: 'Screen',
  text: 'Text',
};

export function AnswerCard({ qa, onRetry }: { qa: QAEntry; onRetry?: (qa: QAEntry) => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(qa.answer);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Clipboard is not available.');
    }
  };

  return (
    <article className="rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10">
      <div className="mb-3 flex items-start justify-between gap-3">
        <p className="text-sm leading-relaxed text-[#A3A596]">
          <span className="mr-2 rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.1em] text-accent-foreground">
            {KIND_LABEL[qa.kind ?? 'ask']}
          </span>
          {qa.question}
        </p>
        <div className="flex shrink-0 gap-1">
          {qa.status === 'error' && onRetry && (
            <button
              type="button"
              onClick={() => onRetry(qa)}
              aria-label="Retry"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#A3A596] hover:bg-white/10 hover:text-[#E9EADF]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          {qa.answer && (
            <button
              type="button"
              onClick={copy}
              aria-label="Copy answer"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#A3A596] hover:bg-white/10 hover:text-[#E9EADF]"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>
      {qa.answer ? (
        <div className="answer-md text-[17px] leading-[1.65] text-[#E9EADF]">
          <Markdown options={{ forceBlock: true }}>{qa.answer}</Markdown>
          {qa.status === 'streaming' && <span className="caret-blink ml-0.5 inline-block h-4 w-2 translate-y-0.5 bg-accent" aria-hidden />}
        </div>
      ) : qa.status === 'streaming' ? (
        <p className="text-[15px] text-[#A3A596]">Thinking…</p>
      ) : null}
      {qa.status === 'error' && <p className="mt-2 text-sm leading-relaxed text-[#F7A1AC]">{qa.error}</p>}
      <p className="mt-3 font-mono text-[11px] text-[#8d8f84]">{qa.model}</p>
    </article>
  );
}
