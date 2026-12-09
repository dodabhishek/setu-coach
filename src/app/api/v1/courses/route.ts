import { createCatalog } from "@/lib/cohorts/create-catalog";

export async function POST(request: Request) {
  return createCatalog(request, "course");
}
