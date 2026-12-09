import { randomBytes } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth/password";
import type { Role } from "@prisma/client";

async function main() {
  const base = new URL(process.env.ASSESSMENT_TEST_URL ?? "http://127.0.0.1:3000");
  const database = new URL(process.env.DATABASE_URL ?? "");
  const local = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
  if (process.env.NODE_ENV === "production" || !local(base.hostname) || !local(database.hostname))
    throw new Error("Assessment verification requires a local development app and database.");
  const suffix = randomBytes(6).toString("hex");
  const password = randomBytes(24).toString("base64url");
  const users: { id: string; email: string; cookie: string }[] = [];
  let courseId: string | undefined;
  let cohortId: string | undefined;
  let assignmentId: string | undefined;
  const check = (condition: unknown, message: string) => {
    if (!condition) throw new Error(message);
  };
  async function call(cookie: string, path: string, expected: number, body?: object) {
    const response = await fetch(new URL(path, base), {
      method: body ? "POST" : "GET",
      headers: { cookie, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    check(response.status === expected, `${path}: expected ${expected}, got ${response.status}`);
    return response.json();
  }
  async function page(cookie: string, path: string) {
    const response = await fetch(new URL(path, base), { headers: { cookie } });
    check(response.status === 200, `${path}: expected page 200, got ${response.status}`);
    // Next development streams debug RSC data in scripts; assert rendered HTML.
    return (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  }
  try {
    for (const role of ["COACH", "SUPER_ADMIN", "STUDENT", "STUDENT"] as Role[]) {
      const user = await prisma.user.create({
        data: {
          name: `QA ${role} ${suffix}`,
          email: `assessment-${suffix}-${users.length}@example.invalid`,
          role,
          passwordHash: hashPassword(password),
          emailVerifiedAt: new Date(),
        },
      });
      const identity = { id: user.id, email: user.email, cookie: "" };
      users.push(identity);
      const response = await fetch(new URL("/api/v1/auth/login", base), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: user.email, password }),
      });
      identity.cookie = response.headers.get("set-cookie")?.split(";")[0] ?? "";
      check(response.ok && identity.cookie, "Local test login requires development MFA bypass.");
    }
    const [coach, admin, student, stranger] = users;
    const course = await prisma.course.create({
      data: {
        title: `QA assessments ${suffix}`,
        slug: `qa-assessments-${suffix}`,
        status: "PUBLISHED",
      },
    });
    courseId = course.id;
    const cohort = await prisma.cohort.create({
      data: {
        courseId,
        name: `QA cohort ${suffix}`,
        status: "PUBLISHED",
        startDate: new Date(),
        endDate: new Date(Date.now() + 86400000),
      },
    });
    cohortId = cohort.id;
    await prisma.cohortEnrollment.create({
      data: { cohortId, userId: student.id, status: "ACTIVE" },
    });
    const details = {
      cohortId,
      title: `QA quiz ${suffix}`,
      maxAttempts: 2,
      dueAt: new Date(Date.now() + 86400000).toISOString(),
      feedbackAt: new Date(Date.now() + 86400000).toISOString(),
      questions: [
        {
          prompt: "First question",
          options: ["Wrong", "Right"],
          correctIndex: 1,
          explanation: `Secret explanation ${suffix}`,
          sortOrder: 0,
        },
        { prompt: "Second question", options: ["Right", "Wrong"], correctIndex: 0, sortOrder: 1 },
      ],
    };
    await call(student.cookie, "/api/v1/assignments/quizzes", 403, details);
    const created = await call(coach.cookie, "/api/v1/assignments/quizzes", 201, details);
    assignmentId = created.assignment.id;
    const path = `/api/v1/assignments/${assignmentId}`;
    await call(student.cookie, path, 403);
    await call(coach.cookie, `${path}/publish`, 403, {});
    await call(admin.cookie, `${path}/publish`, 200, {});
    await call(stranger.cookie, path, 403);
    const data = (await call(student.cookie, path, 200)).assignment;
    check(
      !JSON.stringify(data).includes("correctIndex") &&
        !JSON.stringify(data).includes("Secret explanation"),
      "Answer key leaked before release",
    );
    const questions = data.quiz.questions;
    const answers = { [questions[0].id]: 1, [questions[1].id]: 1 };
    await call(student.cookie, `${path}/submit`, 400, { answers: { [questions[0].id]: 1 } });
    await call(stranger.cookie, `${path}/submit`, 403, { answers });
    const responses = await Promise.all(
      Array.from({ length: 3 }, () =>
        fetch(new URL(`${path}/submit`, base), {
          method: "POST",
          headers: { cookie: student.cookie, "content-type": "application/json" },
          body: JSON.stringify({ answers }),
        }),
      ),
    );
    for (const response of responses) {
      check(
        [201, 409].includes(response.status),
        `Concurrent submission returned ${response.status}`,
      );
      const result = await response.json();
      if (response.status === 201)
        check(result.score === 50 && !result.feedback, "Incorrect score or early feedback");
    }
    let attempts = await prisma.submission.count({
      where: { assignmentId, userId: student.id, mode: "FINAL" },
    });
    check(attempts > 0 && attempts <= 2, "Concurrent attempts exceeded limit");
    while (attempts < 2) {
      await call(student.cookie, `${path}/submit`, 201, { answers });
      attempts++;
    }
    await call(student.cookie, `${path}/submit`, 409, { answers });
    const stored = await prisma.submission.findMany({
      where: { assignmentId, userId: student.id },
      orderBy: { attemptNo: "asc" },
    });
    check(
      stored.length === 2 &&
        stored.every((item, index) => Number(item.score) === 50 && item.attemptNo === index + 1),
      "Persisted attempts or scores differ",
    );
    const list = await page(student.cookie, "/assignments");
    check(
      list.includes(details.title) && list.includes("Attempts used") && list.includes("50%"),
      "Assessment list differs from database",
    );
    check(
      !(await page(stranger.cookie, "/assignments")).includes(details.title),
      "Foreign assessment listed",
    );
    const filtered = await page(student.cookie, "/assignments?type=CODING");
    check(!filtered.includes(details.title), "Type filter failed");
    check(
      !(await page(student.cookie, `/assignments/${assignmentId}/history`)).includes(
        `Secret explanation ${suffix}`,
      ),
      "History leaked unreleased feedback",
    );
    await prisma.quiz.update({ where: { assignmentId }, data: { feedbackAt: new Date(0) } });
    await call(coach.cookie, `/api/v1/submissions/${stored[0].id}/feedback`, 201, {
      body: `Practice feedback ${suffix}`,
    });
    const history = await page(student.cookie, `/assignments/${assignmentId}/history`);
    check(
      history.includes(`Secret explanation ${suffix}`) &&
        history.includes(`Practice feedback ${suffix}`),
      "Released feedback missing in history",
    );
    check(
      (await page(coach.cookie, `/admin/assignments/${assignmentId}`)).includes("50"),
      "Coach review missing actual scores",
    );
    await prisma.cohortEnrollment.update({
      where: { cohortId_userId: { cohortId, userId: student.id } },
      data: { status: "SUSPENDED" },
    });
    await call(student.cookie, path, 403);
    await call(student.cookie, `${path}/submit`, 403, { answers });
    check(
      !(await page(student.cookie, "/assignments")).includes(details.title),
      "Suspended learner still sees assessment",
    );
    await prisma.cohortEnrollment.update({
      where: { cohortId_userId: { cohortId, userId: student.id } },
      data: { status: "ACTIVE" },
    });
    await prisma.course.update({ where: { id: courseId }, data: { status: "ARCHIVED" } });
    await call(student.cookie, path, 403);
    await call(student.cookie, `${path}/submit`, 404, { answers });
    check(
      !(await page(student.cookie, "/assignments")).includes(details.title),
      "Archived course assessment listed",
    );
    console.log(
      "PASS: coach authoring, admin publication, owned assessment discovery/filtering, hidden answers, concurrent attempt limits, exact stored scores, history, feedback release, coach review, suspension and archived parent access.",
    );
  } finally {
    await prisma.$transaction(async (tx) => {
      if (assignmentId)
        await tx.assignment.updateMany({
          where: { id: assignmentId },
          data: { status: "ARCHIVED" },
        });
      if (cohortId)
        await tx.cohort.updateMany({ where: { id: cohortId }, data: { status: "ARCHIVED" } });
      if (courseId)
        await tx.course.updateMany({ where: { id: courseId }, data: { status: "ARCHIVED" } });
      const ids = users.map((user) => user.id);
      await tx.appSession.updateMany({
        where: { userId: { in: ids } },
        data: { revokedAt: new Date() },
      });
      await tx.user.updateMany({
        where: { id: { in: ids } },
        data: { isActive: false, passwordHash: null },
      });
      await tx.emailJob.updateMany({
        where: { recipient: { in: users.map((user) => user.email) }, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
    });
    console.log(
      "Temporary identities disabled, sessions revoked, fixtures archived and reserved-address email jobs cancelled.",
    );
  }
}
main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Assessment verification failed");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
