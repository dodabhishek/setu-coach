import { Prisma, Role } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { prisma } from "../src/lib/prisma";

const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
const name = process.env.SUPER_ADMIN_NAME?.trim();
const password = process.env.SUPER_ADMIN_PASSWORD;

async function main() {
  const admins = await prisma.user.findMany({
    where: { role: Role.SUPER_ADMIN },
    select: { id: true, email: true },
  });
  if (admins.length > 1)
    throw new Error(
      "More than one SUPER_ADMIN exists; resolve ownership explicitly before bootstrapping.",
    );

  if (admins.length === 1) {
    if (email && admins[0].email !== email)
      throw new Error(`SUPER_ADMIN_EMAIL does not match the existing owner (${admins[0].email}).`);
    console.log(`Existing Super Admin preserved: ${admins[0].email}`);
    return;
  }

  if (!email || !name || !password)
    throw new Error(
      "No Super Admin exists. Set SUPER_ADMIN_EMAIL, SUPER_ADMIN_NAME, and SUPER_ADMIN_PASSWORD to provision one.",
    );

  await prisma.$transaction(
    async (tx) => {
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing) {
        if (existing.role !== Role.STUDENT)
          throw new Error("Configured Super Admin email belongs to an unsupported account.");
        await tx.user.update({
          where: { id: existing.id },
          data: { role: Role.SUPER_ADMIN, isActive: true },
        });
        return;
      }
      await tx.user.create({
        data: {
          email,
          name,
          passwordHash: hashPassword(password),
          role: Role.SUPER_ADMIN,
          isActive: true,
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  console.log(`Super Admin provisioned: ${email}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
