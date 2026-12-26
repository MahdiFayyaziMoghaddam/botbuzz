<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Plan: auto code colorizer for chatbox code blocks

Status: design approved by user (2026-12-26). Approach A = highlight.js. Nothing built yet.

## Goal

Assistant chat messages show syntax-colored code blocks without the user doing anything. A fence with a language tag gets that language. A fence with no tag (or an unknown tag) gets its language guessed by the highlighter. Everything else in the markdown renders the same as today.

## Agreed approach (Approach A, picked by user)

- One new dependency: `highlight.js`. Import the `highlight.js/lib/common` build (~40 mainstream languages), not the full ~190-language build.
- Language resolution:
  - fence language is a known hljs language or alias -> `hljs.highlight(text, { language, ignoreIllegals: true })`
  - no language, or unknown language -> `hljs.highlightAuto(text)` (built-in guess)
  - auto finds nothing (returns no language) -> escaped plain `<code>` text, no token spans
- Wire it as a marked `code` renderer, registered once at module scope, so `marked.parse(content)` in `ChatBox.tsx` keeps its current call shape. Renderer returns `<pre><code class="hljs language-x">...</code></pre>` with hljs's escaped token spans.
- DOMPurify settings stay unchanged. Installed `dompurify/src/attrs.ts` default allow-list already keeps `class`, and `span` is an allowed tag, so `hljs-*` spans survive the existing `DOMPurify.sanitize(...)` step. Verify in the DOM (task 3); only if classes are actually stripped add the minimal `ADD_ATTR: ["class"]` (not expected).
- Token colors live in `src/components/dashboard/markdown.css` under `.markdown-body pre code`, using existing palette vars (`--color-icon-green`, `--color-icon-peach`, `--color-icon-cyan`, `--color-icon-yellow`, `--color-btn-purple`, typo colors). Do not import a highlight.js theme stylesheet: its own background would fight the current glass-purple `pre` box. Keep the existing `pre` background, border and scrollbar rules.

## Non-goals

- No streaming-specific suppression, caching or `isStreaming` prop (see Risks).
- No copy button on code blocks, no line numbers, no inline-code coloring, no theme switcher, no new markdown library.
- User messages stay plain text; only assistant markdown is rendered through marked.

## Files to touch

- `package.json` + lockfile: add `highlight.js`.
- `src/lib/highlight.ts` (new): highlight helper + marked `code` renderer registration.
- `src/components/dashboard/ChatBox.tsx`: use the registered renderer (no change to the sanitize call expected).
- `src/components/dashboard/markdown.css`: add `.hljs-*` token colors.
- Not touched: `src/app/(dashboard)/chat/[conversation_id]/_client.tsx`, the Next.js agent blocks at the top of this file.

## Tasks

1. **Add dependency.** `npm install highlight.js`. Acceptance: `highlight.js/lib/common` resolves in TS; `npx tsc --noEmit` and `npm run lint` pass.
2. **Build the highlight helper + renderer** in `src/lib/highlight.ts`. Acceptance: with a quick one-off `npx tsx` check (no test runner in repo, do not commit a test), `'const a = 1'` with `js` output contains `hljs-keyword`; an untagged `'def f():\n    return 1'` returns a guessed language with token spans; an empty string and a gibberish word tariff return escaped plain code without throwing; output never contains raw `<` from the source code.
3. **Wire the renderer in ChatBox** so `marked.parse(content)` uses it. Acceptance: in the running app an assistant reply with a ```js block shows colored tokens inside the existing purple `pre` box; an untagged ``` block gets guessed and colored; an unknown tag like ```wubalubadubdub does not throw and renders readable escaped code; inline `code`, paragraphs and lists are pixel-identical to before; the rendered DOM still has `hljs-*` classes after DOMPurify (confirms no allow-list change needed).
4. **Add token colors** in `markdown.css` scoped under `.markdown-body pre code`. Acceptance: keyword, string, number, comment and function tokens are visually distinct against the current glass `pre` background; unspanned text stays readable; no rule affects non-code markdown; `pre` background/border unchanged.
5. **End-to-end check.** Acceptance: `npx tsc --noEmit`, `npm run lint` (and a `next build` if env allows) pass; a manual chat in the running app streamed a reply containing two code blocks (one tagged, one untagged) colors in after the reply completes with no console errors or hydration warnings; an old saved conversation reloads with colored blocks.

## Risks / open questions

- Streaming re-highlights the in-progress code block on every content chunk (existing `marked` + `DOMPurify` pass already runs per chunk; this adds a few ms and the guessed language, so colors, can shift until the reply ends). Accepted by user. If it bothers them, the later fix is a small `isStreaming` prop from `_client.tsx` and skipping highlight on that message.
- `highlight.js/lib/common` has ~40 languages; anything else (e.g. `tsx`, `solidity`) falls back to guessing, which can pick the wrong grammar. Accepted.
- `marked.use(...)` at module scope affects every marked consumer in the app. Only `ChatBox.tsx` calls marked today.
- Common build adds bundle weight to the dashboard client chunk. Accepted.
- Highlight button/label chrome (language name badge etc.) is out of scope; do not add UI.
