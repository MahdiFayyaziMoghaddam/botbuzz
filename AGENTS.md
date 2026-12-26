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

Status: base colorizer landed (commit ecc3882). Copy-button non-goal superseded by the approved increment at the bottom.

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
- No copy button on code blocks (SUPERSEDED by the increment below), no line numbers, no inline-code coloring, no theme switcher, no new markdown library.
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

---

# Increment: code block header (language label + copy button)

Status: approved by user (2026-12-26), as written. Supersedes the "no copy button on code blocks" non-goal above.

## Goal

Every rendered code block in an assistant message carries an always-visible header row: the language name on the left, a Copy button on the right. Copy puts the block's raw source on the clipboard. Everything else stays as today.

## Agreed / decided (marked as planner calls)

- Header is always visible (no hover-reveal): hover-only buttons are invisible on touch and harder for keyboard users.
- Label text = the `language` returned by `highlightCode`: the fence tag when it is a known hljs language (lowercased, as typed, e.g. `js`), the guessed language for untagged/unknown fences, and `code` when the highlighter found nothing. Escaped before insertion.
- Copy source = `code.textContent` with the single trailing `\n` the renderer appends stripped. hljs spans do not alter text and the DOM decodes entities, so this is the exact source without duplicating it into an attribute.
- Feedback: the clicked button's own text flips `Copy` -> `Copied` for ~1.5s on success. On failure, `toast.error("Failed to copy!")`, mirroring the existing message-copy button. No success toast (feedback is local to the block).
- Wiring: one React `onClick` on the existing `.markdown-body` div in `ChatBox.tsx`, delegating to `closest("[data-copy-code]")`, then `closest(".code-block")?.querySelector("code")` (null-guard; no-op if absent). Works for `dangerouslySetInnerHTML` content, survives streaming re-renders because the div and handler persist, needs no `useEffect` listener and no inline `onclick` (which DOMPurify strips).
- Markup stays inside the existing `code` renderer string (no React component per block, no dependency, no DOMPurify config change expected):
  `<div class="code-block"><div class="code-block-header"><span class="code-block-lang">…</span><button type="button" class="code-block-copy" data-copy-code aria-label="Copy code">Copy</button></div><pre><code class="hljs language-…">…</code></pre></div>`
  All elements/attrs used are in DOMPurify's default allow-list (verified in installed `dompurify/src/tags.ts`, `attrs.ts`; `ALLOW_DATA_ATTR` / `ALLOW_ARIA_ATTR` default true). Verify in DOM per task 2.
- CSS: `.markdown-body pre` rules stay; add `.code-block`-scoped rules so the header sits flush on the glass `pre` box. Header takes the top corners + tinted strip; the inner `pre` drops its border, own margin and top radius. `pre` scrollbar rules untouched. Language label: small mono, typo-light-gray, ellipsis. Copy button: transparent, inherits small mono, hover `--color-icon-purple`, visible `:focus-visible` style, ~2rem min height tap target. Header is a sibling of `pre`, so it never scrolls away horizontally.

## Non-goals (increment)

- No line numbers, no icon swap in the button, no success toast, no hover-to-show header, no download/edit/language picker, no copy on inline code, no new dependency, no `document.execCommand` fallback, no React code-block component, no streaming-specific state.
- No change to `package.json`, DOMPurify config, `_client.tsx`, or user messages.

## Files to touch

- `src/lib/highlight.ts` — `code` renderer wraps output in `.code-block` + header markup; computes label.
- `src/components/dashboard/ChatBox.tsx` — add delegated `onClick` handler on the `.markdown-body` div (plus `toast` already imported).
- `src/components/dashboard/markdown.css` — `.code-block`, header, label, copy button rules; `.code-block pre` overrides.

## Tasks

1. **Renderer markup** in `src/lib/highlight.ts`. Acceptance: one-off `npx tsx` check (no committed test) shows for a ```` ```js ```` fence: `class="code-block"`, `<span class="code-block-lang">js</span>`, `<button type="button" class="code-block-copy" data-copy-code aria-label="Copy code">Copy</button>`, and the token spans identical to before; untagged `def f(): return 1` labels the guessed language; a no-guess/gibberish input labels `code`; a fence tag containing `"`/`<` is escaped and cannot break out of the attribute/span.
2. **Click handler + copy** in `ChatBox.tsx` (and confirm DOMPurify output). Acceptance: in the running app the rendered DOM keeps `div.code-block`, `button[data-copy-code]`, `data-copy-code`, `aria-label`, `class`, `type` after `DOMPurify.sanitize`; clicking Copy on a tagged block pastes back the exact source (no trailing blank line, no token markup); clicking the label or code area does nothing; Enter/Space on the focused button copies; a markdown link still navigates; clipboard rejection shows the error toast; no hydration or console warnings.
3. **Header styling** in `markdown.css`. Acceptance: header sits flush on top of the glass `pre`, shares bg/border/radius family, rounded top corners align with `pre`'s outer radius; inner `pre` has no double margin (`.markdown-body *:mb-*` hits `.code-block` only); label is small mono, readable, ellipsizes instead of wrapping; Copy button is visible at rest, has hover and `:focus-visible` styles and a ~2rem min tap target; code block horizontal scrollbar still on `pre`; inline `code`, paragraphs, lists, tables and other markdown pixel-identical to before.
4. **End-to-end check.** Acceptance: `npx tsc --noEmit`, `npm run lint`, `next build` (if env allows) pass; manual streamed reply with a tagged block, an untagged block, an unknown-tag block and a no-language block shows four headers with correct labels; copy works on each after streaming ends and on a reloaded old conversation; at mobile width headers stay readable; no console errors.

## Risks / open questions

- Streaming re-renders the whole block HTML per chunk: a mid-stream Copy copies partial source and the `Copied` label resets on the next chunk. Same class of accepted risk as re-highlighting; no extra state added.
- Assistant output can contain raw HTML (`marked` passes it through, DOMPurify sanitizes it). A model could emit a fake `button[data-copy-code]` or `div.code-block` outside a real fence; the handler null-guards and no-ops without `.code-block code`, and DOMPurify strips inline `on*` handlers, so it is inert at worst. No secret is exposed beyond text already on screen.
- Unknown fence tag labels the guessed language rather than the tag the user typed, because `highlightCode` returns only one language. Accepted; changing it means returning both from the helper.
- `Copied` text swap is not guaranteed to be announced by every screen reader; the button keeps its accessible name "Copy code" via `aria-label`. Acceptable for now.
- Rapid double-click starts a second 1.5s revert timer; the label may revert early. Negligible.
- Clipboard API needs a secure context; failure falls back to the error toast only (same as the existing message copy button).
