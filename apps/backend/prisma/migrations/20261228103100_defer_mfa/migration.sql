ALTER TABLE "roles" DROP CONSTRAINT "roles_super_admin_requires_mfa";

DROP TABLE "user_mfa";

ALTER TABLE "refresh_tokens" DROP COLUMN "mfa_authenticated";
ALTER TABLE "permissions" DROP COLUMN "requires_mfa";
ALTER TABLE "roles" DROP COLUMN "requires_mfa";
