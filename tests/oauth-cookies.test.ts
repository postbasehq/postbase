import { afterEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { hostConfig } from "@/lib/hosts";
import { oauthCookieOptions, requestHost } from "@/lib/oauth-cookies";

const on = hostConfig({
  NEXT_PUBLIC_APP_HOST: "app.postbase.so",
  NEXT_PUBLIC_BOTS_HOST: "bots.postbase.so",
  NEXT_PUBLIC_COOKIE_DOMAIN: ".postbase.so",
});
const off = hostConfig({});

// Connect starts on app.postbase.so; X, LinkedIn & co. return to the callback
// registered on www.postbase.so. The state cookie has to be readable on both.
describe("network connect cookies", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("go on the shared domain once the host split is on", () => {
    expect(oauthCookieOptions("app.postbase.so", 600, on).domain).toBe(".postbase.so");
    expect(oauthCookieOptions("www.postbase.so", 600, on).domain).toBe(".postbase.so");
  });

  it("stay host-only with the split off, or on a host outside the domain", () => {
    expect(oauthCookieOptions("localhost:3000", 600, off)).not.toHaveProperty("domain");
    expect(oauthCookieOptions("postbase-abc.vercel.app", 600, on)).not.toHaveProperty("domain");
  });

  it("keep the 10-minute lifetime and lax, secure, http-only flags", () => {
    expect(oauthCookieOptions("app.postbase.so", 600, on)).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
  });

  it("reads the host the request was sent to", () => {
    const req = new Request("https://internal/api/connect/x", { headers: { host: "app.postbase.so" } });
    expect(requestHost(req)).toBe("app.postbase.so");
  });

  it("set and clear with the shared domain on a real response", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_HOST", "app.postbase.so");
    vi.stubEnv("NEXT_PUBLIC_BOTS_HOST", "bots.postbase.so");
    vi.stubEnv("NEXT_PUBLIC_COOKIE_DOMAIN", ".postbase.so");
    vi.resetModules();
    const m = await import("@/lib/oauth-cookies");

    const start = NextResponse.redirect("https://x.com/i/oauth2/authorize");
    start.cookies.set("x_oauth_state", "abc", m.oauthCookieOptions("app.postbase.so"));
    expect(start.headers.get("set-cookie")).toMatch(/x_oauth_state=abc;.*Domain=\.postbase\.so/i);

    const back = NextResponse.redirect("https://app.postbase.so/channels?connected=x");
    m.clearOAuthCookies(back.cookies, "www.postbase.so", "x_oauth_state");
    const cleared = back.headers.get("set-cookie") ?? "";
    expect(cleared).toMatch(/x_oauth_state=;/);
    expect(cleared).toMatch(/Domain=\.postbase\.so/i);
    expect(cleared).toMatch(/Max-Age=0/i);
  });
});
