import { useMemo } from 'react';
import { toast } from 'sonner';
import { AudioLines, ExternalLink, MonitorUp, Square, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { parseZoomMeeting } from '@/lib/copilot/zoom';
import { isEmbedded, openInNewTab } from '@/lib/copilot/browser';
import { zoomStore } from '@/lib/copilot/store';
import type { useTabAudio } from '@/hooks/useTabAudio';
import { cn } from '@/lib/utils';

type TabAudio = ReturnType<typeof useTabAudio>;

export function ZoomPanel({ tabAudio }: { tabAudio: TabAudio }) {
  const { meetingInput } = zoomStore.useValue();
  const meeting = useMemo(() => parseZoomMeeting(meetingInput), [meetingInput]);
  const invalid = meetingInput.trim().length > 0 && !meeting;
  const speaking = tabAudio.sharing && tabAudio.level > 0.12;

  const openWeb = () => {
    if (!meeting) return;
    const win = window.open(meeting.webUrl, 'zoom-meeting', 'popup,width=1280,height=800');
    if (!win) toast.error('Your browser blocked the Zoom window. Allow pop-ups for this site and try again.');
  };

  return (
    <section data-reveal aria-label="Zoom meeting" className="mb-6 rounded-2xl border bg-card p-5 shadow-xs">
      <div className="grid gap-5 lg:grid-cols-12 lg:items-end">
        <div className="space-y-2 lg:col-span-5">
          <Label htmlFor="zoom-meeting" className="flex items-center gap-2">
            <Video className="h-4 w-4" aria-hidden /> Zoom meeting link or ID
          </Label>
          <Input
            id="zoom-meeting"
            value={meetingInput}
            onChange={(e) => zoomStore.set({ meetingInput: e.target.value })}
            placeholder="https://us02web.zoom.us/j/81234567890?pwd=…"
            spellCheck={false}
            aria-invalid={invalid}
            aria-describedby="zoom-meeting-hint"
            className="h-11 rounded-xl font-mono text-sm"
          />
          <p id="zoom-meeting-hint" className={cn('text-xs', invalid ? 'text-destructive' : 'text-muted-foreground')}>
            {invalid
              ? 'That doesn’t look like a Zoom link or a 9–11 digit meeting ID.'
              : meeting
                ? `Meeting ${meeting.displayId}${meeting.hasEmbeddedPasscode ? ' · passcode included in link' : ' · Zoom will ask for the passcode if needed'}`
                : 'Paste the invite link from your interviewer.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 lg:col-span-3 lg:pb-6">
          <Button onClick={openWeb} disabled={!meeting} className="rounded-full">
            <ExternalLink className="mr-2 h-4 w-4" aria-hidden /> Open in Zoom web
          </Button>
          <Button asChild variant="outline" className={cn('rounded-full !bg-transparent', !meeting && 'pointer-events-none opacity-50')}>
            <a href={meeting?.appUrl ?? '#'} aria-disabled={!meeting} tabIndex={meeting ? 0 : -1}>
              Zoom app
            </a>
          </Button>
        </div>

        <div className="rounded-xl border bg-background p-4 lg:col-span-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Interviewer audio</p>
              <p className="truncate text-xs text-muted-foreground">
                {tabAudio.sharing ? (speaking ? 'Interviewer is speaking' : `Connected · ${tabAudio.sourceLabel}`) : 'Share the Zoom tab to tell speakers apart'}
              </p>
            </div>
            {tabAudio.sharing ? (
              <Button size="sm" variant="outline" onClick={tabAudio.stop} className="shrink-0 rounded-full !bg-transparent">
                <Square className="mr-2 h-3.5 w-3.5" aria-hidden /> Stop
              </Button>
            ) : (
              <Button size="sm" onClick={tabAudio.start} disabled={!tabAudio.supported} className="shrink-0 rounded-full">
                <MonitorUp className="mr-2 h-4 w-4" aria-hidden /> Share Zoom audio
              </Button>
            )}
          </div>
          <div className="mt-3 flex items-center gap-2" aria-hidden>
            <AudioLines className={cn('h-4 w-4', speaking ? 'text-accent' : 'text-muted-foreground')} />
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-accent transition-[width] duration-100" style={{ width: `${Math.round(tabAudio.level * 100)}%` }} />
            </div>
          </div>
          {tabAudio.error && (
            <div className="mt-2 space-y-2">
              <p className="text-xs leading-relaxed text-destructive">{tabAudio.error}</p>
              {isEmbedded() && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-full !bg-transparent text-xs"
                  onClick={() => {
                    if (!openInNewTab()) toast.error('Your browser blocked the new tab. Allow pop-ups for this site and try again.');
                  }}
                >
                  <ExternalLink className="mr-1.5 h-3 w-3" aria-hidden /> Open app in a new tab
                </Button>
              )}
            </div>
          )}
          {!tabAudio.supported && <p className="mt-2 text-xs text-muted-foreground">Tab audio sharing needs Chrome or Edge on desktop.</p>}
        </div>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Join in the Zoom window, then press <strong className="text-foreground">Share Zoom audio</strong>, choose the Zoom tab and switch on “Also share tab
        audio”. Keep Zoom playing through your speakers (not headphones) so the microphone transcript can hear the interviewer. Lines spoken while Zoom audio is
        active are marked as the interviewer, and only those are auto-answered.
      </p>
    </section>
  );
}
