import type { ClientMessage } from "@/types/database";
import { CreateActionsProps } from ".";

export interface MessageActions {
	addMessage: (payload: Pick<ClientMessage, "content" | "conversation_id" | "role">) => void;
	updateMessages: (payload: ClientMessage[]) => void;
	updateLastMessage: (payload: ClientMessage["content"]) => void;
}

export const messageActions = ({ set }: CreateActionsProps): MessageActions => ({
	addMessage: (payload) => {
		const { content, conversation_id, role } = payload;

		set((state) => {
			state.messages.push({
				content,
				conversation_id,
				role,
				created_at: new Date().toISOString()
			});
		});
	},

	updateMessages: (payload) =>
		set((state) => {
			state.messages = Array.isArray(payload) ? payload : [];
		}),

	updateLastMessage: (payload) =>
		set((state) => {
			const lastMessage = state.messages.at(-1);

			if (!lastMessage) return;

			lastMessage.content = payload;
		})
});
