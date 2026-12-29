import { describe, it, expect, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { signSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth/jwt";
import { createAndSendOtp, verifyOtp } from "@/lib/auth/otp";
import { GET as getDeskStats } from "@/app/api/desk/stats/route";
import { POST as postResetDb } from "@/app/api/setup/reset-db/route";
import { POST as postForceLogout } from "@/app/api/auth/force-logout/route";
import { GET as getTallyPreview } from "@/app/api/tally/preview/route";

function makeReq(url: string, init?: { method?: string; token?: string; body?: string }) {
  const headers = new Headers();
  if (init?.token) {
    headers.set("cookie", `${SESSION_COOKIE_NAME}=${init.token}`);
  }
  if (init?.body) {
    headers.set("content-type", "application/json");
  }
  return new NextRequest(url, {
    method: init?.method ?? "GET",
    headers,
    body: init?.body,
  });
}

describe("API security & fail-closed auth", () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalJwtSecret = process.env.JWT_SECRET;

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = originalNodeEnv;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  });

  it("middleware blocks unauthenticated /api calls by default (401)", async () => {
    for (const path of [
      "/api/desk/stats",
      "/api/setup/reset-db",
      "/api/setup/status",
      "/api/tally/export",
      "/api/auth/force-logout",
      "/api/orders",
    ]) {
      const res = await middleware(makeReq(`http://localhost:3000${path}`));
      expect(res.status, path).toBe(401);
    }
  });

  it("middleware rejects retailer role on desk/setup/tally/force-logout APIs (403)", async () => {
    const retailerToken = await signSessionToken({
      userId: "u1",
      phone: "9999999999",
      name: "Test Retailer",
      role: "retailer",
      retailerId: "r1",
    });
    for (const path of [
      "/api/desk/stats",
      "/api/setup/reset-db",
      "/api/tally/export",
      "/api/auth/force-logout",
    ]) {
      const res = await middleware(makeReq(`http://localhost:3000${path}`, { token: retailerToken }));
      expect(res.status, path).toBe(403);
    }
  });

  it("handlers enforce desk auth directly even without middleware", async () => {
    expect((await getDeskStats(makeReq("http://localhost:3000/api/desk/stats"))).status).toBe(401);
    expect(
      (await postResetDb(makeReq("http://localhost:3000/api/setup/reset-db", { method: "POST" }))).status
    ).toBe(401);
    expect(
      (await postForceLogout(makeReq("http://localhost:3000/api/auth/force-logout", { method: "POST" }))).status
    ).toBe(401);
    expect((await getTallyPreview(makeReq("http://localhost:3000/api/tally/preview"))).status).toBe(401);

    const deskToken = await signSessionToken({
      userId: "d1",
      phone: "9898989898",
      name: "Desk Clerk",
      role: "desk",
    });
    expect(
      (await getDeskStats(makeReq("http://localhost:3000/api/desk/stats", { token: deskToken }))).status
    ).toBe(200);
  });

  it("allows public auth endpoints through middleware", async () => {
    const res = await middleware(makeReq("http://localhost:3000/api/auth/me"));
    expect(res.status).toBe(200);
  });

  it("fails closed in production when JWT_SECRET is unset", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.JWT_SECRET;
    await expect(
      signSessionToken({ userId: "u1", phone: "9999999999", name: "X", role: "desk" })
    ).rejects.toThrow(/JWT_SECRET/);
  });

  it("never returns devOtp in production when SMS_API_KEY and DEMO_MODE are unset", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.DEMO_MODE;
    delete process.env.SMS_API_KEY;
    const res = await createAndSendOtp("9826999111");
    expect(res.devOtp).toBeUndefined();
    expect(res.success).toBe(false);
  });

  it("does not auto-link unknown phone numbers to RET-0001", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "test";
    process.env.DEMO_MODE = "true";
    try {
      const sent = await createAndSendOtp("9990001234");
      expect(sent.devOtp).toBeDefined();
      const verified = await verifyOtp("9990001234", sent.devOtp!);
      expect(verified.success).toBe(false);
      expect(verified.user).toBeUndefined();
    } finally {
      delete process.env.DEMO_MODE;
    }
  });
});
