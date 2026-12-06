import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const code = request.nextUrl.searchParams.get("code");
  const nextPath = request.nextUrl.searchParams.get("next") ?? "/painel";

  if (!url || !key) {
    return NextResponse.json({ error: "Supabase não está configurado." }, { status: 500 });
  }

  const safePath = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/painel";
  const response = NextResponse.redirect(new URL(safePath, request.url));
  if (!code) {
    return NextResponse.redirect(new URL("/entrar?erro=confirmacao", request.url));
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        response.cookies.set({ name, value, ...options });
      },
      remove(name: string, options: CookieOptions) {
        response.cookies.set({ name, value: "", ...options });
      }
    }
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/entrar?erro=confirmacao", request.url));
  }

  return response;
}
