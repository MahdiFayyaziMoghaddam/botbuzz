"use client";
import DateSeparator from "@/components/dashboard/DateSeparator";
import HistoryLink, { HistoryModel } from "@/components/dashboard/History";
import Error from "@/components/icons/error";
import RemoveConversationModal from "@/components/modal/RemoveConversationModal";
import { useDashboardActions } from "@/contexts/DashboardContext";
import { useAppStore } from "@/contexts/DashboardContext";
import { Conversation } from "@/types/database";
import { Fragment, useState } from "react";

function dateFormatter(date: string) {
	const dateObject = new Date(date);
	return dateObject.toLocaleDateString(undefined, {
		weekday: "long",
		month: "long",
		day: "numeric",
		year: dateObject.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined
	});
}

function timeFormatter(date: string) {
	const dateObject = new Date(date);
	return dateObject.toLocaleTimeString(undefined, {});
}

export default function History() {
	const { removeConversationAction } = useDashboardActions();
	const conversations = useAppStore((s) => s.conversations);
	const personalities = useAppStore((s) => s.personalities);
	const [conversationId, setConversationId] = useState<Conversation["id"] | null>(null);
	const close = () => setConversationId(null);
	const confirm = () => {
		removeConversationAction(conversationId!);
		close();
	};
	return (
		<>
			<RemoveConversationModal open={!!conversationId} onClose={close} onConfirm={confirm} />
			<div className="relative flex flex-col overflow-hidden">
				{conversations.length === 0 ? (
					<EmptyHistory />
				) : (
					<div className="flex flex-col px-194 max-xl:px-130 max-lg:px-80 max-md:px-60 max-sm:px-30 max-xs:px-20 gap-42 max-lg:gap-28 max-md:gap-24 max-sm:gap-20 max-xs:gap-16 shrink overflow-auto h-full *:shrink-0 py-24 max-lg:py-20 max-md:py-16 max-sm:py-12 max-xs:py-10">
						{[
							...new Set(
								conversations.reduce<Array<string>>((prev, current) => {
									const created_at = prev.find((c) => dateFormatter(c) === dateFormatter(current.created_at));
									return [...prev, created_at ? created_at : current.created_at];
								}, [])
							)
						].map((date_created_at) => (
							<Fragment key={date_created_at}>
								<DateSeparator title={dateFormatter(date_created_at)} />
								{[
									...new Set(
										conversations.reduce<Array<Conversation>>(
											(prev, current) =>
												dateFormatter(current.created_at) === dateFormatter(date_created_at)
													? [...prev, current]
													: prev,
											[]
										)
									)
								].map((conversation) => (
									<div key={conversation.id} className="flex flex-col gap-16">
										<HistoryModel
											title={personalities.find(({ id }) => id === conversation.personality_id)?.name || "assistant"}
											imgSrc={personalities.find(({ id }) => id === conversation.personality_id)?.image || ""}
											date={timeFormatter(conversation.created_at)}
										/>
										<HistoryLink
											href={`/chat/${conversation.id}`}
											title={conversation.title}
											onRemove={() => {
												setConversationId(conversation.id);
											}}
										/>
									</div>
								))}
							</Fragment>
						))}
					</div>
				)}
			</div>
		</>
	);
}

function EmptyHistory() {
	return (
		<div className="flex flex-col justify-center items-center h-full gap-8 max-lg:gap-7 max-md:gap-6 max-sm:gap-5 max-xs:gap-4">
			<Error className="size-50 max-xl:size-47 max-lg:size-43 max-md:size-39 max-sm:size-35 max-xs:size-31 text-btn-purple" />
			<p className="text-center text-[1.6rem] max-xl:text-[1.5rem] max-lg:text-[1.4rem] max-md:text-[1.2rem] max-sm:text-[1.2rem] max-xs:text-[1.1rem]">
				No chat history yet
			</p>
			<p className="text-center text-[1.4rem] max-xl:text-[1.3rem] max-lg:text-[1.1rem] max-md:text-[1.1rem] max-sm:text-[1.1rem] max-xs:text-[1rem] text-typo-medium-gray">
				Start chatting with your AI personality
			</p>
		</div>
	);
}
