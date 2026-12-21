import crypto from "crypto";

function getLinkTokenSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.NUXT_AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "Configuración de autenticación inválida: define NEXTAUTH_SECRET o NUXT_AUTH_SECRET.",
    );
  }
  return secret;
}

function buildDigest(email: string, googleSub: string): string {
  return crypto
    .createHmac("sha256", getLinkTokenSecret())
    .update(`${email.trim().toLowerCase()}|${googleSub.trim()}`)
    .digest("hex");
}

/**
 * Creates a server-signed token binding the Google subject to the email shown
 * on the account-linking screen. The browser cannot forge it to link an
 * arbitrary Google account to a native JobNet account.
 */
export function createLinkAccountToken(
  email: string,
  googleSub: string,
): string {
  return buildDigest(email, googleSub);
}

export function verifyLinkAccountToken(
  email: string,
  googleSub: string,
  token: string,
): boolean {
  if (!email || !googleSub || !token) return false;
  let expected = "";
  try {
    expected = buildDigest(email, googleSub);
  } catch {
    return false;
  }
  const expectedBuffer = Buffer.from(expected, "utf8");
  const providedBuffer = Buffer.from(token, "utf8");
  if (expectedBuffer.length !== providedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
}
