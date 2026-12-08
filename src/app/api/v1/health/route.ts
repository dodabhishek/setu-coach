import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "setucoach",
    timestamp: new Date().toISOString(),
  });
}
