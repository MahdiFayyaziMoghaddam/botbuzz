import { createStore, StateCreator } from "zustand";
import { State } from "@/types/store";
import { immer } from "zustand/middleware/immer";
import { chatActions, type ChatActions } from "./chatActions";
import { uiActions, type UIActions } from "./uiActions";
import { userActions, type UserActions } from "./userActions";
import { conversationActions, type ConversationActions } from "./conversationActions";
import { messageActions, type MessageActions } from "./messageActions";

interface Actions extends UIActions, UserActions, ChatActions, ConversationActions, MessageActions {}

export type AppStore = State & {
	actions: Actions;
};

const defaultState: State = {
	pendingData: { state: false, content: "" },
	isCollapsed: false,
	isDrawerOpened: false,
	notification: false,
	userAvatar: "/images/user.png",
	userInfo: { name: "", email: "", password: "", confirm: "" },
	userPlan: null,
	userAPIKey: "",
	isCompleting: "NOT_COMPLETED",
	sendCount: 0,
	userPrompt: "",
	userPersonalityID: "",
	personalities: [],
	subscriptions: [],
	conversations: [],
	messages: []
};

const createActions = (context: CreateActionsProps) => ({
	...uiActions(context),
	...userActions(context),
	...chatActions(context),
	...conversationActions(context),
	...messageActions(context)
});

export type CreateActionsProps = {
	set: Parameters<StateCreator<AppStore, [["zustand/immer", never]]>>[0];
	get: Parameters<StateCreator<AppStore, [["zustand/immer", never]]>>[1];
};

export const createAppStore = (initialState: Partial<State>) => {
	return createStore<AppStore>()(
		immer((set, get) => ({
			...defaultState,
			...initialState,
			actions: createActions({ set, get })
		}))
	);
};
