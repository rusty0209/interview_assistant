import { useEffect, useRef, useState } from 'react';
import { errorMessage, mirrorApi, type MirrorCommand, type MirrorSnapshot } from '@/lib/copilot/mirror';

export type MirrorStatus = 'off' | 'connecting' | 'live' | 'error';

const COMMAND_MAX_AGE_MS = 60_000;

/** Publishes the copilot state for the phone and executes commands sent from it. */
export function useMirrorDesktop(enabled: boolean, snapshot: MirrorSnapshot, onCommand: (c: MirrorCommand) => void) {
  const [status, setStatus] = useState<MirrorStatus>('off');
  const [error, setError] = useState<string | null>(null);
  const rowIdRef = useRef<number | null>(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const commandRef = useRef(onCommand);
  commandRef.current = onCommand;
  const inflightRef = useRef(false);
  const dirtyRef = useRef(false);
  const json = JSON.stringify(snapshot);

  const push = useRef(async () => {
    if (inflightRef.current) {
      dirtyRef.current = true;
      return;
    }
    inflightRef.current = true;
    try {
      do {
        dirtyRef.current = false;
        const stateJson = JSON.stringify(snapshotRef.current);
        if (rowIdRef.current == null) {
          const existing = await mirrorApi.getState();
          rowIdRef.current = existing ? existing.id : (await mirrorApi.createState(stateJson)).id;
        }
        await mirrorApi.updateState(rowIdRef.current, stateJson);
      } while (dirtyRef.current);
      setStatus('live');
      setError(null);
    } catch (err) {
      setStatus('error');
      setError(errorMessage(err, 'Could not reach Mobile Mirror.'));
    } finally {
      inflightRef.current = false;
    }
  }).current;

  useEffect(() => {
    if (!enabled) {
      setStatus('off');
      return;
    }
    setStatus((s) => (s === 'live' ? s : 'connecting'));
    const t = setTimeout(push, 500);
    return () => clearTimeout(t);
  }, [enabled, json, push]);

  useEffect(() => {
    if (!enabled) return;
    const heartbeat = setInterval(push, 5000);
    let polling = false;
    const poll = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        const commands = await mirrorApi.pendingCommands();
        for (const c of commands) {
          const age = c.created_at ? Date.now() - new Date(c.created_at).getTime() : 0;
          if (age > COMMAND_MAX_AGE_MS) {
            await mirrorApi.setCommandStatus(c.id, 'expired');
            continue;
          }
          await mirrorApi.setCommandStatus(c.id, 'done');
          commandRef.current(c);
        }
      } catch (err) {
        setStatus('error');
        setError(errorMessage(err, 'Could not read phone commands.'));
      } finally {
        polling = false;
      }
    }, 1500);
    return () => {
      clearInterval(heartbeat);
      clearInterval(poll);
    };
  }, [enabled, push]);

  return { status, error };
}
