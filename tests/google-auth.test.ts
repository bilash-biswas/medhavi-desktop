import { describe, it, expect } from "vitest";
import {
  DesktopGoogleAuthService,
  generateOAuthState,
  parseOAuthCallbackBody,
  renderAuthCompletionHtml,
  verifyOAuthState,
} from "../src/main/google-auth";

describe("Google OAuth loopback helpers", () => {
  it("generates 64-char hex state and validates with timing-safe equality", () => {
    const state = generateOAuthState();
    expect(state).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyOAuthState(state, state)).toBe(true);
    expect(verifyOAuthState(state, "0".repeat(64))).toBe(false);
    expect(verifyOAuthState(state, "short")).toBe(false);
  });

  it("parses form-urlencoded and JSON callback payloads", () => {
    const form = parseOAuthCallbackBody(
      "state=abc123&idToken=id_tok_1&accessToken=acc_tok_2",
      "application/x-www-form-urlencoded"
    );
    expect(form).toEqual({
      state: "abc123",
      idToken: "id_tok_1",
      accessToken: "acc_tok_2",
      error: undefined,
    });

    const json = parseOAuthCallbackBody(
      JSON.stringify({ state: "xyz", idToken: "id_tok_3" }),
      "application/json"
    );
    expect(json.state).toBe("xyz");
    expect(json.idToken).toBe("id_tok_3");
  });

  it("escapes HTML special characters in completion page", () => {
    const html = renderAuthCompletionHtml(false, '<script>alert("xss")</script>');
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("completes full loopback POST handshake and rejects mismatched CSRF state", async () => {
    const service = new DesktopGoogleAuthService();
    let focused = false;

    const authPromise = service.start({
      baseOrigin: "https://medhavi-nine.vercel.app",
      timeoutMs: 10_000,
      onFocusDesktopWindow: () => {
        focused = true;
      },
      openBrowser: async (authUrl) => {
        const parsed = new URL(authUrl);
        expect(parsed.origin).toBe("https://medhavi-nine.vercel.app");
        expect(parsed.pathname).toBe("/desktop-auth");

        const port = parsed.searchParams.get("port");
        const state = parsed.searchParams.get("state");
        expect(port).toBeTruthy();
        expect(state).toMatch(/^[a-f0-9]{64}$/);

        // 1. Attempt forged state -> must return 403 and keep listening
        const badRes = await fetch(`http://127.0.0.1:${port}/callback`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            state: "f".repeat(64),
            idToken: "forged",
          }),
        });
        expect(badRes.status).toBe(403);

        // 2. Submit legitimate state + tokens -> must return 200 and resolve promise
        const okRes = await fetch(`http://127.0.0.1:${port}/callback`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            state: state!,
            idToken: "real-google-id-token",
            accessToken: "real-google-access-token",
          }),
        });
        expect(okRes.status).toBe(200);
      },
    });

    const result = await authPromise;
    expect(result).toEqual({
      success: true,
      idToken: "real-google-id-token",
      accessToken: "real-google-access-token",
    });
    expect(focused).toBe(true);
  });
});
