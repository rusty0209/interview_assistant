import { toast } from 'sonner';
import { Copy, Loader2, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { mirrorStore, rememberPostLoginPath } from '@/lib/copilot/store';
import type { MirrorStatus } from '@/hooks/useMirrorDesktop';
import { cn } from '@/lib/utils';

const STATUS_TEXT: Record<MirrorStatus, string> = {
  off: 'Off',
  connecting: 'Connecting…',
  live: 'Live — your phone receives answers',
  error: 'Connection problem',
};

export function MirrorControl({ status, error }: { status: MirrorStatus; error: string | null }) {
  const { user, loading, login } = useAuth();
  const { enabled } = mirrorStore.useValue();
  const url = `${window.location.origin}/mirror`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied.');
    } catch {
      toast.error('Clipboard is not available.');
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="rounded-full !bg-transparent">
          <Smartphone className="mr-2 h-4 w-4" aria-hidden /> Mobile Mirror
          <span
            className={cn('ml-2 h-2 w-2 rounded-full', status === 'live' ? 'bg-accent' : status === 'error' ? 'bg-destructive' : 'bg-muted-foreground/40')}
            aria-hidden
          />
          <span className="sr-only">({STATUS_TEXT[status]})</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>Mobile Mirror</DialogTitle>
          <DialogDescription>
            Use your phone as a second screen and remote. Answers appear on the phone, and its buttons trigger Answer now, Follow up, Live coach or a typed
            question here.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking your account…
          </p>
        ) : !user ? (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-muted-foreground">Sign in so your phone and this computer can find each other through your account.</p>
            <Button
              className="rounded-full"
              onClick={() => {
                rememberPostLoginPath('/');
                login();
              }}
            >
              Sign in to enable
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4 rounded-xl border bg-background p-4">
              <div>
                <Label htmlFor="mirror-on">Mirror to my phone</Label>
                <p className={cn('mt-1 text-xs', status === 'error' ? 'text-destructive' : 'text-muted-foreground')}>{error ?? STATUS_TEXT[status]}</p>
              </div>
              <Switch id="mirror-on" checked={enabled} onCheckedChange={(v) => mirrorStore.set({ enabled: v })} />
            </div>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
              <li>Open this link on your phone:</li>
            </ol>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-muted px-3 py-2 font-mono text-sm">{url}</code>
              <Button size="icon" variant="outline" onClick={copy} aria-label="Copy phone link" className="shrink-0 rounded-full !bg-transparent">
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <ol start={2} className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
              <li>Sign in with the same account ({user.email}).</li>
              <li>Keep this tab open. The phone updates about every 1.5 seconds.</li>
            </ol>
            <p className="text-xs leading-relaxed text-muted-foreground">
              While Mirror is on, your latest questions and answers are stored in your account so the phone can read them. API keys never leave this browser.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
