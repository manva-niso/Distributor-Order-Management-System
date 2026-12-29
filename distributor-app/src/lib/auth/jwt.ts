import { SignJWT, jwtVerify } from "jose";

export interface SessionPayload {
  userId: string;
  phone: string;
  name: string;
  role: "retailer" | "salesman" | "desk";
  retailerId?: string;
  sessionId?: string;
}

export const SESSION_COOKIE_NAME = "auth_token";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days

let devEphemeralSecret: Uint8Array | null = null;

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return new TextEncoder().encode(secret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET environment variable must be set (minimum 16 characters) in production."
    );
  }
  // Local dev / test only: random per-process key (never a hardcoded public string).
  if (!devEphemeralSecret) {
    devEphemeralSecret = new Uint8Array(32);
    globalThis.crypto.getRandomValues(devEphemeralSecret);
  }
  return devEphemeralSecret;
}

/**
 * Signs a cryptographic session JWT valid for 7 days
 */
export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const secretKey = getSecretKey();
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey);
}

/**
 * Verifies and decodes a session JWT, returning null if invalid or expired
 */
export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const secretKey = getSecretKey();
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });

    if (!payload.userId || !payload.role || !payload.phone) {
      return null;
    }

    return {
      userId: payload.userId as string,
      phone: payload.phone as string,
      name: (payload.name as string) || "User",
      role: payload.role as "retailer" | "salesman" | "desk",
      retailerId: payload.retailerId as string | undefined,
      sessionId: payload.sessionId as string | undefined,
    };
  } catch {
    return null;
  }
}
