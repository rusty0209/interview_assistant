import type { ChatMessage, ProviderSettings } from './types';

export class LLMError extends Error {}

interface StreamOptions {
  settings: ProviderSettings;
  system: string;
  messages: ChatMessage[];
  signal?: AbortSignal;
  maxTokens?: number;
  onToken: (token: string) => void;
}

const trimSlash = (url: string) => url.trim().replace(/\/+$/, '');

function splitDataUrl(url: string): { mediaType: string; data: string } {
  const match = url.match(/^data:([^;]+);base64,(.*)$/);
  return match ? { mediaType: match[1], data: match[2] } : { mediaType: 'image/jpeg', data: url };
}

function toOpenAIMessage(m: ChatMessage) {
  if (!m.images?.length) return { role: m.role, content: m.content };
  return {
    role: m.role,
    content: [{ type: 'text', text: m.content }, ...m.images.map((url) => ({ type: 'image_url', image_url: { url } }))],
  };
}

function toAnthropicMessage(m: ChatMessage) {
  if (!m.images?.length) return { role: m.role, content: m.content };
  return {
    role: m.role,
    content: [
      ...m.images.map((url) => {
        const { mediaType, data } = splitDataUrl(url);
        return { type: 'image', source: { type: 'base64', media_type: mediaType, data } };
      }),
      { type: 'text', text: m.content },
    ],
  };
}

function toOllamaMessage(m: ChatMessage) {
  return m.images?.length ? { role: m.role, content: m.content, images: m.images.map((u) => splitDataUrl(u).data) } : { role: m.role, content: m.content };
}

export function activeModel(settings: ProviderSettings): string {
  if (settings.provider === 'openai') return settings.openaiModel;
  if (settings.provider === 'anthropic') return settings.anthropicModel;
  return settings.ollamaModel;
}

export function isConfigured(settings: ProviderSettings): boolean {
  if (settings.provider === 'openai') return !!settings.openaiKey.trim() && !!settings.openaiModel.trim();
  if (settings.provider === 'anthropic') return !!settings.anthropicKey.trim() && !!settings.anthropicModel.trim();
  return !!settings.ollamaUrl.trim() && !!settings.ollamaModel.trim();
}

async function* readLines(res: Response): AsyncGenerator<string> {
  if (!res.body) throw new LLMError('The provider returned an empty response.');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (line) yield line;
    }
  }
  if (buffer.trim()) yield buffer.trim();
}

async function errorFrom(res: Response): Promise<LLMError> {
  let detail = `${res.status} ${res.statusText}`;
  try {
    const text = await res.text();
    const json = JSON.parse(text);
    detail = json?.error?.message || json?.error || json?.message || text || detail;
  } catch {
    /* keep status text */
  }
  if (res.status === 401) detail = `Invalid API key (${detail})`;
  return new LLMError(String(detail));
}

async function safeFetch(url: string, init: RequestInit, provider: ProviderSettings['provider']): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    if (provider === 'ollama') {
      throw new LLMError(
        'Could not reach Ollama. Make sure it is running and was started with OLLAMA_ORIGINS="*" so the browser is allowed to connect.',
      );
    }
    throw new LLMError('Network error while contacting the provider. Check your connection and endpoint URL.');
  }
}

async function streamOpenAI(o: StreamOptions): Promise<string> {
  const { settings } = o;
  const res = await safeFetch(
    `${trimSlash(settings.openaiBaseUrl || 'https://api.openai.com/v1')}/chat/completions`,
    {
      method: 'POST',
      signal: o.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.openaiKey.trim()}` },
      body: JSON.stringify({
        model: settings.openaiModel,
        stream: true,
        ...(settings.openaiModel.startsWith('gpt-5') ? {} : { temperature: settings.temperature }),
        messages: [{ role: 'system', content: o.system }, ...o.messages.map(toOpenAIMessage)],
      }),
    },
    'openai',
  );
  if (!res.ok) throw await errorFrom(res);
  let full = '';
  for await (const line of readLines(res)) {
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (payload === '[DONE]') break;
    const json = JSON.parse(payload);
    if (json.error) throw new LLMError(json.error.message ?? 'OpenAI stream error');
    const token: string | undefined = json.choices?.[0]?.delta?.content;
    if (token) {
      full += token;
      o.onToken(token);
    }
  }
  return full;
}

async function streamAnthropic(o: StreamOptions): Promise<string> {
  const { settings } = o;
  const res = await safeFetch(
    'https://api.anthropic.com/v1/messages',
    {
      method: 'POST',
      signal: o.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.anthropicKey.trim(),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: settings.anthropicModel,
        max_tokens: o.maxTokens ?? 1500,
        temperature: settings.temperature,
        stream: true,
        system: o.system,
        messages: o.messages.map(toAnthropicMessage),
      }),
    },
    'anthropic',
  );
  if (!res.ok) throw await errorFrom(res);
  let full = '';
  for await (const line of readLines(res)) {
    if (!line.startsWith('data:')) continue;
    const json = JSON.parse(line.slice(5).trim());
    if (json.type === 'error') throw new LLMError(json.error?.message ?? 'Claude stream error');
    if (json.type === 'content_block_delta' && json.delta?.text) {
      full += json.delta.text;
      o.onToken(json.delta.text);
    }
  }
  return full;
}

async function streamOllama(o: StreamOptions): Promise<string> {
  const { settings } = o;
  const res = await safeFetch(
    `${trimSlash(settings.ollamaUrl)}/api/chat`,
    {
      method: 'POST',
      signal: o.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.ollamaModel,
        stream: true,
        options: { temperature: settings.temperature },
        messages: [{ role: 'system', content: o.system }, ...o.messages.map(toOllamaMessage)],
      }),
    },
    'ollama',
  );
  if (!res.ok) throw await errorFrom(res);
  let full = '';
  for await (const line of readLines(res)) {
    const json = JSON.parse(line);
    if (json.error) throw new LLMError(json.error);
    const token: string | undefined = json.message?.content;
    if (token) {
      full += token;
      o.onToken(token);
    }
    if (json.done) break;
  }
  return full;
}

export function streamChat(options: StreamOptions): Promise<string> {
  switch (options.settings.provider) {
    case 'openai':
      return streamOpenAI(options);
    case 'anthropic':
      return streamAnthropic(options);
    default:
      return streamOllama(options);
  }
}

export async function testConnection(settings: ProviderSettings): Promise<string> {
  const reply = await streamChat({
    settings,
    system: 'You are a connectivity check. Reply with exactly: Connected.',
    messages: [{ role: 'user', content: 'Ping' }],
    maxTokens: 20,
    onToken: () => undefined,
  });
  return reply.trim() || 'Connected.';
}

export async function listOllamaModels(baseUrl: string): Promise<string[]> {
  const res = await safeFetch(`${trimSlash(baseUrl)}/api/tags`, { method: 'GET' }, 'ollama');
  if (!res.ok) throw await errorFrom(res);
  const json = await res.json();
  return (json.models ?? []).map((m: { name: string }) => m.name);
}
