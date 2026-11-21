-- Keep a single relationship/request record for each unordered pair of users.
ALTER TABLE "Friendship"
ADD COLUMN "pairLowId" INTEGER,
ADD COLUMN "pairHighId" INTEGER;

UPDATE "Friendship"
SET
  "pairLowId" = LEAST("requesterId", "addresseeId"),
  "pairHighId" = GREATEST("requesterId", "addresseeId");

-- Drop invalid self-relationships and collapse any pre-existing reverse-direction
-- duplicates. Preserve the strongest/active state, then the oldest row.
DELETE FROM "Friendship"
WHERE "requesterId" = "addresseeId";

WITH ranked_pairs AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "pairLowId", "pairHighId"
      ORDER BY
        CASE "status"
          WHEN 'BLOCKED' THEN 0
          WHEN 'ACCEPTED' THEN 1
          WHEN 'PENDING' THEN 2
          ELSE 3
        END,
        "createdAt" ASC,
        "id" ASC
    ) AS pair_rank
  FROM "Friendship"
)
DELETE FROM "Friendship" AS friendship
USING ranked_pairs
WHERE friendship."id" = ranked_pairs."id"
  AND ranked_pairs.pair_rank > 1;

ALTER TABLE "Friendship"
ALTER COLUMN "pairLowId" SET NOT NULL,
ALTER COLUMN "pairHighId" SET NOT NULL;

ALTER TABLE "Friendship"
ADD CONSTRAINT "Friendship_pair_canonical_check"
CHECK (
  "pairLowId" < "pairHighId"
  AND "pairLowId" = LEAST("requesterId", "addresseeId")
  AND "pairHighId" = GREATEST("requesterId", "addresseeId")
);

CREATE UNIQUE INDEX "Friendship_pairLowId_pairHighId_key"
ON "Friendship"("pairLowId", "pairHighId");

CREATE INDEX "Friendship_addresseeId_status_createdAt_idx"
ON "Friendship"("addresseeId", "status", "createdAt");

CREATE INDEX "Friendship_requesterId_status_createdAt_idx"
ON "Friendship"("requesterId", "status", "createdAt");
