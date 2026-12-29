-- The order number people see: T, the day it was bought in Bangladesh (YYMMDD), and that day's serial number: T2612290001.
-- "number" stays, because installed apps from before read it.

-- How many orders each day has so far.
CREATE TABLE "order_days" (
    "day" DATE NOT NULL,
    "last" INTEGER NOT NULL,

    CONSTRAINT "order_days_pkey" PRIMARY KEY ("day")
);
ALTER TABLE "order_days" ENABLE ROW LEVEL SECURITY;

-- Orders from before get theirs in the order they were bought.
ALTER TABLE "orders" ADD COLUMN "code" VARCHAR(16);
UPDATE "orders" o SET "code" = 'T' || to_char(d."day", 'YYMMDD') || lpad(d."n"::text, greatest(4, length(d."n"::text)), '0')
FROM (
    SELECT "id", ("created_at" AT TIME ZONE 'Asia/Dhaka')::date AS "day",
        row_number() OVER (PARTITION BY ("created_at" AT TIME ZONE 'Asia/Dhaka')::date ORDER BY "created_at", "number") AS "n"
    FROM "orders"
) d WHERE d."id" = o."id";
INSERT INTO "order_days" ("day", "last")
SELECT ("created_at" AT TIME ZONE 'Asia/Dhaka')::date, count(*) FROM "orders" GROUP BY 1;

-- Counting up holds the day's row until the order is saved, so two orders never get the same number
-- and a checkout that fails leaves no gap.
CREATE FUNCTION "next_order_code"() RETURNS VARCHAR LANGUAGE plpgsql AS $$
DECLARE
    today DATE := (now() AT TIME ZONE 'Asia/Dhaka')::date;
    n INTEGER;
BEGIN
    INSERT INTO "order_days" AS d ("day", "last") VALUES (today, 1)
    ON CONFLICT ("day") DO UPDATE SET "last" = d."last" + 1
    RETURNING d."last" INTO n;
    RETURN 'T' || to_char(today, 'YYMMDD') || lpad(n::text, greatest(4, length(n::text)), '0');
END $$;
REVOKE EXECUTE ON FUNCTION "next_order_code"() FROM PUBLIC;

ALTER TABLE "orders" ALTER COLUMN "code" SET DEFAULT "next_order_code"(), ALTER COLUMN "code" SET NOT NULL;
CREATE UNIQUE INDEX "orders_code_key" ON "orders"("code");
