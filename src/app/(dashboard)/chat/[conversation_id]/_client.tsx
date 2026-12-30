"use client";

import ChatBox from "@/components/dashboard/ChatBox";
import { useAppStore } from "@/contexts/DashboardContext";
import { Message } from "@/types/database";
import { useEffect } from "react";

export default function Client({ conversation_id, messages: msgs }: { conversation_id: string; messages: Message[] }) {
	const conversations = useAppStore((s) => s.conversations);
	const personalities = useAppStore((s) => s.personalities);
	const messages = useAppStore((s) => s.messages);
	const userInfo = useAppStore((s) => s.userInfo);
	const userAvatar = useAppStore((s) => s.userAvatar);
	const { setUserPersonalityId, mergeMessages } = useAppStore((s) => s.actions);

	useEffect(() => {
		mergeMessages(msgs, conversation_id);
	}, [conversation_id, msgs, mergeMessages]);

	const identity = conversations.find(({ id }) => id === conversation_id);
	const personality = personalities.find(({ id }) => id === identity?.personality_id);

	useEffect(() => {
		if (personality) setUserPersonalityId(personality.id);
	}, [personality, setUserPersonalityId]);

	const conversationMessages = messages.filter((message) => message.conversation_id === conversation_id);

	return (
		<>
			{conversationMessages.map((message, index) => (
				<ChatBox
					key={message.id}
					role={message.role}
					date={message.created_at}
					title={message.role === "user" ? userInfo.name : personality?.name || "assistant"}
					imgSrc={message.role === "user" ? userAvatar : personality?.image || ""}
					content={message.content}
					isLast={index === conversationMessages.length - 1}
				/>
			))}
		</>
	);
}
