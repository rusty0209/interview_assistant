import { useState } from 'react';
import { toast } from 'sonner';
import { ClipboardPaste, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function TextDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (text: string, note: string) => void;
}) {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');

  const paste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) toast.info('Your clipboard is empty. Copy the text first.');
      else setText(clip);
    } catch {
      toast.error('Clipboard access was blocked. Paste with Ctrl/Cmd + V instead.');
    }
  };

  const send = () => {
    if (!text.trim()) return;
    onSubmit(text.trim(), note.trim());
    setText('');
    setNote('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl rounded-2xl">
        <DialogHeader>
          <DialogTitle>Selected text</DialogTitle>
          <DialogDescription>Copy a question, prompt or code from your screen and send it as exact context.</DialogDescription>
        </DialogHeader>
        <Button variant="outline" onClick={paste} className="w-fit rounded-full !bg-transparent">
          <ClipboardPaste className="mr-2 h-4 w-4" aria-hidden /> Paste from clipboard
        </Button>
        <label htmlFor="sel-text" className="sr-only">
          Selected text
        </label>
        <Textarea
          id="sel-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste the question, problem statement or code here."
          className="min-h-[200px] rounded-xl font-mono text-sm"
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="sel-note" className="sr-only">
            Optional note
          </label>
          <Input id="sel-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note" className="h-11 rounded-full" />
          <Button onClick={send} disabled={!text.trim()} className="h-11 shrink-0 rounded-full">
            <Send className="mr-2 h-4 w-4" aria-hidden /> Ask AI
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
