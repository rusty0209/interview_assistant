import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2, PlugZap, RefreshCw, ShieldCheck, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { PageHeader, Panel } from '@/components/copilot/Panel';
import { usePageEntrance } from '@/hooks/usePageEntrance';
import { MODEL_PRESETS, OLLAMA_PRESETS, PROVIDERS } from '@/lib/copilot/constants';
import { listOllamaModels, testConnection } from '@/lib/copilot/llm';
import { settingsStore } from '@/lib/copilot/store';
import type { ProviderSettings } from '@/lib/copilot/types';
import { cn } from '@/lib/utils';

function SecretInput({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 rounded-xl pr-12 font-mono"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide key' : 'Show key'}
        className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function ModelPicker({ id, value, presets, onChange }: { id: string; value: string; presets: string[]; onChange: (v: string) => void }) {
  return (
    <div className="space-y-3">
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-11 rounded-xl font-mono" spellCheck={false} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Model presets">
        {presets.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onChange(m)}
            aria-pressed={value === m}
            className={cn(
              'rounded-full border px-3 py-1.5 font-mono text-xs transition-colors duration-150',
              value === m ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:border-foreground/40',
            )}
          >
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const ref = useRef<HTMLDivElement>(null);
  usePageEntrance(ref);
  const s = settingsStore.useValue();
  const set = (patch: Partial<ProviderSettings>) => settingsStore.set((prev) => ({ ...prev, ...patch }));
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [ollamaModels, setOllamaModels] = useState<string[] | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);

  useEffect(() => setTestResult(null), [s.provider]);

  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const reply = await testConnection(s);
      setTestResult({ ok: true, text: `Connected. The model replied: “${reply.slice(0, 80)}”` });
    } catch (err) {
      setTestResult({ ok: false, text: (err as Error).message });
    } finally {
      setTesting(false);
    }
  };

  const fetchOllama = async () => {
    setLoadingModels(true);
    try {
      const models = await listOllamaModels(s.ollamaUrl);
      setOllamaModels(models);
      if (!models.length) toast.info('Ollama is running but has no models. Run `ollama pull llama3.1:8b`.');
      else toast.success(`Found ${models.length} local model${models.length > 1 ? 's' : ''}.`);
    } catch (err) {
      setOllamaModels(null);
      toast.error((err as Error).message);
    } finally {
      setLoadingModels(false);
    }
  };

  const clearKeys = () => {
    set({ openaiKey: '', anthropicKey: '' });
    toast.success('API keys removed from this browser.');
  };

  return (
    <div ref={ref} className="mx-auto max-w-[760px]">
      <PageHeader eyebrow="AI provider" title="Choose the model that answers for you" />

      <div className="space-y-6">
        <Panel title="Provider" description="Bring your own OpenAI or Claude key, or run everything locally with Ollama.">
          <div role="radiogroup" aria-label="AI provider" className="grid gap-3 sm:grid-cols-3">
            {PROVIDERS.map((p) => {
              const active = s.provider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => set({ provider: p.id })}
                  className={cn(
                    'rounded-2xl border bg-background p-4 text-left transition-colors duration-200',
                    active ? 'border-2 border-primary' : 'hover:border-foreground/40',
                  )}
                >
                  <span className="flex items-center justify-between">
                    <span className="font-semibold">{p.name}</span>
                    <span className={cn('h-2.5 w-2.5 rounded-full', active ? 'bg-accent' : 'bg-muted')} aria-hidden />
                  </span>
                  <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">{p.blurb}</span>
                </button>
              );
            })}
          </div>
        </Panel>

        {s.provider === 'openai' && (
          <Panel title="OpenAI" description="Create a key at platform.openai.com → API keys.">
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="openai-key">API key</Label>
                <SecretInput id="openai-key" value={s.openaiKey} onChange={(v) => set({ openaiKey: v })} placeholder="sk-..." />
              </div>
              <div className="space-y-2">
                <Label htmlFor="openai-model">Model</Label>
                <ModelPicker id="openai-model" value={s.openaiModel} presets={MODEL_PRESETS.openai} onChange={(v) => set({ openaiModel: v })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="openai-base">API base URL</Label>
                <Input
                  id="openai-base"
                  value={s.openaiBaseUrl}
                  onChange={(e) => set({ openaiBaseUrl: e.target.value })}
                  className="h-11 rounded-xl font-mono"
                />
                <p className="text-xs text-muted-foreground">Keep the default unless you use an OpenAI-compatible endpoint (e.g. Azure proxy, LM Studio).</p>
              </div>
            </div>
          </Panel>
        )}

        {s.provider === 'anthropic' && (
          <Panel title="Anthropic Claude" description="Create a key at console.anthropic.com → API keys.">
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="anthropic-key">API key</Label>
                <SecretInput id="anthropic-key" value={s.anthropicKey} onChange={(v) => set({ anthropicKey: v })} placeholder="sk-ant-..." />
              </div>
              <div className="space-y-2">
                <Label htmlFor="anthropic-model">Model</Label>
                <ModelPicker id="anthropic-model" value={s.anthropicModel} presets={MODEL_PRESETS.anthropic} onChange={(v) => set({ anthropicModel: v })} />
              </div>
            </div>
          </Panel>
        )}

        {s.provider === 'ollama' && (
          <Panel
            title="Ollama (local)"
            description="Runs on your machine. No key needed."
            action={
              <Button variant="outline" size="sm" onClick={fetchOllama} disabled={loadingModels} className="rounded-full !bg-transparent">
                {loadingModels ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                Load local models
              </Button>
            }
          >
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="ollama-url">Ollama URL</Label>
                <Input id="ollama-url" value={s.ollamaUrl} onChange={(e) => set({ ollamaUrl: e.target.value })} className="h-11 rounded-xl font-mono" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ollama-model">Model</Label>
                <ModelPicker id="ollama-model" value={s.ollamaModel} presets={ollamaModels?.length ? ollamaModels : OLLAMA_PRESETS} onChange={(v) => set({ ollamaModel: v })} />
                <p className="text-xs text-muted-foreground">
                  {ollamaModels?.length ? 'Showing models installed on your machine.' : 'Suggested models. Use “Load local models” to list what you have installed.'}
                </p>
              </div>
              <div className="rounded-xl border bg-background p-4">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                  <Terminal className="h-4 w-4" aria-hidden /> Allow this page to reach Ollama
                </p>
                <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
                  Browsers block requests to Ollama unless it allows this site’s origin. Quit Ollama, then start it with:
                </p>
                <pre className="overflow-x-auto rounded-lg bg-primary p-3 font-mono text-xs text-primary-foreground">
{`# macOS / Linux
OLLAMA_ORIGINS="*" ollama serve

# Windows (PowerShell)
$env:OLLAMA_ORIGINS="*"; ollama serve`}
                </pre>
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  If this app is opened over https, some browsers also block http://localhost. Chrome and Edge allow it; Safari may not.
                </p>
              </div>
            </div>
          </Panel>
        )}

        <Panel title="Answer tuning" description="Lower values give steadier, more predictable answers.">
          <div className="flex items-center gap-4">
            <Label htmlFor="temperature" className="w-28 shrink-0">
              Creativity
            </Label>
            <Slider
              id="temperature"
              min={0}
              max={1}
              step={0.1}
              value={[s.temperature]}
              onValueChange={([v]) => set({ temperature: v })}
              aria-label="Creativity (temperature)"
            />
            <span className="w-10 text-right font-mono text-sm tabular-nums">{s.temperature.toFixed(1)}</span>
          </div>
        </Panel>

        <section data-reveal className="rounded-2xl border bg-card p-6 shadow-xs">
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={runTest} disabled={testing} className="rounded-full">
              {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlugZap className="mr-2 h-4 w-4" />}
              Test connection
            </Button>
            <Button variant="outline" onClick={clearKeys} className="rounded-full !bg-transparent">
              Remove saved keys
            </Button>
            <Button asChild variant="ghost" className="rounded-full">
              <Link to="/setup">Continue to interview setup</Link>
            </Button>
          </div>
          <div aria-live="polite">
            {testResult && (
              <p className={cn('mt-4 text-sm leading-relaxed', testResult.ok ? 'text-emerald-700' : 'text-destructive')}>{testResult.text}</p>
            )}
          </div>
          <p className="mt-5 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Keys are stored only in this browser and are sent directly to the provider you select. Settings save automatically.
          </p>
        </section>
      </div>
    </div>
  );
}
