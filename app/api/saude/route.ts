import { um } from "@/lib/db";

export const dynamic = "force-dynamic";
export function GET() {
  um("SELECT 1");
  return Response.json({ ok: true });
}
