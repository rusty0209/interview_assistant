import { LANGUAGES } from './constants';
import type { InterviewProfile, Session, TranscriptLine } from './types';

const STYLE_RULES: Record<InterviewProfile['style'], string> = {
  concise: 'Prefer a direct answer the candidate can say aloud immediately, in first person.',
  star:
    'For behavioral questions use the STAR format with bold labels **Situation**, **Task**, **Action**, **Result**, drawing on the resume. For non-behavioral questions answer directly.',
  technical:
    'Give a precise technical answer: a one-sentence summary, then key concepts, trade-offs, and complexity. Include a short code snippet only if it clearly helps.',
};

const LENGTH_RULES: Record<InterviewProfile['answerLength'], string> = {
  short: 'Keep the whole answer under about 60 words (roughly 20 seconds spoken).',
  medium: 'Keep the whole answer under about 130 words (roughly 45 seconds spoken).',
  detailed: 'You may go into depth, up to about 250 words, but stay scannable.',
};

const FORMAT_RULES: Record<InterviewProfile['answerFormat'], string> = {
  bullets: 'Format as 3–5 compact bullet points only, each a speakable phrase. No paragraphs.',
  spoken: 'Format as a natural spoken script in short sentences the candidate can read aloud. No bullets.',
  mixed: 'Start with a 1–2 sentence spoken opener, then 3 short bullet talking points.',
};

export function languageName(code: string): string {
  return LANGUAGES.find((l) => l.code === code)?.label ?? 'English';
}

export function buildSystemPrompt(profile: InterviewProfile): string {
  const parts = [
    "You are a real-time interview copilot. The user is a candidate in a live job interview or online assessment. You receive the interviewer's words (transcribed from speech, so they may contain recognition errors), screenshots, or selected text, and must suggest what the candidate should say or do.",
    'Rules: be natural and confident, speak as the candidate ("I"), never invent employers, degrees or projects that are not in the resume; if the interviewer assumes something not in the resume, suggest politely correcting the premise. Use Markdown, no preamble like "Great question". Put the most usable line first.',
    STYLE_RULES[profile.style],
    LENGTH_RULES[profile.answerLength ?? 'short'],
    FORMAT_RULES[profile.answerFormat ?? 'mixed'],
    `Always answer in ${languageName(profile.language)}.`,
  ];
  if (profile.customInstructions?.trim()) parts.push(`The candidate's own answer preferences (follow these):\n${profile.customInstructions.trim()}`);
  if (profile.jobTitle || profile.company) {
    parts.push(`Role: ${profile.jobTitle || 'unspecified'}${profile.company ? ` at ${profile.company}` : ''}.`);
  }
  if (profile.jobDescription.trim()) parts.push(`Job description:\n${profile.jobDescription.trim()}`);
  if (profile.resume.trim()) parts.push(`Candidate resume / background:\n${profile.resume.trim()}`);
  if (profile.extraContext.trim()) parts.push(`Extra notes from the candidate:\n${profile.extraContext.trim()}`);
  return parts.join('\n\n');
}

export const MODE_PROMPTS = {
  ask: (question: string) => `Interviewer: ${question}`,
  followUp: (previousQuestion: string, recent: string) =>
    `The interviewer is following up on: "${previousQuestion}".${recent ? ` They just said: "${recent}".` : ''} Give a follow-up answer that goes one level deeper than your previous answer: a concrete example, numbers, and trade-offs. Do not repeat the previous answer.`,
  coach: (conversation: string) =>
    `Live coaching request. Recent conversation:\n${conversation}\n\nGive real-time coaching in exactly 3 short bullets: **Now say** (the single next point to make), **Adjust** (a delivery or content correction), **Watch for** (the likely next question). Maximum 60 words. This overrides the answer-length and format rules.`,
  screen: (note: string) =>
    `This is a screenshot from my live interview or online assessment.${note ? ` My note: ${note}` : ''} Identify the task. If it is code or a coding problem, lead with the exact fix or solution in a code block in the first lines, then a brief explanation and time/space complexity. If it is a question, answer it.`,
  text: (selected: string, note: string) =>
    `Selected text from my screen:\n"""\n${selected}\n"""\n${note ? `My note: ${note}\n` : ''}Identify what is being asked and give the best answer. If it involves code, lead with the code.`,
};

export function formatTranscript(lines: TranscriptLine[]): string {
  return lines
    .map((t) => `${t.speaker === 'you' ? 'Candidate' : t.speaker === 'interviewer' ? 'Interviewer' : 'Speaker'}: ${t.text}`)
    .join('\n');
}

export function buildDebriefSystem(profile: InterviewProfile): string {
  return `You are an experienced interview coach writing a post-interview debrief for the candidate. Use Markdown with these sections:
## Overall
Two sentences and a score out of 10.
## Questions asked
A numbered list of the questions the interviewer asked.
## What went well
Three specific bullets.
## What to improve
Three specific, actionable bullets.
## Stronger answers
Rewrite the two weakest answers as concise, speakable answers grounded in the resume.
## Practice next
Three likely follow-up questions to prepare for.
Write in ${languageName(profile.language)}.`;
}

export function buildDebriefInput(session: Session): string {
  const p = session.profile;
  const parts = [`Role: ${p.jobTitle || 'unspecified'}${p.company ? ` at ${p.company}` : ''}`];
  if (p.resume?.trim()) parts.push(`Resume:\n${p.resume.trim().slice(0, 4000)}`);
  if (session.transcript.length) parts.push(`Transcript:\n${formatTranscript(session.transcript.slice(-200))}`);
  if (session.qa.length) {
    parts.push(
      `Copilot suggestions shown during the call:\n${[...session.qa]
        .reverse()
        .map((q, i) => `${i + 1}. Q: ${q.question}\nSuggested: ${(q.answer || q.error || '').slice(0, 600)}`)
        .join('\n\n')}`,
    );
  }
  return parts.join('\n\n');
}

const QUESTION_START =
  /^(what|why|how|when|where|who|which|whom|whose|can you|could you|would you|will you|tell me|describe|explain|walk me|walk us|give me|give us|have you|do you|did you|are you|were you|is there|is it|talk about|share|imagine|suppose|if you)\b/i;

export function looksLikeQuestion(text: string): boolean {
  const t = text.trim();
  if (t.split(/\s+/).length < 3) return false;
  if (/\?\s*$/.test(t)) return true;
  const lastSentence = t.split(/(?<=[.!?])\s+/).pop() ?? t;
  return QUESTION_START.test(lastSentence) || /\b(tell me about|walk me through|how would you|what would you)\b/i.test(t);
}

export function sessionToMarkdown(session: Session): string {
  const p = session.profile;
  const lines = [
    `# ${session.title}`,
    '',
    `- Date: ${new Date(session.createdAt).toLocaleString()}`,
    p.jobTitle ? `- Role: ${p.jobTitle}${p.company ? ` at ${p.company}` : ''}` : '',
    '',
  ];
  if (session.debrief) lines.push('## Debrief', '', session.debrief, '');
  lines.push('## Questions & answers', '');
  session.qa.forEach((qa, i) => {
    lines.push(`### ${i + 1}. ${qa.question}`, '', qa.answer || qa.error || '(no answer)', '', `_Model: ${qa.model}_`, '');
  });
  if (session.transcript.length) {
    lines.push('## Transcript', '');
    session.transcript.forEach((t) =>
      lines.push(`- [${new Date(t.at).toLocaleTimeString()}]${t.speaker ? ` **${t.speaker === 'you' ? 'You' : 'Interviewer'}:**` : ''} ${t.text}`),
    );
  }
  return lines.filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n');
}
