"use client";
import { updateUser, uploadUserAvatar } from "@/auth/actions";
import {
	addConversation as createConversation,
	removeConversation as deleteConversation,
	addMessage as createMessage,
	getMessages
} from "@/database/actions";
import useLoadingToast from "@/hooks/useLoadingToast";
import { searchStatusFromLine } from "@/lib/search-stream";
import { AppStore, createAppStore } from "@/store";
import type { Conversation, Subscription } from "@/types/database";
import type { State } from "@/types/store";
import type { UserInfo } from "@/types/user";
import { useCompletion } from "@ai-sdk/react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { StoreApi, useStore } from "zustand";

interface Context {
	store: StoreApi<AppStore>;
	updateUserAvatarAction: (file: File) => Promise<void>;
	removeConversationAction: (id: Conversation["id"]) => Promise<void>;
	updateUserPlanAction: (id: Subscription["id"]) => Promise<void>;
	updateUserInfoAction: (userInfo: UserInfo) => Promise<void>;
	updateUserNotificationAction: (notification: boolean) => void;
	isSearching: boolean;
	sendPromptProcess: (prompt?: string) => Promise<void>;
	stopPromptProcess: () => void;
	updateUserAPIkeyAction: (apiKey: string) => Promise<void>;
}

const DashboardContext = createContext<Context | null>(null);

const errorMessage = (error: unknown) =>
	error instanceof Error ? error.message : "Unexpected error, please try again.";

const conversationIdFromPathname = (pathname: string) => {
	if (!pathname.startsWith("/chat/")) return null;
	return pathname.slice("/chat/".length).split("/")[0] || null;
};

