export interface ZoomMeeting {
  id: string;
  displayId: string;
  webUrl: string;
  appUrl: string;
  hasEmbeddedPasscode: boolean;
}

const ID_IN_PATH = /\/(?:j|wc\/join|wc|s|w)\/(\d{9,11})(?:[/?#]|$)/;

function formatId(id: string): string {
  if (id.length === 11) return `${id.slice(0, 3)} ${id.slice(3, 7)} ${id.slice(7)}`;
  if (id.length === 10) return `${id.slice(0, 3)} ${id.slice(3, 6)} ${id.slice(6)}`;
  return `${id.slice(0, 3)} ${id.slice(3, 6)} ${id.slice(6)}`;
}

/** Accepts a Zoom invite link (any *.zoom.us host) or a bare 9–11 digit meeting ID. */
export function parseZoomMeeting(input: string): ZoomMeeting | null {
  const raw = input.trim();
  if (!raw) return null;

  let id = '';
  let pwd = '';
  const match = raw.match(ID_IN_PATH);
  if (match) {
    id = match[1];
    try {
      const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (!/(^|\.)zoom\.us$/i.test(url.hostname) && !/(^|\.)zoomgov\.com$/i.test(url.hostname)) return null;
      pwd = url.searchParams.get('pwd') ?? '';
    } catch {
      return null;
    }
  } else {
    const digits = raw.replace(/[\s-]/g, '');
    if (/^\d{9,11}$/.test(digits)) id = digits;
  }
  if (!id) return null;

  const pwdQuery = pwd ? `pwd=${encodeURIComponent(pwd)}` : '';
  return {
    id,
    displayId: formatId(id),
    webUrl: `https://app.zoom.us/wc/join/${id}${pwdQuery ? `?${pwdQuery}` : ''}`,
    appUrl: `zoommtg://zoom.us/join?action=join&confno=${id}${pwdQuery ? `&${pwdQuery}` : ''}`,
    hasEmbeddedPasscode: !!pwd,
  };
}
