import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Markdown from 'markdown-to-jsx';
import { toast } from 'sonner';
import { Download, Loader2, NotebookPen, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { AnswerCard } from '@/components/copilot/AnswerCard';
import { PageHeader } from '@/components/copilot/Panel';
import { usePageEntrance } from '@/hooks/usePageEntrance';
import { activeModel, isConfigured, streamChat } from '@/lib/copilot/llm';
import { buildDebriefInput, buildDebriefSystem, sessionToMarkdown } from '@/lib/copilot/prompt';
import { deleteSession, sessionsStore, settingsStore, upsertSession } from '@/lib/copilot/store';
import type { Session } from '@/lib/copilot/types';
import { cn } from '@/lib/utils';

function exportSession(session: Session) {
  const blob = new Blob([sessionToMarkdown(session)], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${session.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'interview'}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function HistoryPage() {
  const ref = useRef<HTMLDivElement>(null);
  usePageEntrance(ref);
  const sessions = sessionsStore.useValue();
  const sorted = useMemo(() => [...sessions].sort((a, b) => b.updatedAt - a.updatedAt), [sessions]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [debriefing, setDebriefing] = useState(false);
  const selected = sorted.find((s) => s.id === selectedId) ?? sorted[0];

  const generateDebrief = async (session: Session) => {
    const settings = settingsStore.get();
    if (!isConfigured(settings)) {
      toast.error('Set up an AI provider first.');
      return;
    }
    setDebriefing(true);
    const id = session.id;
    try {
      let text = '';
      await streamChat({
        settings,
        system: buildDebriefSystem(session.profile),
        messages: [{ role: 'user', content: buildDebriefInput(session) }],
        maxTokens: 2000,
        onToken: (t) => {
          text += t;
          sessionsStore.set((list) => list.map((s) => (s.id === id ? { ...s, debrief: text } : s)));
        },
      });
      const latest = sessionsStore.get().find((s) => s.id === id);
      if (latest) upsertSession({ ...latest, debrief: text, updatedAt: Date.now() });
      toast.success('Debrief ready.');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setDebriefing(false);
    }
  };

  if (!sorted.length) {
    return (
      <div ref={ref} className="mx-auto max-w-[760px]">
        <PageHeader eyebrow="History" title="Past sessions" />
        <div data-reveal className="rounded-2xl border bg-card p-10 text-center shadow-xs">
          <h2 className="text-xl font-semibold">No sessions yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
            Each interview you run is saved here automatically, with every question and suggested answer.
          </p>
          <Button asChild className="mt-6 rounded-full">
            <Link to="/">Start a session</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref}>
      <PageHeader eyebrow="History" title="Past sessions" />
      <div className="grid gap-6 lg:grid-cols-12">
        <nav data-reveal aria-label="Sessions" className="space-y-2 lg:col-span-4">
          {sorted.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedId(s.id)}
              aria-current={selected?.id === s.id}
              className={cn(
                'w-full rounded-2xl border bg-card p-4 text-left transition-colors duration-200',
                selected?.id === s.id ? 'border-2 border-primary' : 'hover:border-foreground/40',
              )}
            >
              <span className="block font-semibold leading-snug">{s.title}</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {new Date(s.updatedAt).toLocaleString()} · <span className="tabular-nums">{s.qa.length}</span> answer{s.qa.length === 1 ? '' : 's'}
                {s.debrief ? ' · debrief' : ''}
              </span>
            </button>
          ))}
        </nav>

        {selected && (
          <section data-reveal aria-label="Session detail" className="rounded-3xl bg-[#141414] p-6 text-[#E9EADF] shadow-lg lg:col-span-8">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">{selected.title}</h2>
                <p className="mt-1 text-sm text-[#A3A596]">
                  {new Date(selected.createdAt).toLocaleString()} · {selected.transcript.length} transcript lines
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => generateDebrief(selected)}
                  disabled={debriefing}
                  className="rounded-full bg-[#E9EADF] text-[#141414] hover:bg-white"
                >
                  {debriefing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <NotebookPen className="mr-2 h-4 w-4" aria-hidden />}
                  {selected.debrief ? 'Regenerate debrief' : 'Session debrief'}
                </Button>
                <Button size="sm" onClick={() => exportSession(selected)} className="rounded-full bg-[#E9EADF] text-[#141414] hover:bg-white">
                  <Download className="mr-2 h-4 w-4" aria-hidden /> Export
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="outline" className="rounded-full border-white/20 !bg-transparent text-[#E9EADF] hover:!bg-white/10 hover:text-white">
                      <Trash2 className="mr-2 h-4 w-4" aria-hidden /> Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete this session?</AlertDialogTitle>
                      <AlertDialogDescription>The transcript, answers and debrief will be permanently removed from this browser.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Keep it</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => {
                          deleteSession(selected.id);
                          setSelectedId(null);
                          toast.success('Session deleted.');
                        }}
                      >
                        Delete session
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>

            {selected.debrief && (
              <div className="mb-6 rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10">
                <p className="eyebrow mb-3 text-[#A3A596]">Debrief · {activeModel(settingsStore.get())}</p>
                <div className="answer-md text-[15px] leading-[1.7]">
                  <Markdown options={{ forceBlock: true }}>{selected.debrief}</Markdown>
                </div>
              </div>
            )}

            <div className="space-y-4">
              {selected.qa.length ? (
                selected.qa.map((qa) => <AnswerCard key={qa.id} qa={{ ...qa, status: qa.status === 'streaming' ? 'done' : qa.status }} />)
              ) : (
                <p className="text-sm text-[#A3A596]">No answers were generated in this session.</p>
              )}
            </div>
            {selected.transcript.length > 0 && (
              <details className="mt-6 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
                <summary className="cursor-pointer text-sm font-medium">Full transcript</summary>
                <ul className="mt-3 space-y-2">
                  {selected.transcript.map((t) => (
                    <li key={t.id} className="flex gap-3 text-sm leading-relaxed">
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#A3A596]">{new Date(t.at).toLocaleTimeString()}</span>
                      <span>
                        {t.speaker && <strong className="mr-1.5 font-medium">{t.speaker === 'you' ? 'You:' : 'Interviewer:'}</strong>}
                        {t.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
