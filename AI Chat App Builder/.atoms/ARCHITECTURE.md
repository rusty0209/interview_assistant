---
last_updated: 2026-12-15T01:24:55Z
---

# Architecture Design

## System Overview
Browser-only interview copilot: Web Speech API transcript → question detection → streaming answer from OpenAI / Anthropic / Ollama called directly from the browser. All state in localStorage. No backend.

## Tech Stack
Vite + React + TS + shadcn/ui + Tailwind, GSAP (entrance), markdown-to-jsx.

## Module Design
| Module | Responsibility | Key Files |
|--------|---------------|-----------|
| LLM client | Streaming for 3 providers, test, Ollama model list | src/lib/copilot/llm.ts |
| Prompting | System prompt, question detection, Markdown export | src/lib/copilot/prompt.ts |
| Store | localStorage stores (settings, profile, sessions) | src/lib/copilot/store.ts |
| Speech | Continuous speech recognition hook | src/hooks/useSpeechRecognition.ts |
| Pages | Copilot (/), Setup, Settings, History, Mobile Mirror (/mirror) | src/pages/*.tsx, components/copilot/* |
| Modes | ask/followup/coach/screen/text prompts + image support | src/lib/copilot/prompt.ts, llm.ts |
| Mobile Mirror | users-owned mirror_states (snapshot) + mirror_commands (remote), polled via web-sdk entities | src/lib/copilot/mirror.ts, hooks/useMirrorDesktop.ts, pages/MirrorPage.tsx |

## Tech Decisions
| Decision | Choice | Rationale |
|----------|--------|-----------|
| No backend | Keys in localStorage, direct provider calls | User-owned keys; Ollama is local |
| Claude in browser | anthropic-dangerous-direct-browser-access header | Required for CORS |
| Ollama CORS | Instruct OLLAMA_ORIGINS="*" | Browser cannot reach Ollama otherwise |
| Mobile Mirror | FuncSea entities (create_only) + 1.5s polling | No WebSocket in this stack; polling is sufficient |
| Screenshot capture | getDisplayMedia → canvas → JPEG data URL | No clipboard image permission needed; area crop client-side |

## File Tree Plan

## Implementation Guide

