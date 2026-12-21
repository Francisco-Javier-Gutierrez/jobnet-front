import { describe, it, expect } from "vitest";
import { parseMfaCode, resolveMfaSession } from "./mfa";

describe("MFA server session helpers", () => {
  it("uses the Cognito accessToken from the server-side session", () => {
    const ctx = resolveMfaSession({
      accessToken: "server-access-token",
      user: { id: "user-1", provider: "credentials", isFederated: false },
    });

    expect(ctx).toEqual({
      accessToken: "server-access-token",
      userId: "user-1",
    });
  });

  it("rejects requests without an authenticated access token", () => {
    expect(() => resolveMfaSession(null)).toThrow();
    expect(() =>
      resolveMfaSession({ idToken: "id-token-only", user: { id: "user-1" } }),
    ).toThrow();
  });

  it("rejects federated Google accounts", () => {
    expect(() =>
      resolveMfaSession({
        accessToken: "google-access-token",
        user: { id: "google_user_1", provider: "cognito", isFederated: true },
      }),
    ).toThrow();
  });

  it("accepts only six-digit TOTP codes", () => {
    expect(parseMfaCode(" 123456 ")).toBe("123456");
    for (const invalid of ["", "12345", "1234567", "abcdef", 123456, null]) {
      expect(() => parseMfaCode(invalid)).toThrow();
    }
  });
});
