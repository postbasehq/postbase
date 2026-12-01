import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { oauthCookieOptions, requestHost } from "@/lib/oauth-cookies";
import { authorizeUrl, youtubeConfigured } from "@/lib/platforms/youtube";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Start the YouTube (Google) OAuth flow.
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${APP_URL}/login`);

  if (!youtubeConfigured()) {
    return NextResponse.redirect(`${APP_URL}/channels?error=yt_not_configured`);
  }

  const state = crypto.randomUUID();
  const res = NextResponse.redirect(authorizeUrl(state));
  res.cookies.set("yt_oauth_state", state, oauthCookieOptions(requestHost(request)));
  return res;
}
