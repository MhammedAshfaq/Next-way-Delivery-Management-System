-- Splits each mobile number into a country code and the number inside that country.
-- "+971501234567" becomes "+971" and "501234567". A number without a plus sign is taken as a UAE
-- number. Any other country stops the migration, and nothing is changed.
DO $$
DECLARE
  foreign_numbers INTEGER;
BEGIN
  SELECT count(*) INTO foreign_numbers
  FROM "users"
  WHERE "mobile_number" LIKE '+%' AND "mobile_number" NOT LIKE '+971%';
  IF foreign_numbers > 0 THEN
    RAISE EXCEPTION '% mobile number(s) are not from the UAE. Decide their country code before running this migration.', foreign_numbers;
  END IF;
END $$;

-- AlterTable
ALTER TABLE "users" ADD COLUMN "mobile_country_code" VARCHAR(5);

-- The first 0 is only dialled inside the country.
UPDATE "users"
SET
  "mobile_country_code" = '+971',
  "mobile_number" = regexp_replace(regexp_replace("mobile_number", '^\+971', ''), '^0', '');

-- AlterTable
ALTER TABLE "users"
  ALTER COLUMN "mobile_country_code" SET NOT NULL,
  ALTER COLUMN "mobile_number" SET DATA TYPE VARCHAR(14);

-- The same number can exist in two countries.
-- DropIndex
DROP INDEX "users_mobile_number_key";

-- CreateIndex
CREATE UNIQUE INDEX "users_mobile_number_key" ON "users"("mobile_country_code", "mobile_number");

ALTER TABLE "users"
  ADD CONSTRAINT "users_mobile_country_code_format" CHECK ("mobile_country_code" ~ '^\+[1-9][0-9]{0,3}$'),
  ADD CONSTRAINT "users_mobile_number_format" CHECK ("mobile_number" ~ '^[0-9]{4,14}$');
