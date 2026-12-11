import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "authentication_required" }, { status: 401 });
  if (process.env.PAYMENTS_MODE !== "test") return NextResponse.json({ error: "payments_not_configured" }, { status: 503 });
  try {
    const order = await prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({ where: { userId: user.id }, include: { items: { include: { course: true } } } });
      if (!cart?.items.length) throw new Error("cart_empty");
      const eligible = [];
      for (const item of cart.items) {
        const owned = await tx.marketplaceEnrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: item.courseId } } });
        if (!owned && item.course.status === "PUBLISHED") eligible.push(item.course);
      }
      if (!eligible.length) throw new Error("no_eligible_courses");
      const total = eligible.reduce((sum, course) => sum + course.priceCents, 0);
      const created = await tx.order.create({ data: { userId: user.id, status: "PAID", subtotalCents: total, totalCents: total, paidAt: new Date(), provider: "test", providerOrderId: `test_${crypto.randomUUID()}`, items: { create: eligible.map((course) => ({ courseId: course.id, title: course.title, priceCents: course.priceCents })) } }, include: { items: true } });
      for (const item of created.items) await tx.marketplaceEnrollment.create({ data: { userId: user.id, courseId: item.courseId, orderItemId: item.id } });
      await tx.cartItem.deleteMany({ where: { cartId: cart.id, courseId: { in: eligible.map((course) => course.id) } } });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "checkout_failed";
    return NextResponse.json({ error: message }, { status: message === "cart_empty" ? 400 : 409 });
  }
}
