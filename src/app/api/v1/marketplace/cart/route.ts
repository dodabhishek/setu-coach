import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/request";
import { prisma } from "@/lib/prisma";

async function cartFor(userId: string) {
  return prisma.cart.upsert({ where: { userId }, create: { userId }, update: {}, include: { items: { include: { course: true } } } });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "authentication_required" }, { status: 401 });
  return NextResponse.json({ cart: await cartFor(user.id) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "authentication_required" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body?.courseId) return NextResponse.json({ error: "course_required" }, { status: 400 });
  const course = await prisma.course.findFirst({ where: { id: body.courseId, status: "PUBLISHED" } });
  if (!course) return NextResponse.json({ error: "course_unavailable" }, { status: 404 });
  const owned = await prisma.marketplaceEnrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: course.id } } });
  if (owned) return NextResponse.json({ error: "already_enrolled" }, { status: 409 });
  const cart = await prisma.cart.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
  await prisma.cartItem.upsert({ where: { cartId_courseId: { cartId: cart.id, courseId: course.id } }, create: { cartId: cart.id, courseId: course.id }, update: {} });
  return NextResponse.json({ cart: await cartFor(user.id) }, { status: 201 });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "authentication_required" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body?.courseId) return NextResponse.json({ error: "course_required" }, { status: 400 });
  const cart = await prisma.cart.findUnique({ where: { userId: user.id } });
  if (cart) await prisma.cartItem.deleteMany({ where: { cartId: cart.id, courseId: body.courseId } });
  return NextResponse.json({ ok: true });
}
