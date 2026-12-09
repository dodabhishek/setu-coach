import { queueCoding } from "@/lib/execution/queue";
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return queueCoding(request, (await context.params).id, "RUN_CODE");
}
