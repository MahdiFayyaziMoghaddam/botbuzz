import hljs from "highlight.js/lib/common";
import { marked } from "marked";

const escapeHtml = (text: string) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

// Paths copied from src/components/icons/{copy,check}.tsx: renderer emits HTML strings, so the React icons cannot be used, and check.tsx's mask id would repeat per block.
const ICON_ATTRS = 'viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"';
const COPY_ICON = `<svg ${ICON_ATTRS}><path d="M17.6842 0H2.52632C1.13053 0 0 0.976364 0 2.18182V17.4545H2.52632V2.18182H17.6842V0ZM21.4737 4.36364H7.57895C6.18316 4.36364 5.05263 5.34 5.05263 6.54545V21.8182C5.05263 23.0236 6.18316 24 7.57895 24H21.4737C22.8695 24 24 23.0236 24 21.8182V6.54545C24 5.34 22.8695 4.36364 21.4737 4.36364ZM21.4737 21.8182H7.57895V6.54545H21.4737V21.8182Z"/></svg>`;
const CHECK_ICON = `<svg ${ICON_ATTRS}><path d="M10 16.4L6 12.4L7.4 11L10 13.6L16.6 7L18 8.4L10 16.4Z"/></svg>`;

export function highlightCode(text: string, lang?: string): { html: string; language?: string } {
	const name = lang?.trim().split(/\s+/)[0].toLowerCase();
	try {
		if (name && hljs.getLanguage(name)) {
			return { html: hljs.highlight(text, { language: name, ignoreIllegals: true }).value, language: name };
		}
		const auto = hljs.highlightAuto(text);
		if (auto.language) return { html: auto.value, language: auto.language };
	} catch {
		// a highlighter failure must not break the whole message render
	}
	return { html: escapeHtml(text) };
}

marked.use({
	renderer: {
		code({ text, lang }) {
			const { html, language } = highlightCode(text, lang);
			const label = escapeHtml(language ?? "code");
			return `<div class="code-block"><div class="code-block-header"><span class="code-block-lang">${label}</span><button type="button" class="code-block-copy" data-copy-code aria-label="Copy code">${COPY_ICON}<span>Copy</span>${CHECK_ICON}<span>Copied</span></button></div><pre><code class="hljs${language ? ` language-${escapeHtml(language)}` : ""}">${html}\n</code></pre></div>\n`;
		},
		link(token) {
			// Delegating keeps marked's escaping; dangerous hrefs are removed later by DOMPurify. The replace only fires when an anchor was returned.
			return marked.Renderer.prototype.link.call(this, token).replace("<a ", '<a target="_blank" rel="noopener noreferrer" ');
		}
	}
});
