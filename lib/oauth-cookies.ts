import { cookieDomainFor, hostConfig, type HostConfig } from "@/lib/hosts";

/**
 * Cookies that carry a network connect across the round trip to X, LinkedIn,
 * Meta and the rest (state, PKCE verifier, the Meta account picker).
 *
 * Connect starts on app.postbase.so, but the networks send people back to the
 * callback registered on www.postbase.so, and the Meta picker is read on app.
 * again. A host-only cookie set on one is invisible on the other, so once the
 * host split is on these go on the shared cookie domain (".postbase.so").
 * With the split off (local dev, previews) they stay host-only, as before.
 */

const BASE = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/" };

export type OAuthCookieOptions = typeof BASE & { maxAge: number; domain?: string };

/** Anything cookies can be set on: a NextResponse's cookies or the cookies() jar. */
type CookieWriter = { set(name: string, value: string, options: OAuthCookieOptions): unknown };

/** The host a request was sent to, without trusting anything but the Host header. */
export function requestHost(request: Request): string {
  return request.headers.get("host") ?? new URL(request.url).host;
}

/** Options for a connect cookie set while handling a request to `host`. */
export function oauthCookieOptions(host: string, maxAge = 600, c: HostConfig = hostConfig()): OAuthCookieOptions {
  const domain = cookieDomainFor(c, host);
  return domain ? { ...BASE, maxAge, domain } : { ...BASE, maxAge };
}

/**
 * Remove connect cookies. A cookie set with a domain only goes away when
 * cleared with that same domain, which a plain `cookies.delete(name)` doesn't do.
 */
export function clearOAuthCookies(jar: CookieWriter, host: string, ...names: string[]) {
  const options = oauthCookieOptions(host, 0);
  for (const name of names) jar.set(name, "", options);
}
