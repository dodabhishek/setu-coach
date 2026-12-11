import { NextResponse } from "next/server";
import { getPublishedCourses } from "@/lib/marketplace";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const courses = await getPublishedCourses(url.searchParams.get("q") ?? undefined, url.searchParams.get("category") ?? undefined);
  return NextResponse.json({ courses });
}
