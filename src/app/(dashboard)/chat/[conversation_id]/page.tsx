import { getMessages } from "@/database/actions";
import Client from "./_client";

export const generateMetadata = () => {
	return { title: "Chat | BotBuzz" };
};

export default async function ChatSession({ params }: { params: Promise<{ conversation_id: string }> }) {
	const { conversation_id } = await params;
	const { data, error } = await getMessages(conversation_id);
	if (error) {
		return (
			<div className="flex flex-col items-center justify-center h-full gap-8 px-24 text-center">
				<p className="text-[1.6rem] font-semibold">Couldn&apos;t load this conversation</p>
				<p className="text-typo-medium-gray">Please refresh the page or try again later.</p>
			</div>
		);
	}
	return <Client conversation_id={conversation_id} messages={data ?? []} />;
}
