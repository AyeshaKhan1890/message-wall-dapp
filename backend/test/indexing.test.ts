// End-to-end tests: Alchemy webhook -> PostgreSQL, plus reconciler backfill, confirmation, and reorg handling.
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { Reconciler } from "../src/indexer/reconciler.ts";
import { blockHash, db, encodeLog, FakeChain, resetDb, txHash, webhookDelivery } from "./helpers.ts";

const ALI = "0x00000000000000000000000000000000000000a1";
const SARA = "0x00000000000000000000000000000000000000b2";

function setup() {
  const chain = new FakeChain();
  const reconciler = new Reconciler(db, chain, { deployBlock: 100, confirmations: 2, logChunkBlocks: 10, maxBlocksPerTick: 1000, intervalMs: 1000 });
  const app = createApp({ db, chain, getLastConfirmedBlock: () => reconciler.lastConfirmedBlock() });
  return { chain, reconciler, app };
}

const posted = (id: bigint, block: number, author = ALI, message = "A message for the wall", tip = 0n, logIndex = 0) =>
  encodeLog("MessagePosted", [id, author, message, tip], block, logIndex);
const liked = (id: bigint, block: number, liker = SARA, logIndex = 0, hash = blockHash(block)) =>
  encodeLog("MessageLiked", [id, liker], block, logIndex, hash);
const withdrawn = (owner = ALI, amount = 123n, block = 103, logIndex = 0) =>
  encodeLog("Withdrawn", [owner, amount], block, logIndex);

async function deliver(app: ReturnType<typeof setup>["app"], id: string, block: number, logs: ReturnType<typeof encodeLog>[], hash?: string) {
  const { body, signature } = webhookDelivery(id, block, logs, hash);
  return request(app).post("/webhooks/alchemy").set("content-type", "application/json").set("x-alchemy-signature", signature).send(body);
}

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe("Message Wall webhook ingestion", () => {
  it("indexes all contract events with event and chain metadata", async () => {
    const { app } = setup();
    const message = posted(1n, 101, ALI, "First post", 123456789012345678n);
    const like = liked(1n, 102, SARA);
    const withdrawal = withdrawn(ALI, 987654321098765432n, 103);

    expect((await deliver(app, "whevt_post", 101, [message])).status).toBe(200);
    expect((await deliver(app, "whevt_like", 102, [like])).status).toBe(200);
    expect((await deliver(app, "whevt_withdrawal", 103, [withdrawal])).status).toBe(200);

    const storedMessage = await db.message.findUnique({ where: { id: 1n } });
    expect(storedMessage).toMatchObject({
      author: ALI,
      content: "First post",
      tip: 123456789012345678n,
      txHash: message.transactionHash,
      blockNumber: 101,
      blockHash: message.blockHash,
      logIndex: 0,
      createdEventId: `${message.transactionHash}:0`,
    });
    expect(await db.like.count({ where: { messageId: 1n, liker: SARA } })).toBe(1);
    expect(await db.withdrawal.findUnique({ where: { id: `${withdrawal.transactionHash}:0` } })).toMatchObject({
      owner: ALI,
      amount: 987654321098765432n,
      txHash: withdrawal.transactionHash,
      blockNumber: 103,
    });
    expect(await db.chainEvent.count()).toBe(3);
  });

  it("does not duplicate records for a repeated delivery or repeated event log", async () => {
    const { app } = setup();
    const message = posted(1n, 101);
    const like = liked(1n, 101, SARA, 1);
    const logs = [message, like];

    expect((await deliver(app, "whevt_retry", 101, logs)).status).toBe(200);
    expect((await deliver(app, "whevt_retry", 101, logs)).body).toEqual({ ok: true, duplicate: true });
    expect((await deliver(app, "whevt_other_delivery", 101, logs)).status).toBe(200);

    expect(await db.webhookDelivery.count()).toBe(2);
    expect(await db.chainEvent.count()).toBe(2);
    expect(await db.message.count()).toBe(1);
    expect(await db.like.count()).toBe(1);
  });

  it("rejects forged deliveries without writing events", async () => {
    const { app } = setup();
    const body = webhookDelivery("whevt_forged", 101, [posted(1n, 101)]).body;
    const response = await request(app).post("/webhooks/alchemy").set("content-type", "application/json").set("x-alchemy-signature", "00".repeat(32)).send(body);

    expect(response.status).toBe(401);
    expect(await db.chainEvent.count()).toBe(0);
  });

  it("defers a like received before its message and the reconciler repairs it", async () => {
    const { app, chain, reconciler } = setup();
    const message = posted(1n, 101);
    const like = liked(1n, 102);

    await deliver(app, "whevt_early_like", 102, [like]);
    expect(await db.like.count()).toBe(0);

    chain.logs = [message, like];
    chain.head = 110;
    await reconciler.tick();

    expect(await db.like.count()).toBe(1);
    expect(await db.chainEvent.count({ where: { confirmed: true } })).toBe(2);
  });
});

describe("Message Wall reconciler", () => {
  it("rebuilds messages, likes, and withdrawals from canonical events", async () => {
    const { chain, reconciler } = setup();
    chain.logs = [posted(1n, 101), liked(1n, 105, SARA), withdrawn(ALI, 987n, 108)];
    chain.head = 110;

    const result = await reconciler.tick();

    expect(result).toMatchObject({ from: 100, to: 108, applied: 3, removed: 0 });
    expect(await db.message.count()).toBe(1);
    expect(await db.like.count()).toBe(1);
    expect(await db.withdrawal.count()).toBe(1);
    expect(await db.chainEvent.count({ where: { confirmed: false } })).toBe(0);
    expect(await reconciler.tick()).toBeNull();
  });

  it("removes an orphaned like and its projection after a reorg", async () => {
    const { app, chain, reconciler } = setup();
    const message = posted(1n, 101);
    const orphanLike = liked(1n, 105, SARA, 0, blockHash(105, "f"));
    await deliver(app, "whevt_message", 101, [message]);
    await deliver(app, "whevt_orphan_like", 105, [orphanLike], blockHash(105, "f"));
    expect(await db.like.count()).toBe(1);

    chain.logs = [message];
    chain.head = 120;
    const result = await reconciler.tick();

    expect(result?.removed).toBe(1);
    expect(await db.like.count()).toBe(0);
    expect(await db.chainEvent.count({ where: { confirmed: false } })).toBe(0);
  });
});
