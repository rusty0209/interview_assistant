export type ProviderId = 'openai' | 'anthropic' | 'ollama';

export interface ProviderSettings {
  provider: ProviderId;
  openaiKey: string;
  openaiModel: string;
  openaiBaseUrl: string;
  anthropicKey: string;
  anthropicModel: string;
  ollamaUrl: string;
  ollamaModel: string;
  temperature: number;
}

export type AnswerStyle = 'concise' | 'star' | 'technical';
export type AnswerLength = 'short' | 'medium' | 'detailed';
export type AnswerFormat = 'bullets' | 'spoken' | 'mixed';

export interface InterviewProfile {
  jobTitle: string;
  company: string;
  jobDescription: string;
  resume: string;
  extraContext: string;
  style: AnswerStyle;
  answerLength: AnswerLength;
  answerFormat: AnswerFormat;
  customInstructions: string;
  language: string;
  autoAnswer: boolean;
}

export type QAStatus = 'streaming' | 'done' | 'error';
export type QAKind = 'ask' | 'followup' | 'coach' | 'screen' | 'text';

export interface QAEntry {
  id: string;
  question: string;
  answer: string;
  status: QAStatus;
  kind?: QAKind;
  error?: string;
  model: string;
  createdAt: number;
}

export interface TranscriptLine {
  id: string;
  text: string;
  at: number;
  speaker?: 'interviewer' | 'you';
}

export interface Session {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  profile: InterviewProfile;
  transcript: TranscriptLine[];
  qa: QAEntry[];
  debrief?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  /** Image attachments as data URLs (e.g. data:image/jpeg;base64,...). */
  images?: string[];
}
