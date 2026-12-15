# DESIGN — Interview copilot workspace

## Direction & Layout
- Purpose: a real-time interview copilot that listens to the interviewer through the microphone, detects questions, and streams suggested answers from OpenAI, Claude, or a local Ollama model. Users are candidates mid-call: glanceable, calm, zero clutter.
- Mood: warm editorial workspace — cream paper canvas, near-black ink, a single coral signal for "live" and active states. Should feel composed and trustworthy, never neon/cyberpunk or dashboard-dense.
- Defining visual idea (first screen): a dark, rounded "teleprompter" slab on the right holding streamed answers in large readable type, beside a cream transcript column with a coral live-mic pulse. This is the app's dark inversion moment.
- Reference: the supplied warm editorial AI-tools baseline (cream/ink/coral, rounded tactile cards). No homepage reference image was generated because this is an operational tool, not a marketing page (landing page was descoped by the user).
- Layout: sticky slim header (logo mark, 4 nav links, provider status pill). Content max width 1280px, gutters 24px (16px mobile). Copilot page: 5/7 grid (transcript / answers) on ≥1024px; stacked below with answers first after controls. Setup/Settings: single 760px column of cards. History: 4/8 split (session list / detail).
- Breakpoints: <640 mobile (nav collapses to icon+short labels scroll row), 640–1023 tablet (stacked), ≥1024 desktop split.
- Do: one accent only, generous 24–32px card padding, large answer type (17–18px). Don't: second bright accent, gradients, glow, heavy border+heavy shadow combos, tiny answer text.

## Tokens
- Colors (light): background #E9EADF (hsl 66 24% 90%), card #F4F6F1, ink/primary #141414, muted #D9DACF, muted text #6B6862, border #CBCBC1, accent coral #F05468 (hsl 351 85% 63%, white text), destructive #EF4444. Dark slab: #141414 with cream text #E9EADF, secondary text #A3A596, inner surfaces #1F1F1F, hairline #333.
- Accent scarcity: live mic indicator, active nav underline, focus ring, auto-detected question badge. Never for large fills except the primary "Start listening" state when live.
- Typography: Roboto (UI, headings), Libre Caslon Text (only the answer-panel empty-state pull quote), Roboto Mono (code, URLs, model ids). Page title 32–40px/700/-0.02em/1.05; section title 20px/600; body 15px/1.6; answer text 17px/1.65; labels 12px uppercase tracking 0.14em; buttons 14px/500.
- Spacing: 4/8/12/16/24/32/48. Radii: cards 16px, slab 24px, inputs 12px, buttons and chips full pill, icon buttons circular 40px.
- Elevation: cards = 1px border + shadow-xs; teleprompter slab = shadow-lg, no border; popovers shadow-md. Header sticky with solid background (no blur reliance) and bottom hairline.

## Shared Patterns & States
- Card: bg-card, border, radius 16px, padding 24px; header with eyebrow + title.
- Provider option card: radio-like selectable tile; selected = ink border 2px + coral dot.
- Pill button primary (ink bg, cream text), secondary (outline transparent), destructive ghost.
- Live mic button: idle ink pill "Start listening"; live = coral bg with pulsing dot "Listening — stop"; unsupported = disabled with explanation.
- Answer card (in dark slab): question line muted 14px, answer markdown 17px; streaming shows a blinking caret; error shows destructive text + retry; copy icon button labelled.
- Empty states: transcript "Press Start listening…"; answers pull quote; history "No sessions yet".
- Motion: GSAP page entrance (y 16, opacity, 0.5s power2.out, stagger 0.08) via gsap.matchMedia honoring reduced motion; content visible by default if JS fails. Mic pulse CSS motion-safe only. Color transitions 150–200ms.
- Accessibility: skip link, 40px min targets, focus-visible 2px coral ring with offset, labelled icon buttons, aria-live polite on answer region and interim transcript, form errors inline.

## Media
- Real photography is unnecessary for an operational copilot; imagery would distract mid-interview. The only asset is a transparent abstract logo mark (no letters), generated with the image-generation skill, used in the header and empty states. No gradient/SVG substitutes for the logo.
