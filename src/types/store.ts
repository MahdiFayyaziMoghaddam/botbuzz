import { Message, Conversation, Personality, Subscription } from "./database";
import { UserInfo } from "./user";
import { PartialBy } from "./utils";

type CompletingState = "COMPLETING" | "NOT_COMPLETED";

interface PendingData {
	state: boolean;
	content: string;
}

export type StoreMessage = PartialBy<Message, "updated_at"> & { pending?: boolean };

export interface State {
	pendingData: PendingData;
	notification: boolean;
	userPlan: Subscription | null;
	subscriptions: Subscription[];
	personalities: Personality[];
	conversations: Conversation[];
	messages: StoreMessage[];
	userAvatar: string;
	userPrompt: string;
	userPersonalityID: Personality["id"];
	userInfo: UserInfo;
	userAPIKey: string;
	isDrawerOpened: boolean;
	isCollapsed: boolean;
	isCompleting: CompletingState;
	sendCount: number;
}
