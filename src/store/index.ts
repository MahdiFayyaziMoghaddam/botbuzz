import { create, StateCreator } from "zustand";
import { State } from "@/types/store";
import { immer } from "zustand/middleware/immer";
import { chatActions, type ChatActions } from "./chatActions";
import { uiActions, type UIActions } from "./uiActions";
import { userActions, type UserActions } from "./userActions";
import { conversationActions, type ConversationActions } from "./conversationActions";
import { messageActions, type MessageActions } from "./messageActions";

interface Actions extends UIActions, UserActions, ChatActions, ConversationActions, MessageActions {}

type AppStore = State & {
	actions: Actions;
	hydrate: (state: Partial<State>) => void;
};

const state: State = {
	pendingData: { state: false, content: "" },
	isCollapsed: false,
	isDrawerOpened: false,
	notification: false,
	userAvatar: "/images/user.png",
	userInfo: { name: "", email: "", password: "", confirm: "" },
	userPlan: null,
	userAPIKey: "",
	isCompleting: "NOT_COMPLETED",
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

export const useAppStore = create<AppStore>()(
	immer((set, get) => ({
		...state,
		actions: createActions({ set, get }),
		hydrate: (partial) => useAppStore.setState((state) => Object.assign(state, partial))
	}))
);
