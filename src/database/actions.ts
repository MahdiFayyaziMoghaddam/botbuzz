"use server";
import { getUser } from "@/auth/actions";
import { createDBClient } from "@/lib/supabase";
import { Conversation, Message, Personality, Subscription } from "@/types/database";
import { cache } from "react";

const getCurrentUserId = async () => {
	const { user, error } = await getUser();
	if (!user?.id || error) return null;
	return user.id;
};

const ownsConversation = async (
	supabase: Awaited<ReturnType<typeof createDBClient>>,
	conversationId: string,
	userId: string
) => {
	const { data, error } = await supabase
		.from("conversations")
		.select("id")
		.eq("id", conversationId)
		.eq("user_id", userId)
		.maybeSingle();
	return { owned: Boolean(data) && !error, error };
};

export const getConversations = async () => {
	const userId = await getCurrentUserId();
	if (!userId) return { data: [] as Conversation[], error: new Error("Unauthorized") };
	const supabase = await createDBClient();
	const { data, error } = await supabase.from("conversations").select("*").eq("user_id", userId);
	return { data: data as Conversation[], error };
};

export const addConversation = async (personality_id: string, title?: string) => {
	const userId = await getCurrentUserId();
	if (!userId) return { data: null, error: new Error("Unauthorized") };
	const supabase = await createDBClient();
	const { error, data } = await supabase
		.from("conversations")
		.insert({ user_id: userId, personality_id, title: title || `Conversation ${new Date().toLocaleString()}` })
		.select()
		.single();
	return { error, data: data as Conversation };
};

export const removeConversation = async (id: string) => {
	const userId = await getCurrentUserId();
	if (!userId) return { error: new Error("Unauthorized") };
	const supabase = await createDBClient();
	const { owned, error: ownershipError } = await ownsConversation(supabase, id, userId);
	if (ownershipError) return { error: ownershipError };
	if (!owned) return { error: new Error("Conversation not found") };

	const { error: messageError } = await supabase.from("messages").delete().eq("conversation_id", id);
	if (messageError) return { error: messageError };
	const { error: conversationError } = await supabase
		.from("conversations")
		.delete()
		.eq("id", id)
		.eq("user_id", userId);
	return { error: conversationError };
};

export const getMessages = async (conversationId: string) => {
	const userId = await getCurrentUserId();
	if (!userId) return { data: [] as Message[], error: new Error("Unauthorized") };
	const supabase = await createDBClient();
	const { owned, error: ownershipError } = await ownsConversation(supabase, conversationId, userId);
	if (ownershipError) return { data: [] as Message[], error: ownershipError };
	if (!owned) return { data: [] as Message[], error: new Error("Conversation not found") };

	const { data, error } = await supabase
		.from("messages")
		.select("*")
		.eq("conversation_id", conversationId)
		.order("created_at", { ascending: true });
	return { data: data as Message[], error };
};

export const addMessage = async (conversationId: string, role: "user" | "assistant", content: string) => {
	if (!content) return { error: new Error("Content cannot be empty"), data: null };
	const userId = await getCurrentUserId();
	if (!userId) return { error: new Error("Unauthorized"), data: null };
	const supabase = await createDBClient();
	const { owned, error: ownershipError } = await ownsConversation(supabase, conversationId, userId);
	if (ownershipError) return { error: ownershipError, data: null };
	if (!owned) return { error: new Error("Conversation not found"), data: null };

	const { data, error } = await supabase
		.from("messages")
		.insert({ conversation_id: conversationId, role, content })
		.select()
		.single();
	return { error, data: data as Message };
};

export const updateMessage = async (messageId: string, content: string) => {
	const userId = await getCurrentUserId();
	if (!userId) return { error: new Error("Unauthorized") };
	const supabase = await createDBClient();

	const { data: existing, error: fetchError } = await supabase
		.from("messages")
		.select("id, conversation_id")
		.eq("id", messageId)
		.maybeSingle();
	if (fetchError) return { error: fetchError };
	if (!existing) return { error: new Error("Message not found") };

	const { owned, error: ownershipError } = await ownsConversation(supabase, existing.conversation_id, userId);
	if (ownershipError) return { error: ownershipError };
	if (!owned) return { error: new Error("Message not found") };

	const { data, error } = await supabase
		.from("messages")
		.update({ content, updated_at: new Date().toISOString() })
		.eq("id", messageId)
		.select()
		.single();
	return { error, data: data as Message };
};

export const createAssistantMessage = async (conversationId: string, content = "") => {
	const userId = await getCurrentUserId();
	if (!userId) return { error: new Error("Unauthorized"), data: null };
	const supabase = await createDBClient();
	const { owned, error: ownershipError } = await ownsConversation(supabase, conversationId, userId);
	if (ownershipError) return { error: ownershipError, data: null };
	if (!owned) return { error: new Error("Conversation not found"), data: null };

	const { data, error } = await supabase
		.from("messages")
		.insert({ conversation_id: conversationId, role: "assistant", content })
		.select()
		.single();
	return { error, data: data as Message };
};

export const checkConversationAccess = async (conversationId: string) => {
	const userId = await getCurrentUserId();
	if (!userId) return { error: new Error("Unauthorized") };
	const supabase = await createDBClient();
	const { owned, error } = await ownsConversation(supabase, conversationId, userId);
	if (error) return { error: new Error("Failed to verify conversation") };
	if (!owned) return { error: new Error("Conversation not found") };
	return { error: null };
};

export const isAssistantMessageInConversation = async (messageId: string, conversationId: string) => {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: new Error("Unauthorized") };
	const supabase = await createDBClient();
	const { owned, error: ownershipError } = await ownsConversation(supabase, conversationId, userId);
	if (ownershipError) return { ok: false, error: ownershipError };
	if (!owned) return { ok: false, error: null };

	const { data, error } = await supabase
		.from("messages")
		.select("id")
		.eq("id", messageId)
		.eq("conversation_id", conversationId)
		.eq("role", "assistant")
		.maybeSingle();
	if (error) return { ok: false, error };
	return { ok: Boolean(data), error: null };
};

export const getPersonalities = cache(async () => {
	const supabase = await createDBClient();
	const { data, error } = await supabase.from("personalities").select("*");
	return { data: data as Personality[], error };
});

export const getPersonality = cache(async (id: string) => {
	const supabase = await createDBClient();
	const { data, error } = await supabase.from("personalities").select("*").eq("id", id);
	return { data: data as Personality[], error };
});

export const getSubscriptions = cache(async () => {
	const supabase = await createDBClient();
	const { data, error } = await supabase.from("subscriptions").select("*");
	return { data: data as Subscription[], error };
});
