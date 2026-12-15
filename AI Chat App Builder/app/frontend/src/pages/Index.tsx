import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { BrainCircuit, Camera, CornerDownRight, ExternalLink, Mic, MicOff, Plus, Send, Sparkles, Square, TextCursorInput, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AnswerCard } from '@/components/copilot/AnswerCard';
import { ZoomPanel } from '@/components/copilot/ZoomPanel';
import { ScreenshotDialog } from '@/components/copilot/ScreenshotDialog';
import { TextDialog } from '@/components/copilot/TextDialog';
import { MirrorControl } from '@/components/copilot/MirrorControl';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useTabAudio } from '@/hooks/useTabAudio';
import { usePageEntrance } from '@/hooks/usePageEntrance';
import { useHotkeys } from '@/hooks/useHotkeys';
import { useMirrorDesktop } from '@/hooks/useMirrorDesktop';
import { LOGO_URL } from '@/lib/copilot/brand';
import { isEmbedded, openInNewTab } from '@/lib/copilot/browser';
import { PROVIDERS, STYLE_OPTIONS } from '@/lib/copilot/constants';
import { activeModel, isConfigured, streamChat } from '@/lib/copilot/llm';
import { MODE_PROMPTS, buildSystemPrompt, formatTranscript, looksLikeQuestion } from '@/lib/copilot/prompt';
import { mirrorStore, profileStore, settingsStore, uid, upsertSession } from '@/lib/copilot/store';
import type { ChatMessage, QAKind, QAEntry, Session, TranscriptLine } from '@/lib/copilot/types';
import type { MirrorCommand } from '@/lib/copilot/mirror';
import { cn } from '@/lib/utils';

function newSession(): Session {
  const now = Date.now();
  const profile = profileStore.get();
  const role = [profile.jobTitle, profile.company].filter(Boolean).join(' · ');
  return {
    id: uid(),
    title: role ? `${role} — ${new Date(now).toLocaleDateString()}` : `Interview — ${new Date(now).toLocaleString()}`,
    createdAt: now,
    updatedAt: now,
    profile,
    transcript: [],
    qa: [],
  };
}

interface AskArgs {
  kind: QAKind;
  label: string;
  userText: string;
  images?: string[];
  system?: string;
  maxTokens?: number;
  withHistory?: boolean;
}

const KIND_TAG: Record<QAKind, string> = { ask: 'Q', followup: 'Follow up', coach: 'Coach', screen: 'Screen', text: 'Text' };

