CREATE SEQUENCE "merchant_code_seq" AS BIGINT START WITH 1000 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;

-- CreateTable
CREATE TABLE "merchants" (
    "id" UUID NOT NULL,
    "merchant_code" VARCHAR(10) NOT NULL DEFAULT ('MER-'::text || lpad((nextval('merchant_code_seq'::regclass))::text, 6, '0'::text)),
    "name" VARCHAR(200) NOT NULL,
    "phone_country_code" VARCHAR(5) NOT NULL,
    "phone_number" VARCHAR(14) NOT NULL,
    "address" TEXT NOT NULL,
    "country" CHAR(2) NOT NULL,
    "tax_number" VARCHAR(32),
    "auto_adjust" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "merchants_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "merchants_merchant_code_format" CHECK ("merchant_code" ~ '^MER-[0-9]{6,}$'),
    CONSTRAINT "merchants_phone_country_code_format" CHECK ("phone_country_code" ~ '^\+[1-9][0-9]{0,3}$'),
    CONSTRAINT "merchants_phone_number_format" CHECK ("phone_number" ~ '^[0-9]{4,14}$'),
    CONSTRAINT "merchants_country_format" CHECK ("country" ~ '^[A-Z]{2}$')
);

ALTER SEQUENCE "merchant_code_seq" OWNED BY "merchants"."merchant_code";

-- CreateIndex
CREATE UNIQUE INDEX "merchants_merchant_code_key" ON "merchants"("merchant_code");

-- CreateIndex
CREATE INDEX "merchants_search_idx" ON "merchants" USING GIN ("merchant_code" gin_trgm_ops, "name" gin_trgm_ops);

-- We say "merchant" everywhere. No role or user had these permissions.
UPDATE "permissions" SET "name" = 'merchants:create', "description" = 'Create merchants.' WHERE "name" = 'agencies:create';
UPDATE "permissions" SET "name" = 'merchants:read', "description" = 'Read merchants.' WHERE "name" = 'agencies:read';
