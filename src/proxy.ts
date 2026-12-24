import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
	const pathname = request.nextUrl.pathname;
	const headers = new Headers(request.headers);
	headers.set("x-pathname", pathname);

	const isUnprotectedPathname = pathname === "/signin" || pathname === "/signup" || pathname === "/";
	const hasAuthCookie = request.cookies
		.getAll()
		.some((cookie) => /^sb-[a-z0-9-]+-auth-token(?:\.\d+)?$/.test(cookie.name));

	if (!hasAuthCookie && !isUnprotectedPathname) {
		return NextResponse.redirect(new URL("/signin", request.url), { headers });
	}

	return NextResponse.next({ request: { headers } });
}

export const config = {
	matcher: ["/((?!api|_next/static|_next/image|favicon.ico|images).*)"]
};
