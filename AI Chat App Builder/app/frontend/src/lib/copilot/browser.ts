/** Screen and microphone capture are blocked when the app runs inside a preview iframe. */
export function isEmbedded(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export const EMBEDDED_CAPTURE_MESSAGE =
  'The embedded preview blocks screen and microphone access. Open the app in a new tab, then share again.';

/** Turns a getDisplayMedia / capture rejection into guidance the user can act on. */
export function captureErrorMessage(err: unknown): string {
  const name = (err as DOMException | undefined)?.name ?? '';
  if (isEmbedded() && (name === 'NotAllowedError' || name === 'SecurityError')) return EMBEDDED_CAPTURE_MESSAGE;
  if (name === 'SecurityError') return 'This browser context does not allow capture. Open the app in its own tab and try again.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No screen or window was available to share.';
  if (name === 'NotAllowedError') return 'Sharing was cancelled. Pick a screen or window, then switch on “Also share tab audio”.';
  const message = (err as Error | undefined)?.message;
  return message ? `Could not start sharing: ${message}` : 'Could not start sharing. Please try again.';
}

export function openInNewTab(url: string = window.location.href): boolean {
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  return !!win;
}
