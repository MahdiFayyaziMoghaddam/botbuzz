"use client";
import ChatFooter from "@/components/dashboard/ChatFooter";
import { useAppStore } from "@/contexts/DashboardContext";
import { usePathname } from "next/navigation";
import React, { useEffect } from "react";

export default function ChatLayout({ children }: { children: React.ReactNode }) {
	const messages = useAppStore((s) => s.messages);
	const sendCount = useAppStore((s) => s.sendCount);
	const messagesBoxRef = React.useRef<HTMLDivElement>(null);
	const stickToBottom = React.useRef(true);
	const previousPathname = React.useRef<string | null>(null);
	const previousSendCount = React.useRef(sendCount);
	const pathname = usePathname();

	useEffect(() => {
		const box = messagesBoxRef.current;
		if (!box) return;

		const sent = sendCount !== previousSendCount.current;
		previousSendCount.current = sendCount;

		if (previousPathname.current !== pathname || sent) {
			previousPathname.current = pathname;
			stickToBottom.current = true;
		}

		if (!stickToBottom.current) return;
		// Jump instantly: a smooth scroll fires onScroll mid-flight and flips stickToBottom off.
		box.scrollTo({ top: box.scrollHeight });
	}, [messages, pathname, sendCount]);

	return (
		<>
			<div className="relative flex flex-col overflow-hidden">
				<div
					className="flex flex-col px-194 max-xl:px-130 max-lg:px-80 max-md:px-60 max-sm:px-30 max-xs:px-20 gap-32 max-lg:gap-28 max-md:gap-24 max-sm:gap-20 max-xs:gap-16 my-24 max-lg:my-20 max-md:my-16 max-sm:my-12 max-xs:my-10 shrink overflow-auto h-full"
					ref={messagesBoxRef}
					onScroll={() => {
						const box = messagesBoxRef.current;
						if (!box) return;
						stickToBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
					}}
				>
					{children}
				</div>
				<ChatFooter />
			</div>
		</>
	);
}
