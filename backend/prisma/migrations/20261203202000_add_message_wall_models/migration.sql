-- Add Message Wall read models while preserving existing voting tables and data.
CREATE TABLE "Message" (
    "id" BIGINT NOT NULL,
    "author" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tip" BIGINT NOT NULL,
    "txHash" TEXT NOT NULL,
    "blockNumber" INTEGER NOT NULL,
    "blockHash" TEXT NOT NULL,
    "logIndex" INTEGER NOT NULL,
    "postedAt" TIMESTAMP(3) NOT NULL,
    "createdEventId" TEXT NOT NULL,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Like" (
    "id" TEXT NOT NULL,
    "messageId" BIGINT NOT NULL,
    "liker" TEXT NOT NULL,
    "txHash" TEXT NOT NULL,
    "blockNumber" INTEGER NOT NULL,
    "blockHash" TEXT NOT NULL,
    "logIndex" INTEGER NOT NULL,
    "likedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Like_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Withdrawal" (
    "id" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "txHash" TEXT NOT NULL,
    "blockNumber" INTEGER NOT NULL,
    "blockHash" TEXT NOT NULL,
    "logIndex" INTEGER NOT NULL,
    "withdrawnAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Withdrawal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Message_createdEventId_key" ON "Message"("createdEventId");
CREATE INDEX "Message_blockNumber_logIndex_idx" ON "Message"("blockNumber", "logIndex");
CREATE INDEX "Message_author_idx" ON "Message"("author");

CREATE UNIQUE INDEX "Like_messageId_liker_key" ON "Like"("messageId", "liker");
CREATE INDEX "Like_messageId_blockNumber_idx" ON "Like"("messageId", "blockNumber");
CREATE INDEX "Like_liker_idx" ON "Like"("liker");

CREATE INDEX "Withdrawal_owner_idx" ON "Withdrawal"("owner");
CREATE INDEX "Withdrawal_blockNumber_logIndex_idx" ON "Withdrawal"("blockNumber", "logIndex");

ALTER TABLE "Message" ADD CONSTRAINT "Message_createdEventId_fkey"
    FOREIGN KEY ("createdEventId") REFERENCES "ChainEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Like" ADD CONSTRAINT "Like_id_fkey"
    FOREIGN KEY ("id") REFERENCES "ChainEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Like" ADD CONSTRAINT "Like_messageId_fkey"
    FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Withdrawal" ADD CONSTRAINT "Withdrawal_id_fkey"
    FOREIGN KEY ("id") REFERENCES "ChainEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
