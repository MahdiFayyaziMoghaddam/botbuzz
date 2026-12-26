import hljs from "highlight.js/lib/common";
import { marked } from "marked";

const escapeHtml = (text: string) =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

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
			return `<div class="code-block"><div class="code-block-header"><span class="code-block-lang">${label}</span><button type="button" class="code-block-copy" data-copy-code aria-label="Copy code">Copy</button></div><pre><code class="hljs${language ? ` language-${escapeHtml(language)}` : ""}">${html}\n</code></pre></div>\n`;
		}
	}
});
