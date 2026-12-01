import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { oauthCookieOptions, requestHost } from "@/lib/oauth-cookies";
import { authorizeUrl, metaConfigured } from "@/lib/platforms/meta";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Start the Instagram (Facebook Login) OAuth flow.
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${APP_URL}/login`);

  if (!metaConfigured()) {
    return NextResponse.redirect(`${APP_URL}/channels?error=ig_not_configured`);
  }

  const state = crypto.randomUUID();
  const res = NextResponse.redirect(authorizeUrl(state));
  res.cookies.set("ig_oauth_state", state, oauthCookieOptions(requestHost(request)));
  return res;
}
