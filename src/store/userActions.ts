import type { Subscription } from "@/types/database";
import type { UserInfo } from "@/types/user";
import { CreateActionsProps } from ".";

export interface UserActions {
	setNotificationStatus: (payload: boolean) => void;
	updateUserPlan: (payload: Subscription) => void;
	updateUserAvatar: (payload: string) => void;
	updateUserApiKey: (payload: string) => void;
	setUserInfo: (payload: Partial<UserInfo>) => void;
}

export const userActions = ({ set }: CreateActionsProps): UserActions => ({
	setNotificationStatus: (payload) =>
		set((state) => {
			state.notification = payload;
		}),

	updateUserPlan: (payload) =>
		set((state) => {
			state.userPlan = payload;
		}),

	updateUserAvatar: (payload) =>
		set((state) => {
			state.userAvatar = payload;
		}),

	updateUserApiKey: (payload) =>
		set((state) => {
			state.userAPIKey = payload;
		}),

	setUserInfo: (payload) =>
		set((state) => {
			Object.assign(state.userInfo, payload);
		})
});