export const DashboardContextProvider = ({
	children,
	initialState
}: {
	children: ReactNode;
	initialState: Partial<State>;
}) => {
	const [store] = useState(() => createAppStore(initialState));
	const useAppStore = <T,>(selector: (state: AppStore) => T) => useStore(store, selector);
	const { state: isPending, content: pendingMessage } = useAppStore((s) => s.pendingData);
	const messages = useAppStore((s) => s.messages);
	const userPersonalityID = useAppStore((s) => s.userPersonalityID);
	const userAPIKey = useAppStore((s) => s.userAPIKey);
	const userPrompt = useAppStore((s) => s.userPrompt);
	const isCompleting = useAppStore((s) => s.isCompleting);
	const {
		setPendingMessage,
		setIsPending,
		setCompleting,
		addConversation,
		removeConversation,
		updateUserPlan,
		setNotificationStatus,
		updateUserAvatar,
		setUserInfo,
		setUserPrompt,
		updateUserApiKey,
		addMessage,
		removeMessage,
		resolveMessage,
		mergeMessages,
		updateLastMessage,
		markMessageSent
	} = useAppStore((s) => s.actions);
	const pathname = usePathname();
	const router = useRouter();
	const activeStreamConversationId = useRef<string | null>(null);
	const sendingRef = useRef(false);
	const searchScanToken = useRef(0);
	const [isSearching, setIsSearching] = useState(false);
	useLoadingToast(pendingMessage, isPending);

	const scanSearchStream = useCallback(async (response: Response, token: number) => {
		const isCurrent = () => token === searchScanToken.current;
		let clone: Response;
		try {
			clone = response.clone();
		} catch {
			return;
		}
		const body = clone.body;
		if (!body) return;
		const reader = body.getReader();
		const decoder = new TextDecoder();
		let buffer = "";
		try {
			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split(/\r?\n/);
				buffer = lines.pop() ?? "";
				for (const line of lines) {
					if (!isCurrent()) return;
					const searching = searchStatusFromLine(line);
					if (searching !== null) setIsSearching(searching);
				}
			}
			buffer += decoder.decode();
			const searching = searchStatusFromLine(buffer);
			if (searching !== null && isCurrent()) setIsSearching(searching);
		} catch {
			// Best-effort: the indicator simply stops updating if scanning fails.
		}
	}, []);

	const fetchWithSearchStatus = useCallback<typeof fetch>(
		(input, init) => {
			const token = ++searchScanToken.current;
			return fetch(input, init).then((response) => {
				void scanSearchStream(response, token);
				return response;
			});
		},
		[scanSearchStream]
	);

	const handleCompletionFinish = useCallback(
		(_prompt: string, completion: string) => {
			const conversationId = activeStreamConversationId.current;
			if (conversationId && completion) updateLastMessage(completion, conversationId);
			activeStreamConversationId.current = null;
			searchScanToken.current += 1;
			setIsSearching(false);
			setCompleting("NOT_COMPLETED");
		},
		[setCompleting, updateLastMessage]
	);

	const handleCompletionError = useCallback(
		(error: Error) => {
			activeStreamConversationId.current = null;
			searchScanToken.current += 1;
			setIsSearching(false);
			setCompleting("NOT_COMPLETED");
			toast.error(error.message);
		},
		[setCompleting]
	);

	const completionOptions = useMemo(
		() => ({
			api: "/api/chat",
			fetch: fetchWithSearchStatus,
			onFinish: handleCompletionFinish,
			onError: handleCompletionError
		}),
		[fetchWithSearchStatus, handleCompletionFinish, handleCompletionError]
	);

	const { complete, stop, completion } = useCompletion(completionOptions);

	useEffect(() => {
		if (!isPending) {
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setPendingMessage("");
		}
	}, [isPending, setPendingMessage]);

	useEffect(() => {
		if (isCompleting !== "COMPLETING" || !completion) return;
		const conversationId = activeStreamConversationId.current;
		if (!conversationId) return;
		const lastMessage = messages.at(-1);
		if (
			!lastMessage ||
			lastMessage.role !== "assistant" ||
			lastMessage.conversation_id !== conversationId ||
			lastMessage.content === completion
		) {
			return;
		}
		updateLastMessage(completion, conversationId);
	}, [completion, isCompleting, messages, updateLastMessage]);

	useEffect(() => {
		const conversationId = conversationIdFromPathname(pathname);
		if (!conversationId || isCompleting !== "NOT_COMPLETED") return;

		let active = true;
		(async () => {
			try {
				const { data, error } = await getMessages(conversationId);
				if (!active || error || !data) return;
				mergeMessages(data, conversationId);
			} catch {
				// Keep the messages already shown when reconciliation fails.
			}
		})();

		return () => {
			active = false;
		};
	}, [pathname, isCompleting, getMessages, mergeMessages]);

	const addConversationAction = useCallback(
		async (personality_id: string, title?: string) => {
			setIsPending(true);
			try {
				const { data, error } = await createConversation(personality_id, title);
				if (error) {
					toast.error(error.message);
					return { data: null };
				}
				if (!data) return { data: null };
				addConversation(data);
				return { data };
			} catch (error) {
				toast.error(errorMessage(error));
				return { data: null };
			} finally {
				setIsPending(false);
			}
		},
		[setIsPending, addConversation]
	);

	const updateUserPlanAction = useCallback(
		async (id: Subscription["id"]) => {
			setIsPending(true);
			try {
				const { error } = await updateUser({ subscriptionID: id });
				if (error) {
					toast.error(error);
					return;
				}
				const subscription = store.getState().subscriptions.find((s) => s.id === id);
				if (subscription) updateUserPlan(subscription);
			} catch (error) {
				toast.error(errorMessage(error));
			} finally {
				setIsPending(false);
			}
		},
		[store, setIsPending, updateUserPlan]
	);

	const removeConversationAction = useCallback(
		async (id: Conversation["id"]) => {
			const previous = store.getState().conversations.find((c) => c.id === id);
			removeConversation(id);
			setIsPending(true);
			try {
				const { error } = await deleteConversation(id);
				if (error) {
					toast.error(error.message);
					if (previous) addConversation(previous);
				}
			} catch (error) {
				toast.error(errorMessage(error));
				if (previous) addConversation(previous);
			} finally {
				setIsPending(false);
			}
		},
		[store, setIsPending, removeConversation, addConversation]
	);

	const updateUserAvatarAction = useCallback(
		async (file: File) => {
			setIsPending(true);
			try {
				const { data, error } = await uploadUserAvatar(file);
				if (error) {
					toast.error(error);
					return;
				}
				if (data) {
					toast.success("User avatar updated successfully");
					updateUserAvatar(data);
				}
			} catch (error) {
				toast.error(errorMessage(error));
			} finally {
				setIsPending(false);
			}
		},
		[setIsPending, updateUserAvatar]
	);

	const updateUserInfoAction = useCallback(
		async (userInfo: UserInfo) => {
			setIsPending(true);
			try {
				const { error } = await updateUser(userInfo);
				if (error) {
					toast.error(error);
					return;
				}
				toast.success("User information updated successfully");
				setUserInfo({ confirm: "", email: "", name: "", password: "" });
			} catch (error) {
				toast.error(errorMessage(error));
			} finally {
				setIsPending(false);
			}
		},
		[setIsPending, setUserInfo]
	);

	const updateUserNotificationAction = useCallback(
		(notification: boolean) => {
			const persistNotification = async (next: boolean) => {
				const previous = store.getState().notification;

				setNotificationStatus(next);
				setIsPending(true);
				try {
					const { error } = await updateUser({ notification: next });
					if (error) {
						toast.error(error);
						setNotificationStatus(previous);
					}
				} catch (error) {
					toast.error(errorMessage(error));
					setNotificationStatus(previous);
				} finally {
					setIsPending(false);
				}
			};

			if (typeof Notification === "undefined") {
				void persistNotification(notification);
				return;
			}

			switch (Notification.permission) {
				case "denied":
					toast.error("Notification permission denied");
					if (notification) void persistNotification(false);
					break;
				case "granted":
					void persistNotification(notification);
					break;
				case "default":
					void Notification.requestPermission().then((permission) => {
						void persistNotification(permission === "granted");
					});
					break;
				default:
					break;
			}
		},
		[store, setIsPending, setNotificationStatus]
	);

	const startCompletionAction = useCallback(
		(prompt: string, conversationId?: string) => {
			activeStreamConversationId.current = conversationId ?? null;
			setIsSearching(false);
			setCompleting("COMPLETING");
			complete(prompt, {
				body: {
					personality_id: userPersonalityID,
					api_key: userAPIKey,
					conversation_id: conversationId
				}
			});
		},
		[complete, userPersonalityID, userAPIKey, setCompleting]
	);

	const sendPromptProcess = useCallback(
		async (prompt?: string) => {
			const promptToSend = (prompt ?? userPrompt).trim();

			if (!promptToSend || sendingRef.current || store.getState().isCompleting === "COMPLETING") {
				return;
			}

			sendingRef.current = true;
			let pendingUserId: string | null = null;
			let pendingAssistantId: string | null = null;

			try {
				let conversationId: string;

				if (pathname === "/chat") {
					const { data } = await addConversationAction(
						userPersonalityID,
						promptToSend.split(" ").slice(0, 8).join(" ")
					);

					if (!data) return;

					conversationId = data.id;
					router.replace(`/chat/${conversationId}`);
				} else {
					const id = conversationIdFromPathname(pathname);
					if (!id) return;
					conversationId = id;
				}

				setUserPrompt("");

				pendingUserId = addMessage({
					content: promptToSend,
					conversation_id: conversationId,
					role: "user"
				});
				markMessageSent();

				const { error, data: sentMessage } = await createMessage(conversationId, "user", promptToSend);

				if (error) {
					removeMessage(pendingUserId);
					pendingUserId = null;
					setUserPrompt(promptToSend);
					toast.error(errorMessage(error));
					return;
				}

				if (sentMessage) {
					resolveMessage(pendingUserId, sentMessage);
					pendingUserId = null;
				}

				pendingAssistantId = addMessage({
					content: "",
					conversation_id: conversationId,
					role: "assistant"
				});

				startCompletionAction(promptToSend, conversationId);
			} catch (error) {
				activeStreamConversationId.current = null;
				if (pendingAssistantId) removeMessage(pendingAssistantId);
				if (pendingUserId) removeMessage(pendingUserId);
				setUserPrompt(promptToSend);
				setCompleting("NOT_COMPLETED");
				toast.error(errorMessage(error));
			} finally {
				sendingRef.current = false;
			}
		},
		[
			userPrompt,
			pathname,
			userPersonalityID,
			store,
			addConversationAction,
			router,
			setUserPrompt,
			addMessage,
			createMessage,
			removeMessage,
			resolveMessage,
			startCompletionAction,
			setCompleting,
			markMessageSent
		]
	);

	const stopPromptProcess = useCallback(() => {
		activeStreamConversationId.current = null;
		searchScanToken.current += 1;
		setIsSearching(false);
		stop();
		setCompleting("NOT_COMPLETED");
	}, [stop, setCompleting]);

	const updateUserAPIkeyAction = useCallback(
		async (apiKey: string) => {
			setIsPending(true);
			try {
				const { error } = await updateUser({ apiKey });
				if (error) {
					toast.error(error);
					return;
				}
				toast.success("User API key updated successfully");
				updateUserApiKey(apiKey);
			} catch (error) {
				toast.error(errorMessage(error));
			} finally {
				setIsPending(false);
			}
		},
		[setIsPending, updateUserApiKey]
	);

	const value = useMemo(
		() => ({
			store,
			updateUserAvatarAction,
			removeConversationAction,
			updateUserPlanAction,
			updateUserInfoAction,
			updateUserNotificationAction,
			isSearching,
			sendPromptProcess,
			stopPromptProcess,
			updateUserAPIkeyAction
		}),
		[
			store,
			updateUserAvatarAction,
			removeConversationAction,
			updateUserPlanAction,
			updateUserInfoAction,
			updateUserNotificationAction,
			isSearching,
			sendPromptProcess,
			stopPromptProcess,
			updateUserAPIkeyAction
		]
	);

	return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
};

export const useDashboardActions = () => {
	const context = useContext(DashboardContext);
	if (!context) throw new Error("useDashboardActions must be used within DashboardContextProvider");
	const { store, ...actions } = context;
	return actions;
};

export const useAppStore = <T,>(selector: (state: AppStore) => T) => {
	const context = useContext(DashboardContext);
	if (!context) throw new Error("useAppStore must be used within DashboardContextProvider");
	return useStore(context.store, selector);
};
