import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const changes = [
  "0050_marketplace.sql",
  "0052_course_lesson_resources.sql",
  "0053_question_bank.sql",
  "0054_lesson_progress.sql",
];
for (const change of changes) {
  const file = resolve(process.cwd(), "prisma", "changes", change);
  if (!existsSync(file)) throw new Error(`Missing database change: ${file}`);
  console.log(`Applying ${change}…`);
  execFileSync("npx", ["prisma", "db", "execute", "--schema", "prisma/schema.prisma", "--file", file], { stdio: "inherit" });
}
console.log("Feature database changes applied.");
