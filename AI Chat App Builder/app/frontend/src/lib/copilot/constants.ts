import type { AnswerFormat, AnswerLength, AnswerStyle, InterviewProfile, ProviderId, ProviderSettings } from './types';

export const PROVIDERS: { id: ProviderId; name: string; blurb: string }[] = [
  { id: 'openai', name: 'OpenAI', blurb: 'GPT models with your own API key. Fast streaming, strong reasoning.' },
  { id: 'anthropic', name: 'Anthropic Claude', blurb: 'Claude models with your own API key. Careful, well-structured answers.' },
  { id: 'ollama', name: 'Ollama (local)', blurb: 'Run a model on your own machine. Nothing leaves your computer.' },
];

export const MODEL_PRESETS: Record<Exclude<ProviderId, 'ollama'>, string[]> = {
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1', 'gpt-5-mini', 'gpt-5'],
  anthropic: ['claude-3-5-haiku-latest', 'claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest', 'claude-opus-4-20250514'],
};

export const OLLAMA_PRESETS = ['llama3.1:8b', 'llama3.2:3b', 'qwen2.5:7b', 'mistral:7b', 'gemma2:9b'];

export const STYLE_OPTIONS: { id: AnswerStyle; label: string; hint: string }[] = [
  { id: 'concise', label: 'Concise', hint: 'Two-sentence answer plus 3 quick talking points.' },
  { id: 'star', label: 'STAR stories', hint: 'Situation, Task, Action, Result for behavioral questions.' },
  { id: 'technical', label: 'Technical depth', hint: 'Precise explanation, trade-offs, and code when useful.' },
];

export const LENGTH_OPTIONS: { id: AnswerLength; label: string }[] = [
  { id: 'short', label: 'Short (≈20 sec)' },
  { id: 'medium', label: 'Medium (≈45 sec)' },
  { id: 'detailed', label: 'Detailed' },
];

export const FORMAT_OPTIONS: { id: AnswerFormat; label: string }[] = [
  { id: 'bullets', label: 'Bullets' },
  { id: 'spoken', label: 'Spoken script' },
  { id: 'mixed', label: 'Opener + bullets' },
];

export const LANGUAGES: { code: string; label: string }[] = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'zh-CN', label: 'Chinese (Mandarin)' },
];

export const DEFAULT_SETTINGS: ProviderSettings = {
  provider: 'openai',
  openaiKey: '',
  openaiModel: 'gpt-4o-mini',
  openaiBaseUrl: 'https://api.openai.com/v1',
  anthropicKey: '',
  anthropicModel: 'claude-3-5-haiku-latest',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'llama3.1:8b',
  temperature: 0.4,
};

export const DEFAULT_PROFILE: InterviewProfile = {
  jobTitle: '',
  company: '',
  jobDescription: '',
  resume: '',
  extraContext: '',
  style: 'concise',
  answerLength: 'short',
  answerFormat: 'mixed',
  customInstructions: '',
  language: 'en-US',
  autoAnswer: true,
};
