import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, SessionPayload, verifySessionToken } from "@/lib/auth/jwt";

export type UserRole = SessionPayload["role"];

type GuardResult =
  | { session: SessionPayload; response: null }
  | { session: null; response: NextResponse };

export async function requireSession(
  request: NextRequest,
  allowedRoles?: readonly UserRole[]
): Promise<GuardResult> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return {
      session: null,
      response: NextResponse.json(
        { success: false, error: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  const session = await verifySessionToken(token);
  if (!session) {
    return {
      session: null,
      response: NextResponse.json(
        { success: false, error: "Invalid or expired session" },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(session.role)) {
    return {
      session: null,
      response: NextResponse.json(
        { success: false, error: "Forbidden: insufficient role" },
        { status: 403 }
      ),
    };
  }

  return { session, response: null };
}

export async function requireDesk(request: NextRequest): Promise<GuardResult> {
  return requireSession(request, ["desk"]);
}
