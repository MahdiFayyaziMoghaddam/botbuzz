import { createAuthClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	const url = new URL(request.url);

	const code = url.searchParams.get("code");
	const nextParam = url.searchParams.get("next") ?? "/chat";
	const next =
		nextParam.startsWith("/") && !nextParam.startsWith("//") && !nextParam.includes("\\") ? nextParam : "/chat";

	if (!code) {
		return NextResponse.redirect(new URL("/signin", request.url));
	}

	try {
		const supabase = await createAuthClient();
		const { error } = await supabase.auth.exchangeCodeForSession(code);
		if (error) {
			return NextResponse.redirect(new URL("/signin", request.url));
		}
	} catch {
		return NextResponse.redirect(new URL("/signin", request.url));
	}

	return NextResponse.redirect(new URL(next, request.url));
}
