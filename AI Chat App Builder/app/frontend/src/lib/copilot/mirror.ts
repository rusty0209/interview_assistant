import { client } from '@/lib/api';
import type { QAKind, QAStatus } from './types';

export type MirrorCommandName = 'answer_now' | 'follow_up' | 'coach' | 'ask';

export interface MirrorQA {
  id: string;
  question: string;
  answer: string;
  status: QAStatus;
  kind?: QAKind;
}

export interface MirrorSnapshot {
  title: string;
  model: string;
  listening: boolean;
  qa: MirrorQA[];
}

export interface MirrorCommand {
  id: number;
  command: MirrorCommandName;
  payload?: string | null;
  status: string;
  created_at?: string;
}

export interface MirrorStateRow {
  id: number;
  state_json: string;
  desktop_seen_at?: number | null;
  updated_at?: string;
}

// The web SDK exposes generated entities dynamically.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const entities = client.entities as any;

export const nowSec = () => Math.floor(Date.now() / 1000);

export function errorMessage(err: unknown, fallback: string): string {
  const e = err as { data?: { detail?: string }; response?: { data?: { detail?: string } }; message?: string };
  return e?.data?.detail || e?.response?.data?.detail || e?.message || fallback;
}

export const mirrorApi = {
  async getState(): Promise<MirrorStateRow | null> {
    const res = await entities.mirror_states.query({ query: {}, sort: '-updated_at', limit: 1 });
    return (res?.data?.items?.[0] as MirrorStateRow) ?? null;
  },
  async createState(stateJson: string): Promise<MirrorStateRow> {
    const res = await entities.mirror_states.create({ data: { state_json: stateJson, desktop_seen_at: nowSec() } });
    return res.data as MirrorStateRow;
  },
  async updateState(id: number, stateJson: string): Promise<void> {
    await entities.mirror_states.update({ id: String(id), data: { state_json: stateJson, desktop_seen_at: nowSec() } });
  },
  async pendingCommands(): Promise<MirrorCommand[]> {
    const res = await entities.mirror_commands.query({ query: { status: 'pending' }, sort: 'created_at', limit: 20 });
    return (res?.data?.items as MirrorCommand[]) ?? [];
  },
  async setCommandStatus(id: number, status: 'done' | 'expired'): Promise<void> {
    await entities.mirror_commands.update({ id: String(id), data: { status } });
  },
  async sendCommand(command: MirrorCommandName, payload = ''): Promise<void> {
    await entities.mirror_commands.create({ data: { command, payload, status: 'pending' } });
  },
};
