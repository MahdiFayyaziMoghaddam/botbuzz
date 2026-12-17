import type { Conversation } from "@/types/database";
import { CreateActionsProps } from ".";

export interface ConversationActions {
	addConversation: (payload: Conversation) => void;
	removeConversation: (payload: Conversation["id"]) => void;
}

export const conversationActions = ({ set }: CreateActionsProps): ConversationActions => ({
	addConversation: (payload) =>
		set((state) => {
			state.conversations.push(payload);
		}),

	removeConversation: (payload) =>
		set((state) => {
			state.conversations = state.conversations.filter((c) => c.id !== payload);
		})
});
