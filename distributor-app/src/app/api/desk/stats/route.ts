import { NextRequest, NextResponse } from "next/server";
import { dbStore } from "@/db/store";
import { requireDesk } from "@/lib/auth/guards";

export async function GET(request: NextRequest) {
  const auth = await requireDesk(request);
  if (auth.response) return auth.response;
  try {
    const stats = dbStore.getDeskStats();
    return NextResponse.json({
      success: true,
      stats,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to load desk stats" },
      { status: 500 }
    );
  }
}
