import { CreateActionsProps } from ".";

export interface UIActions {
	setIsPending: (payload: boolean) => void;
	setPendingMessage: (payload: string) => void;
	setDrawerOpen: (payload: boolean) => void;
	setCollapseOpen: (payload: boolean) => void;
	toggleCollapse: () => void;
}

export const uiActions = ({ set }: CreateActionsProps): UIActions => ({
	setIsPending: (pendingState) =>
		set((state) => {
			state.pendingData.state = pendingState;
		}),
	setPendingMessage: (content) =>
		set((state) => {
			state.pendingData.content = content;
		}),
	setDrawerOpen: (payload: boolean) =>
		set((state) => {
			state.isDrawerOpened = payload;
		}),
	setCollapseOpen: (payload: boolean) =>
		set((state) => {
			state.isCollapsed = payload;
		}),
	toggleCollapse: () =>
		set((state) => {
			state.isCollapsed = !state.isCollapsed;
		})
});
