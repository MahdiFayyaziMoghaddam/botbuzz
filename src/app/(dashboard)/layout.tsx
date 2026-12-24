import { ReactNode } from "react";
import Provider from "./_provider";
import { redirect } from "next/navigation";
import { getUser } from "@/auth/actions";
import { getServerSidePathname } from "@/utils/getServerSidePathname";
import { getConversations, getPersonalities, getSubscriptions } from "@/database/actions";
import { cookies } from "next/headers";
import { MediaQueryResult } from "@/types/breakpoint";
import { State } from "@/types/store";

export const generateMetadata = async () => {
	const title = (await getServerSidePathname())
		.split("")
		.slice(1)
		.map((char, i) => (i === 0 ? char.toUpperCase() : char))
		.join("");
	return { title };
};

export default async function DashboardLayout({ children }: { children: ReactNode }) {
	const pathname = await getServerSidePathname();
	const { user, error } = await getUser();
	if (!user?.id || error) {
		return redirect("/signin", "replace");
	}
	const [{ data: personalities }, { data: subscriptions }, { data: conversations }] = await Promise.all([
		getPersonalities(),
		getSubscriptions(),
		getConversations()
	]);
	const cookieStore = await cookies();
	let initialBreakpoint: Partial<MediaQueryResult> = {};
	try {
		const parsed: unknown = JSON.parse(cookieStore.get("breakpoint")?.value || "{}");
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
			initialBreakpoint = parsed as Partial<MediaQueryResult>;
		}
	} catch {
		initialBreakpoint = {};
	}
	const initialState: Partial<State> = {
		notification: user.user_metadata?.notification || false,
		userAvatar: user?.user_metadata?.image || "/images/user.png",
		userPlan: user.user_metadata?.subscription || subscriptions?.[0] || null,
		userAPIKey: user.user_metadata?.apiKey || "",
		userPersonalityID: personalities?.[0]?.id || "",
		personalities: personalities || [],
		subscriptions: subscriptions || [],
		conversations: conversations || []
	};
	// initial validation for /chat/[conversation_id]
	if (pathname.startsWith("/chat") && pathname !== "/chat") {
		const conversation_id = pathname.split("chat/")[1];
		if (!conversations?.some((conversation) => conversation.id === conversation_id)) redirect("/chat", "replace");
	}
	return (
		<Provider initialState={initialState} initialBreakpoint={initialBreakpoint}>
			{children}
		</Provider>
	);
}
