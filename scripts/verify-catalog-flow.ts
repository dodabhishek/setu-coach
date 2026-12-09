import { randomBytes } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth/password";
import type { Role } from "@prisma/client";

// Explicit integration check against a running local development app/database.
// Temporary identities are disabled and created catalog records archived afterward.
async function main() {
  const base = new URL(process.env.CATALOG_TEST_URL ?? "http://127.0.0.1:3000");
  const database = new URL(process.env.DATABASE_URL ?? "");
  const local = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
  if (process.env.NODE_ENV === "production" || !local(base.hostname) || !local(database.hostname)) {
    throw new Error("Catalog verification is restricted to a local development app and database.");
  }
  const suffix = randomBytes(6).toString("hex");
  const password = randomBytes(24).toString("base64url");
  const identities: { id: string; email: string; name: string; role: Role; cookie: string }[] = [];
  let courseId: string | undefined;
  let cohortId: string | undefined;

  async function call(
    cookie: string,
    path: string,
    method: string,
    body: object,
    expected: number,
  ) {
    const response = await fetch(new URL(path, base), {
      method,
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (response.status !== expected)
      throw new Error(
        `${method} ${path}: expected ${expected}, received ${response.status} (${data.error ?? "unexpected response"})`,
      );
    return data;
  }

  try {
    for (const [index, role] of (
      ["COACH", "TA", "SUPER_ADMIN", "STUDENT", "STUDENT", "STUDENT"] as Role[]
    ).entries()) {
      const user = await prisma.user.create({
        data: {
          name: `QA ${role} ${index}`,
          email: `catalog-${suffix}-${index}@example.invalid`,
          role,
          passwordHash: hashPassword(password),
          emailVerifiedAt: new Date(),
        },
      });
      const identity = { id: user.id, email: user.email, name: user.name, role, cookie: "" };
      identities.push(identity);
      const response = await fetch(new URL("/api/v1/auth/login", base), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: user.email, password }),
      });
      identity.cookie = response.headers.get("set-cookie")?.split(";")[0] ?? "";
      if (!response.ok || !identity.cookie)
        throw new Error(
          "Test login unavailable. Enable the explicit local development MFA bypass before running this check.",
        );
    }
    const [coach, ta, admin, first, second, third] = identities;
    const details = {
      title: `QA catalog ${suffix}`,
      slug: `qa-catalog-${suffix}`,
      description: "Local integration verification",
    };
    const created = await call(coach.cookie, "/api/v1/courses", "POST", details, 201);
    courseId = created.course.id;
    await call(coach.cookie, "/api/v1/courses", "POST", details, 409);
    await call(first.cookie, "/api/v1/courses", "POST", details, 403);
    await call(ta.cookie, "/api/v1/courses", "POST", details, 403);
    await call(
      coach.cookie,
      `/api/v1/courses/${courseId}`,
      "PATCH",
      { ...details, title: `${details.title} edited` },
      200,
    );
    const persisted = await prisma.course.findUniqueOrThrow({ where: { id: courseId } });
    if (!persisted.title.endsWith(" edited") || persisted.status !== "DRAFT")
      throw new Error("Course edit was not persisted as a draft");
    await call(coach.cookie, `/api/v1/courses/${courseId}`, "PATCH", { status: "PUBLISHED" }, 403);
    const cohort = {
      courseId,
      name: `QA cohort ${suffix}`,
      startDate: "2027-01-10T10:00:00Z",
      endDate: "2027-03-10T10:00:00Z",
      capacity: 2,
    };
    await call(
      coach.cookie,
      "/api/v1/cohorts",
      "POST",
      { ...cohort, endDate: cohort.startDate },
      400,
    );
    await call(ta.cookie, "/api/v1/cohorts", "POST", cohort, 403);
    const batch = await call(coach.cookie, "/api/v1/cohorts", "POST", cohort, 201);
    cohortId = batch.cohort.id;
    await call(admin.cookie, `/api/v1/cohorts/${cohortId}`, "PATCH", { status: "PUBLISHED" }, 409);
    await call(admin.cookie, `/api/v1/courses/${courseId}`, "PATCH", { status: "PUBLISHED" }, 200);
    await call(admin.cookie, `/api/v1/cohorts/${cohortId}`, "PATCH", { status: "PUBLISHED" }, 200);
    await call(coach.cookie, `/api/v1/cohorts/${cohortId}`, "PATCH", cohort, 403);

    const enrollmentIds: string[] = [];
    for (const [index, learner] of [first, second, third].entries()) {
      const invited = await call(
        coach.cookie,
        `/api/v1/cohorts/${cohortId}/enrollments`,
        "POST",
        { name: learner.name, email: learner.email },
        201,
      );
      if (invited.enrollment.status !== (index < 2 ? "PENDING" : "WAITLISTED"))
        throw new Error("Incorrect capacity/waitlist assignment");
      enrollmentIds.push(invited.enrollment.id);
    }
    await call(
      coach.cookie,
      `/api/v1/cohorts/${cohortId}/enrollments`,
      "POST",
      { name: first.name, email: first.email },
      409,
    );
    await call(
      admin.cookie,
      `/api/v1/cohorts/${cohortId}`,
      "PATCH",
      { ...cohort, capacity: 1 },
      409,
    );
    const enrollmentPath = (index: number) =>
      `/api/v1/cohorts/${cohortId}/enrollments/${enrollmentIds[index]}`;
    await call(ta.cookie, enrollmentPath(0), "PATCH", { status: "ACTIVE" }, 403);
    await call(coach.cookie, enrollmentPath(0), "PATCH", { status: "ACTIVE" }, 200);
    await call(coach.cookie, enrollmentPath(2), "PATCH", { status: "ACTIVE" }, 409);
    await call(coach.cookie, enrollmentPath(0), "PATCH", { status: "SUSPENDED" }, 200);
    await call(coach.cookie, enrollmentPath(2), "PATCH", { status: "ACTIVE" }, 200);
    const roster = await prisma.cohortEnrollment.findMany({
      where: { cohortId },
      orderBy: { userId: "asc" },
    });
    if (
      roster.length !== 3 ||
      !roster.some((item) => item.status === "SUSPENDED") ||
      !roster.some((item) => item.status === "ACTIVE")
    )
      throw new Error("Roster changes did not persist");
    for (const path of [
      "/admin/courses",
      `/admin/cohorts?course=${courseId}`,
      `/admin/cohorts/${cohortId}`,
    ]) {
      const response = await fetch(new URL(path, base), { headers: { cookie: coach.cookie } });
      if (response.status !== 200 || !(await response.text()).includes(suffix))
        throw new Error(`Stored data missing in ${path}`);
    }
    await call(admin.cookie, `/api/v1/cohorts/${cohortId}`, "PATCH", { status: "ARCHIVED" }, 200);
    await call(coach.cookie, enrollmentPath(1), "PATCH", { status: "ACTIVE" }, 409);
    await call(admin.cookie, `/api/v1/cohorts/${cohortId}`, "PATCH", { status: "DRAFT" }, 200);
    await call(admin.cookie, `/api/v1/courses/${courseId}`, "PATCH", { status: "ARCHIVED" }, 200);
    await call(admin.cookie, `/api/v1/courses/${courseId}`, "PATCH", { status: "DRAFT" }, 200);
    const audits = await prisma.auditEvent.count({
      where: { actorId: { in: identities.map((item) => item.id) } },
    });
    if (audits < 10) throw new Error("Expected management audit events were not recorded");
    console.log(
      `PASS: catalog create/edit/publish/archive/restore, duplicate and validation handling, role checks, capacity/waitlist, approvals/suspension, persisted UI data and ${audits} audit events.`,
    );
  } finally {
    await prisma.$transaction(async (tx) => {
      if (cohortId)
        await tx.cohort.updateMany({ where: { id: cohortId }, data: { status: "ARCHIVED" } });
      if (courseId)
        await tx.course.updateMany({ where: { id: courseId }, data: { status: "ARCHIVED" } });
      const ids = identities.map((item) => item.id);
      await tx.appSession.updateMany({
        where: { userId: { in: ids } },
        data: { revokedAt: new Date() },
      });
      await tx.user.updateMany({
        where: { id: { in: ids } },
        data: { isActive: false, passwordHash: null },
      });
      // Invitations target reserved .invalid addresses; cancel only jobs created by this check.
      await tx.emailJob.updateMany({
        where: { recipient: { in: identities.map((item) => item.email) }, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
    });
    console.log(
      "Temporary test identities disabled, sessions revoked, test catalog archived, and undeliverable invitation jobs cancelled.",
    );
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Catalog verification failed");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
