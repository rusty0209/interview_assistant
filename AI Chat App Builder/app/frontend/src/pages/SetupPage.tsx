import { useRef, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { FileUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PageHeader, Panel } from '@/components/copilot/Panel';
import { usePageEntrance } from '@/hooks/usePageEntrance';
import { DEFAULT_PROFILE, FORMAT_OPTIONS, LANGUAGES, LENGTH_OPTIONS, STYLE_OPTIONS } from '@/lib/copilot/constants';
import { profileStore } from '@/lib/copilot/store';
import type { InterviewProfile } from '@/lib/copilot/types';
import { cn } from '@/lib/utils';

export default function SetupPage() {
  const ref = useRef<HTMLDivElement>(null);
  usePageEntrance(ref);
  const p = profileStore.useValue();
  const set = (patch: Partial<InterviewProfile>) => profileStore.set((prev) => ({ ...prev, ...patch }));
  const fileRef = useRef<HTMLInputElement>(null);

  const loadResume = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 500_000) {
      toast.error('That file is too large. Paste the text of your resume instead.');
      return;
    }
    set({ resume: (await file.text()).trim() });
    toast.success(`Loaded ${file.name}`);
  };

  return (
    <div ref={ref} className="mx-auto max-w-[760px]">
      <PageHeader eyebrow="Interview setup" title="Give the copilot your context">
        <Button
          variant="outline"
          className="rounded-full !bg-transparent"
          onClick={() => {
            profileStore.set(DEFAULT_PROFILE);
            toast.success('Interview setup cleared.');
          }}
        >
          Reset fields
        </Button>
      </PageHeader>

      <div className="space-y-6">
        <Panel title="The role" description="Answers are tailored to this job and company.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-title">Job title</Label>
              <Input id="job-title" value={p.jobTitle} onChange={(e) => set({ jobTitle: e.target.value })} placeholder="Senior Frontend Engineer" className="h-11 rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company">Company</Label>
              <Input id="company" value={p.company} onChange={(e) => set({ company: e.target.value })} placeholder="Northwind Health" className="h-11 rounded-xl" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="jd">Job description</Label>
              <Textarea
                id="jd"
                value={p.jobDescription}
                onChange={(e) => set({ jobDescription: e.target.value })}
                placeholder="Paste the responsibilities and requirements from the posting."
                className="min-h-[140px] rounded-xl"
              />
            </div>
          </div>
        </Panel>

        <Panel
          title="About you"
          description="Your resume lets the copilot cite real projects, numbers, and experience."
          action={
            <>
              <input ref={fileRef} type="file" accept=".txt,.md,text/plain,text/markdown" className="hidden" onChange={loadResume} />
              <Button variant="outline" size="sm" className="rounded-full !bg-transparent" onClick={() => fileRef.current?.click()}>
                <FileUp className="mr-2 h-4 w-4" aria-hidden /> Load .txt / .md
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="resume">Resume / background</Label>
              <Textarea
                id="resume"
                value={p.resume}
                onChange={(e) => set({ resume: e.target.value })}
                placeholder="Experience, key projects with outcomes, skills, education."
                className="min-h-[200px] rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="extra">Extra notes</Label>
              <Textarea
                id="extra"
                value={p.extraContext}
                onChange={(e) => set({ extraContext: e.target.value })}
                placeholder="E.g. salary expectation, why you are leaving, stories you want to tell."
                className="min-h-[100px] rounded-xl"
              />
            </div>
          </div>
        </Panel>

        <Panel title="Answer style" description="How suggestions should be structured.">
          <div role="radiogroup" aria-label="Answer style" className="grid gap-3 sm:grid-cols-3">
            {STYLE_OPTIONS.map((o) => {
              const active = p.style === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => set({ style: o.id })}
                  className={cn(
                    'rounded-2xl border bg-background p-4 text-left transition-colors duration-200',
                    active ? 'border-2 border-primary' : 'hover:border-foreground/40',
                  )}
                >
                  <span className="flex items-center justify-between font-semibold">
                    {o.label}
                    <span className={cn('h-2.5 w-2.5 rounded-full', active ? 'bg-accent' : 'bg-muted')} aria-hidden />
                  </span>
                  <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">{o.hint}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="length">Answer length</Label>
              <Select value={p.answerLength ?? 'short'} onValueChange={(v) => set({ answerLength: v as InterviewProfile['answerLength'] })}>
                <SelectTrigger id="length" className="h-11 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LENGTH_OPTIONS.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="format">Answer format</Label>
              <Select value={p.answerFormat ?? 'mixed'} onValueChange={(v) => set({ answerFormat: v as InterviewProfile['answerFormat'] })}>
                <SelectTrigger id="format" className="h-11 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FORMAT_OPTIONS.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-6 space-y-2">
            <Label htmlFor="custom">Customize answers</Label>
            <Textarea
              id="custom"
              value={p.customInstructions}
              onChange={(e) => set({ customInstructions: e.target.value })}
              placeholder="E.g. “Never mention my current employer by name”, “Use metrics from my resume”, “Keep sentences under 15 words”."
              className="min-h-[90px] rounded-xl"
            />
            <p className="text-xs text-muted-foreground">These instructions are sent with every answer.</p>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="language">Interview language</Label>
              <Select value={p.language} onValueChange={(v) => set({ language: v })}>
                <SelectTrigger id="language" className="h-11 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l.code} value={l.code}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Used for speech recognition and answers.</p>
            </div>
            <div className="flex items-start justify-between gap-4 rounded-xl border bg-background p-4">
              <div>
                <Label htmlFor="auto">Auto-answer detected questions</Label>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Off: only answer when you press “Answer now”.</p>
              </div>
              <Switch id="auto" checked={p.autoAnswer} onCheckedChange={(v) => set({ autoAnswer: v })} />
            </div>
          </div>
        </Panel>

        <div data-reveal className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">Everything saves automatically in this browser.</p>
          <Button asChild className="rounded-full">
            <Link to="/">Open the live copilot</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
