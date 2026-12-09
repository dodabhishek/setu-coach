import { randomBytes } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/auth/password";
import { loadLearnerProgress } from "../src/lib/progress/load";

async function main() {
  const base = new URL(process.env.SESSION_TEST_URL ?? "http://127.0.0.1:3000");
  const database = new URL(process.env.DATABASE_URL ?? "");
  const local = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
  if (process.env.NODE_ENV === "production" || !local(base.hostname) || !local(database.hostname))
    throw new Error("Session verification requires a local app and database.");
  const suffix = randomBytes(6).toString("hex");
  const password = randomBytes(24).toString("base64url");
  const users: { id: string; email: string; cookie: string }[] = [];
  let courseId: string | undefined;
  let cohortId: string | undefined;
  const check = (condition: unknown, message: string) => {
    if (!condition) throw new Error(message);
  };
  async function get(cookie: string, path: string, expected: number) {
    const response = await fetch(new URL(path, base), { headers: { cookie } });
    check(response.status === expected, `${path}: expected ${expected}, got ${response.status}`);
    return response;
  }
  async function post(cookie: string, path: string, delta: number, expected: number) {
    const response = await fetch(new URL(path, base), {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ watchedDeltaSec: delta }),
    });
    check(response.status === expected, `${path}: expected ${expected}, got ${response.status}`);
    return response.json();
  }
  try {
    for (let index = 0; index < 2; index++) {
      const user = await prisma.user.create({
        data: {
          name: `QA Session ${index}`,
          email: `session-${suffix}-${index}@example.invalid`,
          role: "STUDENT",
          passwordHash: hashPassword(password),
          emailVerifiedAt: new Date(),
          timezone: index ? "UTC" : "Asia/Kolkata",
        },
      });
      const response = await fetch(new URL("/api/v1/auth/login", base), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: user.email, password }),
      });
      const cookie = response.headers.get("set-cookie")?.split(";")[0] ?? "";
      check(response.ok && cookie, "Local test login requires development MFA bypass.");
      users.push({ id: user.id, email: user.email, cookie });
    }
    const [student, stranger] = users;
    const course = await prisma.course.create({
      data: { title: `QA sessions ${suffix}`, slug: `qa-sessions-${suffix}`, status: "PUBLISHED" },
    });
    courseId = course.id;
    const cohort = await prisma.cohort.create({
      data: {
        courseId,
        name: `QA cohort ${suffix}`,
        status: "PUBLISHED",
        startDate: new Date(0),
        endDate: new Date(Date.now() + 86400000),
      },
    });
    cohortId = cohort.id;
    await prisma.cohortEnrollment.create({
      data: { cohortId, userId: student.id, status: "ACTIVE" },
    });
    const startsAt = new Date("2026-12-09T23:30:00Z");
    const session = await prisma.learningSession.create({
      data: {
        cohortId,
        title: `QA recording ${suffix}`,
        status: "COMPLETED",
        startsAt,
        endsAt: new Date("2026-12-10T00:30:00Z"),
        videoAssetId: `ready/qa-${suffix}`,
        videoDurationSec: 20,
      },
    });
    const asset = await prisma.resource.create({
      data: {
        sessionId: session.id,
        name: "QA recording",
        mimeType: "video/mp4",
        storageKey: session.videoAssetId!,
        byteSize: 1024,
        durationSec: 20,
        status: "READY",
      },
    });
    const path = `/api/v1/sessions/${session.id}/progress`;
    const schedule = await (await get(student.cookie, "/sessions", 200)).text();
    check(
      schedule.includes(session.title) &&
        schedule.includes("Asia/Kolkata") &&
        schedule.includes("10 Dec 2026"),
      "Schedule timezone or content incorrect",
    );
    const detail = await (await get(student.cookie, `/sessions/${session.id}`, 200)).text();
    check(detail.includes(session.title) && detail.includes(asset.id), "Recording detail missing");
    check(
      !(await (await get(stranger.cookie, "/sessions", 200)).text()).includes(session.title),
      "Foreign session listed",
    );
    await get(stranger.cookie, path, 404);
    await get(stranger.cookie, `/api/v1/assets/${asset.id}/download`, 404);
    check(
      (await (await get(student.cookie, path, 200)).json()).watchedSecs === 0,
      "Initial progress not zero",
    );
    check(
      (await post(student.cookie, path, 15, 200)).watchedSecs === 10,
      "First watch increment incorrect",
    );
    await post(student.cookie, path, 8, 429);
    await prisma.sessionProgress.update({
      where: { sessionId_userId: { sessionId: session.id, userId: student.id } },
      data: { updatedAt: new Date(Date.now() - 9000) },
    });
    const progress = await post(student.cookie, path, 8, 200);
    check(progress.watchedSecs === 18 && progress.completed, "Completion threshold incorrect");
    const report = await loadLearnerProgress(cohortId, student.id);
    check(
      report?.metrics.watchPct === 100 && report.scorecard.overallPct === 25,
      "Scorecard did not reflect stored progress",
    );
    await prisma.cohortEnrollment.update({
      where: { cohortId_userId: { cohortId, userId: student.id } },
      data: { status: "SUSPENDED" },
    });
    await get(student.cookie, path, 404);
    await post(student.cookie, path, 8, 404);
    await get(student.cookie, `/api/v1/assets/${asset.id}/download`, 404);
    check(
      !(await (await get(student.cookie, "/sessions", 200)).text()).includes(session.title),
      "Suspended learner still sees session",
    );
    await prisma.cohortEnrollment.update({
      where: { cohortId_userId: { cohortId, userId: student.id } },
      data: { status: "ACTIVE" },
    });
    await prisma.course.update({ where: { id: courseId }, data: { status: "ARCHIVED" } });
    await get(student.cookie, path, 404);
    await get(student.cookie, `/api/v1/assets/${asset.id}/download`, 404);
    console.log(
      "PASS: local timezone schedule, owned class detail, resource access, bounded stored watch progress, scorecard update, suspension and archived parent denial.",
    );
  } finally {
    await prisma.$transaction(async (tx) => {
      if (cohortId)
        await tx.cohort.updateMany({ where: { id: cohortId }, data: { status: "ARCHIVED" } });
      if (courseId)
        await tx.course.updateMany({ where: { id: courseId }, data: { status: "ARCHIVED" } });
      const ids = users.map((item) => item.id);
      await tx.appSession.updateMany({
        where: { userId: { in: ids } },
        data: { revokedAt: new Date() },
      });
      await tx.user.updateMany({
        where: { id: { in: ids } },
        data: { isActive: false, passwordHash: null },
      });
    });
    console.log("Temporary identities disabled, sessions revoked and QA catalog archived.");
  }
}
main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Session verification failed");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
