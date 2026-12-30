"use client";
import Copy from "@/components/icons/copy";
import LikeOutline from "@/components/icons/like-outline";
import DislikeOutline from "@/components/icons/dislike-outline";
import Refresh from "@/components/icons/refresh";
import Image from "../image/Image";
import { toast } from "react-toastify";
import { Message } from "@/types/database";
import { staticImages } from "../image/static-images";
import Loader from "@/components/loader/Loader";
import DOMPurify from "dompurify";
import { marked } from "marked";
import "@/lib/highlight";
import { useMemo } from "react";
import "./markdown.css";
import { useAppStore, useDashboardActions } from "@/contexts/DashboardContext";

interface ChatBox extends Pick<Message, "content" | "role"> {
	imgSrc: string;
	date?: string;
	title?: string;
	isLast?: boolean;
}

function timestampFormatter(timestamp: string): string {
	const date = new Date(timestamp);
	const day = String(date.getDate()).padStart(2, "0");
	const month = date.toLocaleString("en-US", { month: "long" });
	const hours = date.getHours();
	const minutes = String(date.getMinutes()).padStart(2, "0");
	return `${day} ${month} ▪ ${hours}:${minutes}`;
}

export default function ChatBox({ role = "user", date, imgSrc, content, title, isLast = false }: ChatBox) {
	const direction = /[\u0590-\u083F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(content) ? "rtl" : "ltr";
	const html = useMemo(() => DOMPurify.sanitize(marked.parse(content).toString(), { ADD_ATTR: ["target"] }), [content]);
	const isCompleting = useAppStore((s) => s.isCompleting);
	const { isSearching } = useDashboardActions();
	const showSearching = role === "assistant" && isCompleting === "COMPLETING" && isSearching && isLast;
	return (
		<>
			{role === "assistant" ? (
				<div className="w-full">
					<div className="flex items-center gap-8 max-sm:gap-6 max-xs:gap-5 mb-16 max-lg:mb-14 max-md:mb-12 max-sm:mb-10 max-xs:mb-8">
						<Image
							src={staticImages[`${imgSrc}`] || staticImages.default}
							alt="model"
							className="relative size-32 max-lg:size-28 max-md:size-24 max-sm:size-20 max-xs:size-18 rounded-[0.8rem] max-lg:rounded-[0.7rem] max-md:rounded-[0.6rem] max-sm:rounded-[0.5rem] max-xs:rounded-[0.4rem] flex items-center justify-center shrink-0"
						/>
						<span className="font-semibold max-lg:text-[1.4rem] max-md:text-[1.2rem] max-sm:text-[1.1rem] max-xs:text-[1rem] text-btn-purple select-none">
							{title}
						</span>
						<span className="text-[0.9rem] max-lg:text-[0.8rem] max-md:text-[0.8rem] max-sm:text-[0.8rem] max-xs:text-[0.8rem] text-typo-light-gray select-none">
							{timestampFormatter(date!)}
						</span>
					</div>
					<div className="bg-glass-white text-[1.4rem] max-lg:text-[1.2rem] max-md:text-[1.1rem] max-sm:text-[1.1rem] border border-glass-stroke rounded-[1.2rem] max-lg:rounded-[1.1rem] max-md:rounded-[1rem] max-sm:rounded-[0.9rem] max-xs:rounded-[0.8rem] p-16 max-lg:p-14 max-md:p-12 max-sm:p-10 max-xs:p-8">
						{!content && isCompleting === "COMPLETING" ? (
							<div className="flex items-center gap-8">
								<Loader className="size-24" />
								<span className="text-typo-light-gray">{showSearching ? "Searching..." : "Generating response..."}</span>
							</div>
						) : (
							<>
								{showSearching && (
									<div className="flex items-center gap-8 mb-12 max-xl:mb-11! max-lg:mb-10! max-md:mb-9! max-sm:mb-8! max-xs:mb-7!">
										<Loader className="size-24" />
										<span className="text-typo-light-gray">Searching...</span>
									</div>
								)}
								<div
									className="markdown-body *:mb-12! max-xl:*:mb-11! max-lg:*:mb-10! max-md:*:mb-9! max-sm:*:mb-8! max-xs:*:mb-7!"
									dir={direction}
									onClick={async (e) => {
										const button = e.target instanceof Element ? e.target.closest<HTMLButtonElement>("[data-copy-code]") : null;
										const code = button?.closest(".code-block")?.querySelector("code");
										if (!button || !code || button.dataset.copied) return;
										try {
											await navigator.clipboard.writeText((code.textContent ?? "").replace(/\n$/, ""));
											button.dataset.copied = "true";
											setTimeout(() => delete button.dataset.copied, 1500);
										} catch {
											toast.error("Failed to copy!");
										}
									}}
									dangerouslySetInnerHTML={{ __html: html }}
								></div>
								<div className="flex items-center gap-12 max-lg:gap-11 max-md:gap-10 max-sm:gap-9 max-xs:gap-8 mt-16 max-lg:mt-14 max-md:mt-12 max-sm:mt-10 max-xs:mt-8">
									<button className="*:size-12 max-lg:*:size-11 max-md:*:size-10 max-sm:*:size-9 max-xs:*:size-9 text-typo-medium-gray hover:text-icon-purple duration-300 cursor-pointer outline-none">
										<LikeOutline />
									</button>
									<hr className="h-9 max-lg:h-8 max-md:h-7 max-sm:h-6 max-xs:h-6 border-glass-stroke" />
									<button className="*:size-12 max-lg:*:size-11 max-md:*:size-10 max-sm:*:size-9 max-xs:*:size-9 text-typo-medium-gray hover:text-error duration-300 cursor-pointer outline-none">
										<DislikeOutline />
									</button>
									<hr className="h-9 max-lg:h-8 max-md:h-7 max-sm:h-6 max-xs:h-6 border-glass-stroke" />
									<button
										className="*:size-12 max-lg:*:size-11 max-md:*:size-10 max-sm:*:size-9 max-xs:*:size-9 text-typo-medium-gray hover:text-typo-light-white duration-300 cursor-pointer outline-none"
										onClick={async () => {
											try {
												if (window.navigator) await navigator.clipboard.writeText(content);
												toast.success("Copied to clipboard");
											} catch {
												toast.error("Failed to copy!");
											}
										}}
									>
										<Copy />
									</button>
									<hr className="h-9 max-lg:h-8 max-md:h-7 max-sm:h-6 max-xs:h-6 border-glass-stroke" />
									<button className="*:size-12 max-lg:*:size-11 max-md:*:size-10 max-sm:*:size-9 max-xs:*:size-9 text-typo-medium-gray hover:text-typo-light-white duration-300 cursor-pointer outline-none">
										<Refresh />
									</button>
								</div>
							</>
						)}
					</div>
				</div>
			) : (
				<div className="flex flex-col items-end ml-auto">
					<div className="flex items-center gap-8 max-sm:gap-6 max-xs:gap-5 mb-16 max-lg:mb-14 max-md:mb-12 max-sm:mb-10 max-xs:mb-8">
						<span className="text-[0.9rem] max-lg:text-[0.8rem] max-md:text-[0.8rem] max-sm:text-[0.8rem] max-xs:text-[0.8rem] text-typo-light-gray select-none">
							{timestampFormatter(date!)}
						</span>
						<Image
							src={imgSrc}
							alt="user"
							className="relative size-32 max-lg:size-28 max-md:size-24 max-sm:size-20 max-xs:size-18 rounded-[0.8rem] max-lg:rounded-[0.7rem] max-md:rounded-[0.6rem] max-sm:rounded-[0.5rem] max-xs:rounded-[0.4rem] shrink-0"
						/>
					</div>
					<div className="bg-onboarding border border-glass-stroke rounded-[1.2rem] max-lg:rounded-[1.1rem] max-md:rounded-[1rem] max-sm:rounded-[0.9rem] max-xs:rounded-[0.8rem] p-16 max-lg:p-14 max-md:p-12 max-sm:p-10 max-xs:p-8 text-typo-light-white text-[1.4rem] max-lg:text-[1.2rem] max-md:text-[1.1rem] max-sm:text-[1.1rem]">
						{content}
					</div>
				</div>
			)}
		</>
	);
}
