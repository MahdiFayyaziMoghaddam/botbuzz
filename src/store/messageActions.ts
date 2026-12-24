import { Message } from "@/types/database";
import { CreateActionsProps } from ".";
import { StoreMessage } from "@/types/store";

export interface MessageActions {
	addMessage: (payload: Pick<Message, "content" | "conversation_id" | "role">) => string;
	removeMessage: (id: string) => void;
	mergeMessages: (payload: Message[], conversationId: string) => void;
	updateLastMessage: (content: Message["content"], conversationId: Message["conversation_id"]) => void;
	resolveMessage: (id: string, message: Message) => void;
}

export const messageActions = ({ set }: CreateActionsProps): MessageActions => ({
	addMessage: (payload) => {
		const id = `local-${crypto.randomUUID()}`;
		const { content, conversation_id, role } = payload;

		set((state) => {
			state.messages.push({
				id,
				content,
				conversation_id,
				role,
				created_at: new Date().toISOString(),
				pending: true
			});
		});

		return id;
	},

	removeMessage: (id) =>
		set((state) => {
			state.messages = state.messages.filter((message) => message.id !== id);
		}),

	mergeMessages: (payload, conversationId) =>
		set((state) => {
			const rows = Array.isArray(payload) ? payload.map((row) => ({ ...row })) : [];
			const pendingLocal = state.messages.filter(
				(message) => message.pending && message.conversation_id === conversationId
			);
			const unmatchedRows: Record<Message["role"], Message[]> = { user: [], assistant: [] };

			for (const row of rows) {
				const alreadyShown = state.messages.some((message) => !message.pending && message.id === row.id);
				if (!alreadyShown) unmatchedRows[row.role].push(row);
			}

			const matchedPendingIds = new Set<string>();
			for (const local of pendingLocal) {
				const bucket = unmatchedRows[local.role];
				const index =
					local.role === "assistant"
						? bucket.length
							? 0
							: -1
						: bucket.findIndex((row) => row.content === local.content);

				if (index === -1) continue;
				const matchedRow = bucket[index];
				if (local.role === "assistant" && local.content.length > matchedRow.content.length) {
					matchedRow.content = local.content;
				}
				bucket.splice(index, 1);
				matchedPendingIds.add(local.id);
			}

			const merged: StoreMessage[] = rows;
			for (const local of pendingLocal) {
				if (matchedPendingIds.has(local.id)) continue;
				if (local.role === "assistant" && !local.content && state.isCompleting !== "COMPLETING") continue;
				merged.push(local);
			}

			state.messages = merged;
		}),

	updateLastMessage: (content, conversationId) =>
		set((state) => {
			const lastMessage = state.messages.at(-1);

			if (!lastMessage || lastMessage.role !== "assistant" || lastMessage.conversation_id !== conversationId) {
				return;
			}
			if (lastMessage.content === content) return;

			lastMessage.content = content;
		}),

	resolveMessage: (id, message) =>
		set((state) => {
			const index = state.messages.findIndex((item) => item.id === id);
			if (index === -1) return;
			state.messages[index] = { ...message };
		})
});
