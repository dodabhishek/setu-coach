// @ts-nocheck
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/request";
import { formatPrice } from "@/lib/marketplace";
import { prisma } from "@/lib/prisma";
import CartActions from "./cart-actions";
import styles from "../marketplace.module.css";

export const dynamic = "force-dynamic";

export default async function CartPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/marketplace/cart");
  const cart = await prisma.cart.findUnique({ where: { userId: user.id }, include: { items: { include: { course: true }, orderBy: { addedAt: "desc" } } } });
  const items = cart?.items ?? [];
  const total = items.reduce((sum, item) => sum + item.course.priceCents, 0);
  return <div className={styles.page}><Link href="/marketplace" className={styles.back}>← Continue browsing</Link><div className={styles.toolbar}><div><span className="eyebrow">Your cart</span><h1>Ready when you are.</h1></div><span>{items.length} course{items.length === 1 ? "" : "s"}</span></div>{items.length ? <><div className={styles.cartList}>{items.map((item) => <article className={styles.cartItem} key={item.id}><div><h3>{item.course.title}</h3><p>{item.course.instructor?.name ?? "SetuCoach faculty"}</p></div><strong>{formatPrice(item.course.priceCents)}</strong><CartActions courseId={item.courseId} /></article>)}</div><aside className={styles.summary}><span>Total</span><strong>{formatPrice(total)}</strong><CartActions checkout /></aside></> : <div className={styles.empty}><h3>Your cart is waiting.</h3><p>Add a course to start your next learning chapter.</p><Link className="button" href="/marketplace">Explore courses</Link></div>}</div>;
}
