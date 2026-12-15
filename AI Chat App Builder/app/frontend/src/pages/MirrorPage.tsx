import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Markdown from 'markdown-to-jsx';
import { toast } from 'sonner';
import { BrainCircuit, CornerDownRight, Loader2, LogOut, RefreshCw, Send, Sparkles, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { errorMessage, mirrorApi, nowSec, type MirrorSnapshot } from '@/lib/copilot/mirror';
import { cn } from '@/lib/utils';

const POLL_MS = 1500;

export default function MirrorPage() {
  const { user, loading, login, logout } = useAuth();
  const [snapshot, setSnapshot] = useState<MirrorSnapshot | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [nowSecTick, setNowSecTick] = useState(() => nowSec());
  const pollRef = useRef<number>(0);

  const load = useCallback(async () => {
    try {
      const row = await mirrorApi.getState();
      if (row) {
        setSnapshot(JSON.parse(row.state_json) as MirrorSnapshot);
        setUpdatedAt(row.desktop_seen_at ?? null);
      } else {
        setSnapshot(null);
      }
      setError(null);
    } catch (err) {
      setError(errorMessage(err, 'Could not reach your computer.'));
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    load();
    pollRef.current = window.setInterval(load, POLL_MS);
    const tick = window.setInterval(() => setNowSecTick(nowSec()), 5000);
    return () => {
      clearInterval(pollRef.current);
      clearInterval(tick);
    };
  }, [user, load]);

  const send = async (command: 'answer_now' | 'follow_up' | 'coach' | 'ask') => {
    setSending(true);
    try {
      await mirrorApi.sendCommand(command, question.trim());
      if (command === 'ask') setQuestion('');
      toast.success('Sent to your computer.');
      await load();
    } catch (err) {
      toast.error(errorMessage(err, 'Could not send the command.'));
    } finally {
      setSending(false);
    }
  };

  const action = (command: 'answer_now' | 'follow_up' | 'coach', icon: React.ReactNode, label: string) => (
    <Button onClick={() => send(command)} disabled={sending} className="h-12 w-full justify-start rounded-2xl text-[15px]">
      {icon}
      {label}
    </Button>
  );

  const stale = updatedAt ? nowSecTick - updatedAt > 30 : false;

  return (
    <div className="mx-auto max-w-[560px] px-4 pb-16 pt-6">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-accent" aria-hidden />
          <h1 className="text-xl font-bold tracking-[-0.01em]">Mobile Mirror</h1>
        </div>
        {user && (
          <Button variant="ghost" size="sm" onClick={logout} className="rounded-full">
            <LogOut className="mr-2 h-4 w-4" aria-hidden /> Sign out
          </Button>
        )}
      </header>

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking your account…
        </p>
      ) : !user ? (
        <section className="rounded-2xl border bg-card p-6 shadow-xs">
          <h2 className="text-lg font-semibold">Sign in to pair with your computer</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
            Use the same account as the computer running the copilot. Then turn on Mobile Mirror there.
          </p>
          <Button
            className="mt-5 rounded-full"
            onClick={() => {
              localStorage.setItem('copilot.mirrorPending', '1');
              login();
            }}
          >
            Sign in
          </Button>
        </section>
      ) : (
        <>
          <section className="mb-4 rounded-2xl border bg-card p-5 shadow-xs" aria-live="polite">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow">Session</p>
                <p className="truncate text-[15px] font-semibold">{snapshot?.title ?? 'Waiting for your computer'}</p>
              </div>
              <Button size="icon" variant="outline" onClick={load} aria-label="Refresh now" className="shrink-0 rounded-full !bg-transparent">
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className={cn('h-2 w-2 rounded-full', snapshot?.listening ? 'bg-accent' : 'bg-muted-foreground/40')} aria-hidden />
              {snapshot?.listening ? 'Mic listening on your computer' : 'Mic not listening'}
              {snapshot?.model && <span className="font-mono">· {snapshot.model}</span>}
            </div>
            {stale && (
              <p className="mt-2 text-xs text-destructive">
                No update from your computer in over 30 seconds. Check that the copilot tab is open with Mobile Mirror on.
              </p>
            )}
            {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
          </section>

          <section className="mb-5 space-y-2" aria-label="Remote controls">
            {action('answer_now', <Sparkles className="mr-2 h-4 w-4" aria-hidden />, 'Answer now')}
            {action('follow_up', <CornerDownRight className="mr-2 h-4 w-4" aria-hidden />, 'Follow up')}
            {action('coach', <BrainCircuit className="mr-2 h-4 w-4" aria-hidden />, 'Live coach')}
          </section>

          <form
            className="mb-6 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (question.trim()) send('ask');
            }}
          >
            <label htmlFor="mirror-q" className="sr-only">
              Type a question
            </label>
            <Input
              id="mirror-q"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask something specific…"
              className="h-12 rounded-2xl bg-card"
            />
            <Button type="submit" size="icon" className="h-12 w-12 shrink-0 rounded-2xl" aria-label="Send question" disabled={!question.trim() || sending}>
              <Send className="h-4 w-4" />
            </Button>
          </form>

          <section aria-label="Latest answers" className="space-y-3">
            {!snapshot && (
              <p className="rounded-2xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
                Nothing mirrored yet. Turn on Mobile Mirror on your computer and this view fills in automatically.
              </p>
            )}
            {snapshot?.qa.length === 0 && snapshot && (
              <p className="rounded-2xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">No answers yet this session.</p>
            )}
            {snapshot?.qa.map((qa) => (
              <article key={qa.id} className="rounded-2xl bg-[#141414] p-4 text-[#E9EADF]">
                <p className="mb-2 text-xs leading-relaxed text-[#A3A596]">{qa.question}</p>
                <div className="answer-md text-[15px] leading-[1.6]">
                  {qa.answer ? <Markdown options={{ forceBlock: true }}>{qa.answer}</Markdown> : <p className="text-[#A3A596]">Thinking…</p>}
                </div>
              </article>
            ))}
          </section>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            <Link to="/" className="underline underline-offset-4 hover:text-foreground">
              Open the copilot on this device
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
