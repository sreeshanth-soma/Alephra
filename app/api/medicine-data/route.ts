// Whether the user has a medicine at home. Kept per medicine name, beside the old cabinet's other saved fields.
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { fail, sessionUser, text } from "@/lib/api";

export const dynamic = "force-dynamic";

const STATUSES = ["In Stock", "Low Stock", "Out of Stock"];

function parseObject(json: string | undefined): Record<string, unknown> {
  try {
    const v = json ? JSON.parse(json) : {};
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/** Set one medicine's stock status. Other medicines, and the saved frequency and favourites, are left as they are. */
export async function PATCH(req: NextRequest) {
  const user = await sessionUser();
  if (!user) return fail(401, "unauthorized", "Sign in to change medicines.");
  const body = await req.json().catch(() => null);
  const name = text(body?.name, 200);
  if (!name || !STATUSES.includes(body?.status)) return fail(400, "invalid", "Missing the medicine or its status.");

  const row = await prisma.medicineData.findUnique({ where: { userEmail: user.email }, select: { stock: true } });
  const stock = parseObject(row?.stock);
  stock[name] = { status: body.status, quantity: body.status === "Out of Stock" ? 0 : body.status === "Low Stock" ? 5 : 30 };
  await prisma.medicineData.upsert({
    where: { userEmail: user.email },
    update: { stock: JSON.stringify(stock) },
    create: { userEmail: user.email, stock: JSON.stringify(stock), frequency: "{}", favorites: "[]" },
  });
  return Response.json({ ok: true });
}
