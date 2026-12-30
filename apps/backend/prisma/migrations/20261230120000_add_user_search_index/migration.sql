-- Lets an index find text anywhere in a value, not only at its start.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateIndex
CREATE INDEX "users_search_idx" ON "users" USING GIN ("employee_code" gin_trgm_ops, "first_name" gin_trgm_ops, "last_name" gin_trgm_ops, "username" gin_trgm_ops, "email" gin_trgm_ops);
