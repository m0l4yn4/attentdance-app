-- Keep Demo Mode data distinguishable from normal rooms.
ALTER TABLE "Room" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;

-- Preserve a previously created Demo room only when its dedicated demo admin
-- proves that it was created by the old Demo Mode implementation.
UPDATE "Room"
SET "isDemo" = true
WHERE "code" = 'DEMO01'
  AND EXISTS (
    SELECT 1
    FROM "Member"
    WHERE "Member"."roomId" = "Room"."id"
      AND "Member"."studentId" = 'DEMO-ADMIN'
      AND "Member"."authProvider" = 'demo'
  );
