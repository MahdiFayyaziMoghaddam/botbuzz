// Reads only the server's data-search status line; tool chunks are normalized server-side.
export const searchStatusFromLine = (line: string): boolean | null => {
	if (!line.startsWith("data:")) return null;
	const payload = line.slice(5).trim();
	if (!payload) return null;
	try {
		const chunk: unknown = JSON.parse(payload);
		if (!chunk || typeof chunk !== "object") return null;
		const { type, data } = chunk as { type?: unknown; data?: unknown };
		if (type !== "data-search" || !data || typeof data !== "object") return null;
		const { searching } = data as { searching?: unknown };
		return typeof searching === "boolean" ? searching : null;
	} catch {
		return null;
	}
};
