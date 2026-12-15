import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Camera, ExternalLink, Loader2, MonitorX, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { captureErrorMessage, isEmbedded, openInNewTab } from '@/lib/copilot/browser';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const MAX_EDGE = 1600;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function ScreenshotDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (dataUrl: string, note: string) => void;
}) {
  const streamRef = useRef<MediaStream | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [sel, setSel] = useState<Rect | null>(null);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  const stopSharing = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLive(false);
  };

  const capture = async () => {
    setError(null);
    setBusy(true);
    try {
      let stream = streamRef.current;
      if (!stream || !stream.active) {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        stream.getVideoTracks()[0]?.addEventListener('ended', () => {
          streamRef.current = null;
          setLive(false);
        });
        streamRef.current = stream;
        setLive(true);
      }
      const video = document.createElement('video');
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0);
      video.pause();
      video.srcObject = null;
      setImage(canvas.toDataURL('image/png'));
      setSel(null);
    } catch (err) {
      setError(captureErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = point(e);
    setSel(null);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragStart.current) return;
    const p = point(e);
    const s = dragStart.current;
    setSel({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
  };
  const onUp = () => {
    dragStart.current = null;
    setSel((s) => (s && s.w > 0.02 && s.h > 0.02 ? s : null));
  };

  const send = () => {
    const img = imgRef.current;
    if (!img || !image) return;
    const area = sel ?? { x: 0, y: 0, w: 1, h: 1 };
    const sx = area.x * img.naturalWidth;
    const sy = area.y * img.naturalHeight;
    const sw = area.w * img.naturalWidth;
    const sh = area.h * img.naturalHeight;
    const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(sw * scale);
    canvas.height = Math.round(sh * scale);
    canvas.getContext('2d')?.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    onSubmit(canvas.toDataURL('image/jpeg', 0.85), note.trim());
    setImage(null);
    setSel(null);
    setNote('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl rounded-2xl">
        <DialogHeader>
          <DialogTitle>Area screenshot</DialogTitle>
          <DialogDescription>
            Capture the coding task or question, drag to select just the part that matters, and send it to your vision-capable model.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={capture} disabled={busy} className="rounded-full">
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" aria-hidden />}
            {live ? 'Capture again' : 'Choose screen and capture'}
          </Button>
          {live && (
            <Button variant="outline" onClick={stopSharing} className="rounded-full !bg-transparent">
              <MonitorX className="mr-2 h-4 w-4" aria-hidden /> Stop screen sharing
            </Button>
          )}
          <span className="text-xs text-muted-foreground">
            {live ? 'Screen stays shared so the next capture is instant.' : 'Pick the window with your assessment or code editor.'}
          </span>
        </div>
        {error && (
          <div className="space-y-2">
            <p className="text-sm leading-relaxed text-destructive">{error}</p>
            {isEmbedded() && (
              <Button
                variant="outline"
                className="rounded-full !bg-transparent"
                onClick={() => {
                  if (!openInNewTab()) toast.error('Your browser blocked the new tab. Allow pop-ups for this site and try again.');
                }}
              >
                <ExternalLink className="mr-2 h-4 w-4" aria-hidden /> Open app in a new tab
              </Button>
            )}
          </div>
        )}

        {image ? (
          <div
            className="relative max-h-[55vh] cursor-crosshair touch-none select-none overflow-hidden rounded-xl border bg-muted"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            role="presentation"
          >
            <img ref={imgRef} src={image} alt="Captured screen" className="block h-auto w-full" draggable={false} />
            {sel && (
              <div
                className="pointer-events-none absolute border-2 border-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                style={{ left: `${sel.x * 100}%`, top: `${sel.y * 100}%`, width: `${sel.w * 100}%`, height: `${sel.h * 100}%` }}
              />
            )}
          </div>
        ) : (
          <div className="flex h-48 items-center justify-center rounded-xl border border-dashed bg-background text-sm text-muted-foreground">
            No capture yet
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="shot-note" className="sr-only">
            Optional note
          </label>
          <Input
            id="shot-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note, e.g. “find the bug” or “optimize this”"
            className="h-11 rounded-full"
          />
          <Button onClick={send} disabled={!image} className="h-11 shrink-0 rounded-full">
            <Send className="mr-2 h-4 w-4" aria-hidden /> {sel ? 'Send selection' : 'Send full capture'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
