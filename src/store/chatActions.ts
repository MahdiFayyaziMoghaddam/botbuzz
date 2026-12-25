import type { Personality } from "@/types/database";
import type { State } from "@/types/store";
import { CreateActionsProps } from ".";

export interface ChatActions {
	setUserPrompt: (payload: string) => void;
	setCompleting: (payload: State["isCompleting"]) => void;
	setUserPersonalityId: (payload: Personality["id"]) => void;
	markMessageSent: () => void;
}

export const chatActions = ({ set }: CreateActionsProps): ChatActions => ({
	setUserPrompt: (payload) =>
		set((state) => {
			state.userPrompt = payload;
		}),

	setCompleting: (payload) =>
		set((state) => {
			state.isCompleting = payload;
		}),

	setUserPersonalityId: (payload) =>
		set((state) => {
			const personality = state.personalities.find((p) => p.id === payload);

			if (personality) {
				state.userPersonalityID = payload;
			}
		}),

	markMessageSent: () =>
		set((state) => {
			state.sendCount += 1;
		})
});
