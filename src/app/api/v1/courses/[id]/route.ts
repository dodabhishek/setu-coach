import { updateCatalog } from "@/lib/cohorts/catalog-update";
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return updateCatalog(request, (await context.params).id, "course");
}
