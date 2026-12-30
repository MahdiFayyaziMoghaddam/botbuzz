import { getUser } from "@/auth/actions";
import { createGoogle } from "@ai-sdk/google";
import {
	checkConversationAccess,
	createAssistantMessage,
	getPersonality,
	isAssistantMessageInConversation,
	updateMessage
} from "@/database/actions";
import { instructions } from "@/database/instructions";
import { createUIMessageStreamResponse, streamText, toUIMessageStream, type UIMessageChunk } from "ai";
import { env } from "@/utils/env";

const MAX_PROMPT_LENGTH = 8000;

const createSearchStatusTransform = () => {
	const openToolCalls = new Set<string>();
	return new TransformStream<UIMessageChunk, UIMessageChunk>({
		transform(chunk, controller) {
			const stopSearching = () => {
				if (openToolCalls.size === 0) return;
				openToolCalls.clear();
				controller.enqueue({ type: "data-search", data: { searching: false } });
			};

			if (chunk.type === "tool-input-available" && chunk.toolName === "google_search") {
				openToolCalls.add(chunk.toolCallId);
				controller.enqueue({ type: "data-search", data: { searching: true } });
				return;
			}
			if (
				(chunk.type === "tool-output-available" || chunk.type === "tool-output-error") &&
				openToolCalls.has(chunk.toolCallId)
			) {
				openToolCalls.delete(chunk.toolCallId);
				controller.enqueue({ type: "data-search", data: { searching: false } });
				return;
			}
			if (chunk.type.startsWith("tool-")) return;
			if (chunk.type === "finish" || chunk.type === "abort" || chunk.type === "error") {
				stopSearching();
			}
			controller.enqueue(chunk);
		}
	});
};

export async function POST(req: Request) {
	const { user, error: authError } = await getUser();
	if (!user?.id || authError) {
		return new Response("Unauthorized", { status: 401 });
	}

	let body: Record<string, unknown>;
	try {
		const parsed: unknown = await req.json();
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			return new Response("Invalid request body", { status: 400 });
		}
		body = parsed as Record<string, unknown>;
	} catch {
		return new Response("Invalid JSON", { status: 400 });
	}

	const { prompt, personality_id, api_key, conversation_id, assistant_message_id } = body;

	if (typeof prompt !== "string" || !prompt.trim() || prompt.length > MAX_PROMPT_LENGTH) {
		return new Response("Invalid prompt length", { status: 400 });
	}
	if (typeof personality_id !== "string" || !personality_id) {
		return new Response("Invalid personality", { status: 400 });
	}
	if (api_key !== undefined && typeof api_key !== "string") {
		return new Response("Invalid API key", { status: 400 });
	}
	if (conversation_id !== undefined && typeof conversation_id !== "string") {
		return new Response("Invalid conversation", { status: 400 });
	}
	if (assistant_message_id !== undefined && typeof assistant_message_id !== "string") {
		return new Response("Invalid message", { status: 400 });
	}
	if (assistant_message_id !== undefined && !conversation_id) {
		return new Response("Conversation is required", { status: 400 });
	}

	try {
		const { GOOGLE_GENERATIVE_AI_API_KEY } = env();

		const { data, error } = await getPersonality(personality_id);
		if (error) return new Response("Failed to load personality", { status: 500 });
		if (!data || data.length === 0) return new Response("Personality not found", { status: 404 });

		if (conversation_id) {
			const { error: accessError } = await checkConversationAccess(conversation_id);
			if (accessError) {
				if (accessError.message === "Unauthorized") {
					return new Response("Unauthorized", { status: 401 });
				}
				if (accessError.message === "Conversation not found") {
					return new Response("Conversation not found", { status: 404 });
				}
				return new Response("Failed to verify conversation", { status: 500 });
			}
		}

		if (assistant_message_id && conversation_id) {
			const { ok, error: verifyError } = await isAssistantMessageInConversation(
				assistant_message_id,
				conversation_id
			);
			if (verifyError) return new Response("Failed to verify message", { status: 500 });
			if (!ok) return new Response("Message not found", { status: 404 });
		}

		const google = createGoogle({
			apiKey: (api_key as string | undefined) || GOOGLE_GENERATIVE_AI_API_KEY
		});
		const model = google.interactions("gemini-3.5-flash");

		let accumulatedContent = "";
		let persisted = false;
		const persistAssistantMessage = async (content: string) => {
			if (persisted || !content) return;
			persisted = true;
			try {
				const { error: persistError } = assistant_message_id
					? await updateMessage(assistant_message_id, content)
					: conversation_id
						? await createAssistantMessage(conversation_id, content)
						: { error: null };
				if (persistError) {
					persisted = false;
					console.error("Failed to persist assistant message", persistError);
				}
			} catch (error) {
				persisted = false;
				console.error("Failed to persist assistant message", error);
			}
		};

		const { stream } = streamText({
			model,
			tools: { google_search: google.tools.googleSearch({}) },
			abortSignal: req.signal,
			instructions: instructions(data[0]),
			prompt: prompt.trim(),
			onChunk: ({ chunk }) => {
				if (chunk.type === "text-delta") {
					accumulatedContent += chunk.text;
				}
			},
			onEnd: async (event) => {
				await persistAssistantMessage(accumulatedContent || event.text);
			},
			onAbort: async () => {
				await persistAssistantMessage(accumulatedContent);
			}
		});

		return createUIMessageStreamResponse({
			stream: toUIMessageStream({ stream }).pipeThrough(createSearchStatusTransform())
		});
	} catch (error) {
		console.error(error);
		return new Response("Failed to generate response", { status: 500 });
	}
}