export default function CopilotPage() {
  const ref = useRef<HTMLDivElement>(null);
  usePageEntrance(ref);
  const settings = settingsStore.useValue();
  const profile = profileStore.useValue();
  const mirrorPrefs = mirrorStore.useValue();
  const ready = isConfigured(settings);

  const [session, setSession] = useState<Session>(newSession);
  const [manual, setManual] = useState('');
  const [shotOpen, setShotOpen] = useState(false);
  const [textOpen, setTextOpen] = useState(false);
  const pendingRef = useRef<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const answersTop = useRef<HTMLDivElement>(null);
  const streaming = session.qa[0]?.status === 'streaming';

  useEffect(() => {
    if (!session.qa.length && !session.transcript.length) return;
    const t = setTimeout(() => upsertSession({ ...session, updatedAt: Date.now() }), 400);
    return () => clearTimeout(t);
  }, [session]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const patchQA = (id: string, fn: (qa: QAEntry) => QAEntry) =>
    setSession((s) => ({ ...s, qa: s.qa.map((q) => (q.id === id ? fn(q) : q)) }));

  const ask = useCallback(async ({ kind, label, userText, images, system, maxTokens, withHistory = true }: AskArgs) => {
    const current = settingsStore.get();
    if (!isConfigured(current)) {
      toast.error('Set up an AI provider first.', { description: 'Add an API key or Ollama model in AI provider settings.' });
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    pendingRef.current = [];

    const history: ChatMessage[] = withHistory
      ? sessionRef.current.qa
          .filter((q) => q.status === 'done' && q.answer)
          .slice(0, 3)
          .reverse()
          .flatMap((q) => [
            { role: 'user' as const, content: q.question },
            { role: 'assistant' as const, content: q.answer },
          ])
      : [];

    const entry: QAEntry = {
      id: uid(),
      question: label,
      answer: '',
      status: 'streaming',
      kind,
      model: activeModel(current),
      createdAt: Date.now(),
    };
    setSession((s) => ({
      ...s,
      qa: [entry, ...s.qa.map((q) => (q.status === 'streaming' ? { ...q, status: 'done' as const } : q))],
    }));
    answersTop.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    try {
      await streamChat({
        settings: current,
        system: system ?? buildSystemPrompt(profileStore.get()),
        messages: [...history, { role: 'user', content: userText, images }],
        signal: controller.signal,
        maxTokens,
        onToken: (t) => patchQA(entry.id, (q) => ({ ...q, answer: q.answer + t })),
      });
      patchQA(entry.id, (q) => ({ ...q, status: 'done' }));
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        patchQA(entry.id, (q) => ({ ...q, status: 'done', answer: q.answer || '_Stopped._' }));
      } else {
        patchQA(entry.id, (q) => ({ ...q, status: 'error', error: (err as Error).message }));
      }
    }
  }, []);

  const askQuestion = useCallback(
    (question: string) => ask({ kind: 'ask', label: question, userText: MODE_PROMPTS.ask(question) }),
    [ask],
  );

  const tabAudio = useTabAudio();
  const { isSharing, activeWithin } = tabAudio;

  const onFinal = useCallback(
    (text: string) => {
      const speaker: TranscriptLine['speaker'] = isSharing() ? (activeWithin(2500) ? 'interviewer' : 'you') : undefined;
      setSession((s) => ({ ...s, transcript: [...s.transcript, { id: uid(), text, at: Date.now(), speaker }] }));
      if (speaker === 'you') {
        pendingRef.current = [];
        return;
      }
      pendingRef.current = [...pendingRef.current, text].slice(-4);
      if (profileStore.get().autoAnswer && looksLikeQuestion(text)) {
        askQuestion(pendingRef.current.join(' '));
      }
    },
    [askQuestion, isSharing, activeWithin],
  );

  const speech = useSpeechRecognition(profile.language, onFinal);

  useEffect(() => {
    transcriptEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [session.transcript.length, speech.interim]);

  const heard = () =>
    pendingRef.current.length
      ? pendingRef.current
      : session.transcript
          .filter((t) => t.speaker !== 'you')
          .slice(-2)
          .map((t) => t.text);

  const answerNow = useCallback(() => {
    const text = [...heard(), speech.interim].filter(Boolean).join(' ');
    if (!text.trim()) {
      toast.info('Nothing heard yet. Type the question below, or ask the copilot directly.');
      return;
    }
    askQuestion(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askQuestion, speech.interim, session.transcript]);

  const followUp = useCallback(() => {
    const prev = sessionRef.current.qa.find((q) => (q.kind ?? 'ask') === 'ask' && q.status === 'done');
    if (!prev) {
      toast.info('Ask a question first, then follow up.');
      return;
    }
    const recent = sessionRef.current.transcript.slice(-2).map((t) => t.text).join(' ');
    ask({
      kind: 'followup',
      label: `Follow up on: ${prev.question}`,
      userText: MODE_PROMPTS.followUp(prev.question, recent),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

  const coach = useCallback(() => {
    const lines = sessionRef.current.transcript.slice(-8);
    if (!lines.length) {
      toast.info('Start listening so the coach can follow the conversation.');
      return;
    }
    ask({
      kind: 'coach',
      label: 'Live coaching for the last few minutes',
      userText: MODE_PROMPTS.coach(formatTranscript(lines)),
      maxTokens: 500,
      withHistory: false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

  useHotkeys({
    answerNow,
    followUp,
    coach,
    screenshot: () => setShotOpen(true),
    selectedText: () => setTextOpen(true),
  });

  const onShot = (dataUrl: string, note: string) =>
    ask({ kind: 'screen', label: note || 'Screenshot from my screen', userText: MODE_PROMPTS.screen(note), images: [dataUrl], withHistory: false });

  const onText = (text: string, note: string) =>
    ask({ kind: 'text', label: note || text.slice(0, 120), userText: MODE_PROMPTS.text(text, note), withHistory: false });

  const submitManual = (e: FormEvent) => {
    e.preventDefault();
    if (!manual.trim()) return;
    askQuestion(manual);
    setManual('');
  };

  const onMirrorCommand = useCallback(
    (c: MirrorCommand) => {
      if (c.command === 'answer_now') answerNow();
      else if (c.command === 'follow_up') followUp();
      else if (c.command === 'coach') coach();
      else if (c.command === 'ask' && c.payload?.trim()) askQuestion(c.payload);
    },
    [answerNow, followUp, coach, askQuestion],
  );

  const snapshot = useMemo(
    () => ({
      title: session.title,
      model: activeModel(settings),
      listening: speech.listening,
      qa: session.qa.slice(0, 3).map((q) => ({ id: q.id, question: q.question, answer: q.answer, status: q.status, kind: q.kind })),
    }),
    [session.title, session.qa, settings, speech.listening],
  );
  const mirror = useMirrorDesktop(mirrorPrefs.enabled, snapshot, onMirrorCommand);

  const startNew = () => {
    abortRef.current?.abort();
    speech.stop();
    pendingRef.current = [];
    setSession(newSession());
    toast.success('Started a new session. The previous one is saved in History.');
  };

  const providerName = PROVIDERS.find((p) => p.id === settings.provider)?.name;
  const styleName = STYLE_OPTIONS.find((o) => o.id === profile.style)?.label;

  return (
    <div ref={ref}>
      <div data-reveal className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Live interview copilot</p>
          <h1 className="text-[32px] font-bold leading-[1.05] tracking-[-0.02em] sm:text-[40px]">
            {profile.jobTitle ? `${profile.jobTitle}${profile.company ? ` at ${profile.company}` : ''}` : 'Listen, detect, answer.'}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {providerName} · <span className="font-mono">{activeModel(settings)}</span> · {styleName} · {profile.answerLength ?? 'short'} · auto-answer{' '}
            {profile.autoAnswer ? 'on' : 'off'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <MirrorControl status={mirror.status} error={mirror.error} />
          <Button variant="outline" className="rounded-full !bg-transparent" onClick={startNew}>
            <Plus className="mr-2 h-4 w-4" aria-hidden /> New session
          </Button>
          <Button
            variant="outline"
            className="rounded-full !bg-transparent"
            onClick={() => {
              setSession((s) => ({ ...s, transcript: [] }));
              pendingRef.current = [];
            }}
            disabled={!session.transcript.length}
          >
            <Trash2 className="mr-2 h-4 w-4" aria-hidden /> Clear transcript
          </Button>
        </div>
      </div>

      {!ready && (
        <div data-reveal role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 text-sm shadow-xs">
          <span>No AI provider is configured yet. Add an OpenAI or Claude key, or point to your local Ollama.</span>
          <Button asChild size="sm" className="rounded-full">
            <Link to="/settings">Configure provider</Link>
          </Button>
        </div>
      )}

      <ZoomPanel tabAudio={tabAudio} />

      <div data-reveal className="mb-6 flex flex-wrap gap-2" aria-label="Ask the copilot">
        <Button onClick={() => setTextOpen(true)} className="rounded-full" disabled={!ready}>
          <Sparkles className="mr-2 h-4 w-4" aria-hidden /> Ask AI
        </Button>
        <Button onClick={followUp} variant="outline" className="rounded-full !bg-transparent" disabled={!ready}>
          <CornerDownRight className="mr-2 h-4 w-4" aria-hidden /> Follow up
        </Button>
        <Button onClick={coach} variant="outline" className="rounded-full !bg-transparent" disabled={!ready}>
          <BrainCircuit className="mr-2 h-4 w-4" aria-hidden /> Live coach
        </Button>
        <Button onClick={() => setShotOpen(true)} variant="outline" className="rounded-full !bg-transparent" disabled={!ready}>
          <Camera className="mr-2 h-4 w-4" aria-hidden /> Area screenshot
        </Button>
        <Button onClick={() => setTextOpen(true)} variant="outline" className="rounded-full !bg-transparent" disabled={!ready}>
          <TextCursorInput className="mr-2 h-4 w-4" aria-hidden /> Selected text
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section data-reveal aria-label="Transcript" className="flex min-h-[420px] flex-col rounded-2xl border bg-card shadow-xs lg:col-span-5 lg:h-[calc(100vh-15rem)]">
          <div className="flex items-center justify-between gap-3 border-b p-4">
            <h2 className="text-lg font-semibold">Transcript</h2>
            {speech.supported ? (
              <Button
                onClick={speech.listening ? speech.stop : speech.start}
                className={cn('rounded-full', speech.listening && 'bg-accent text-accent-foreground hover:bg-accent/90')}
                aria-pressed={speech.listening}
              >
                {speech.listening ? (
                  <>
                    <span className="mic-pulse mr-2 h-2.5 w-2.5 rounded-full bg-white" aria-hidden />
                    Listening — stop
                  </>
                ) : (
                  <>
                    <Mic className="mr-2 h-4 w-4" aria-hidden /> Start listening
                  </>
                )}
              </Button>
            ) : (
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <MicOff className="h-4 w-4" aria-hidden /> Use Chrome or Edge for live listening
              </span>
            )}
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {speech.error && (
              <div className="rounded-xl bg-destructive/10 p-3">
                <p className="text-sm leading-relaxed text-destructive">{speech.error}</p>
                {isEmbedded() && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2 h-8 rounded-full !bg-transparent text-xs"
                    onClick={() => {
                      if (!openInNewTab()) toast.error('Your browser blocked the new tab. Allow pop-ups for this site and try again.');
                    }}
                  >
                    <ExternalLink className="mr-1.5 h-3 w-3" aria-hidden /> Open app in a new tab
                  </Button>
                )}
              </div>
            )}
            {!session.transcript.length && !speech.interim && (
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                Open your Zoom meeting above, then press <strong className="text-foreground">Start listening</strong>. Keep Zoom on speakers so the
                microphone hears the interviewer. Questions are detected automatically.
              </p>
            )}
            {session.transcript.map((line) => (
              <div key={line.id} className="flex gap-3">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                  {new Date(line.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
                <p className="text-[15px] leading-relaxed">
                  {line.speaker && (
                    <span className={cn('mr-1.5 font-semibold', line.speaker === 'you' ? 'text-muted-foreground' : 'text-foreground')}>
                      {line.speaker === 'you' ? 'You:' : 'Interviewer:'}
                    </span>
                  )}
                  {line.text}
                  {line.speaker !== 'you' && looksLikeQuestion(line.text) && (
                    <span className="ml-2 rounded-full border border-accent px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-foreground">
                      question
                    </span>
                  )}
                </p>
              </div>
            ))}
            {speech.interim && <p className="pl-[4.25rem] text-[15px] italic text-muted-foreground">{speech.interim}</p>}
            <div ref={transcriptEnd} />
          </div>
          <div className="space-y-3 border-t p-4">
            <Button onClick={answerNow} variant="secondary" className="w-full rounded-full" disabled={!ready}>
              <Sparkles className="mr-2 h-4 w-4" aria-hidden /> Answer now from what was heard
            </Button>
            <form onSubmit={submitManual} className="flex gap-2">
              <label htmlFor="manual-q" className="sr-only">
                Type a question
              </label>
              <Input
                id="manual-q"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                placeholder="Or type a question…"
                className="h-11 rounded-full bg-background"
              />
              <Button type="submit" size="icon" className="h-11 w-11 shrink-0 rounded-full" aria-label="Ask this question" disabled={!manual.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </section>

        <section
          data-reveal
          aria-label="Suggested answers"
          className="flex min-h-[420px] flex-col rounded-3xl bg-[#141414] text-[#E9EADF] shadow-lg lg:col-span-7 lg:h-[calc(100vh-15rem)]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 p-5">
            <h2 className="text-lg font-semibold">Suggested answers</h2>
            {streaming && (
              <Button size="sm" onClick={() => abortRef.current?.abort()} className="rounded-full bg-[#E9EADF] text-[#141414] hover:bg-white">
                <Square className="mr-2 h-3.5 w-3.5" aria-hidden /> Stop
              </Button>
            )}
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite" aria-busy={streaming}>
            <div ref={answersTop} />
            {session.qa.length ? (
              session.qa.map((qa) => (
                <AnswerCard
                  key={qa.id}
                  qa={qa}
                  onRetry={(item) => ask({ kind: item.kind ?? 'ask', label: item.question, userText: MODE_PROMPTS.ask(item.question) })}
                />
              ))
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
                <img src={LOGO_URL} alt="" className="mb-6 h-14 w-14 rounded-full bg-[#E9EADF] object-contain p-2" />
                <p className="max-w-md font-serif text-xl leading-snug text-[#E9EADF]">
                  “Take a breath. Your next answer will be waiting here before you need it.”
                </p>
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#A3A596]">
                  Ask AI, follow up, coach, screenshots and selected text all land here. The newest is always on top.
                </p>
                <p className="mt-4 font-mono text-[11px] text-[#7d7f74]">Shortcuts work while this tab is focused</p>
              </div>
            )}
          </div>
        </section>
      </div>

      <ScreenshotDialog open={shotOpen} onOpenChange={setShotOpen} onSubmit={onShot} />
      <TextDialog open={textOpen} onOpenChange={setTextOpen} onSubmit={onText} />
    </div>
  );
}
