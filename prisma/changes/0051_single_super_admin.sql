-- Collapse operational roles into the two supported roles while preserving user IDs.
ALTER TYPE "Role" RENAME TO "Role_legacy";
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'STUDENT');

ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User"
  ALTER COLUMN "role" TYPE "Role"
  USING (CASE WHEN "role"::text = 'SUPER_ADMIN' THEN 'SUPER_ADMIN'::"Role" ELSE 'STUDENT'::"Role" END);
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'STUDENT';
DROP TYPE "Role_legacy";

-- The unique partial index closes the race between concurrent provisioning requests.
CREATE UNIQUE INDEX "User_single_super_admin_idx"
  ON "User" ("role")
  WHERE "role" = 'SUPER_ADMIN'::"Role";

-- Ordinary application mutations must never remove or downgrade the only owner.
CREATE OR REPLACE FUNCTION prevent_last_super_admin_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD."role" = 'SUPER_ADMIN'::"Role"
     AND (SELECT COUNT(*) FROM "User" WHERE "role" = 'SUPER_ADMIN'::"Role") <= 1 THEN
    IF TG_OP = 'DELETE'
       OR (TG_OP = 'UPDATE' AND (NEW."role" <> 'SUPER_ADMIN'::"Role" OR NEW."isActive" = false)) THEN
      RAISE EXCEPTION 'the only super admin cannot be deleted or downgraded';
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER "User_protect_last_super_admin"
  BEFORE UPDATE OF "role", "isActive" OR DELETE ON "User"
  FOR EACH ROW EXECUTE FUNCTION prevent_last_super_admin_change();
