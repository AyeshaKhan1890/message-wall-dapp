import request from "supertest";
import { getAddress } from "ethers";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { Reconciler } from "../src/indexer/reconciler.ts";
import { db, encodeLog, FakeChain, resetDb, webhookDelivery } from "./helpers.ts";

const ALI = "0x00000000000000000000000000000000000000a1";
const SARA = "0x00000000000000000000000000000000000000b2";
const FATIMA = "0x00000000000000000000000000000000000000c3";

function setup() {
  const chain = new FakeChain();
  chain.head = 200;
  const reconciler = new Reconciler(db, chain, { deployBlock: 100, confirmations: 2, logChunkBlocks: 10, maxBlocksPerTick: 1000, intervalMs: 1000 });
  const app = createApp({ db, chain, getLastConfirmedBlock: () => reconciler.lastConfirmedBlock() });
  return { app, chain };
}

async function deliver(app: ReturnType<typeof setup>["app"], id: string, block: number, logs: ReturnType<typeof encodeLog>[]) {
  const { body, signature } = webhookDelivery(id, block, logs);
  return request(app).post("/webhooks/alchemy").set("content-type", "application/json").set("x-alchemy-signature", signature).send(body);
}

beforeEach(resetDb);
afterAll(() => db.$disconnect());

describe("Message Wall API", () => {
  it("paginates messages newest first and returns like counts", async () => {
    const { app } = setup();
    const post1 = encodeLog("MessagePosted", [1n, ALI, "First", 1n], 101, 0);
    const post2 = encodeLog("MessagePosted", [2n, SARA, "Second", 2n], 101, 1);
    const post3 = encodeLog("MessagePosted", [3n, ALI, "Third", 3n], 102, 0);
    await deliver(app, "whevt_posts_one", 101, [post1, post2]);
    await deliver(app, "whevt_posts_two", 102, [post3]);
    await deliver(app, "whevt_likes", 103, [
      encodeLog("MessageLiked", [3n, SARA], 103, 0),
      encodeLog("MessageLiked", [2n, ALI], 103, 1),
      encodeLog("MessageLiked", [2n, FATIMA], 103, 2),
    ]);

    const firstPage = await request(app).get("/api/messages?page=1&pageSize=2");
    expect(firstPage.status).toBe(200);
    expect(firstPage.body).toMatchObject({
      page: 1,
      pageSize: 2,
      total: 3,
      items: [
        { id: "3", content: "Third", tipWei: "3", likeCount: 1, blockNumber: 102 },
        { id: "2", content: "Second", tipWei: "2", likeCount: 2, blockNumber: 101, logIndex: 1 },
      ],
    });

    const secondPage = await request(app).get("/api/messages?page=2&pageSize=2");
    expect(secondPage.body.items.map((message: { id: string }) => message.id)).toEqual(["1"]);
  });

  it("returns message details with paginated like information", async () => {
    const { app } = setup();
    await deliver(app, "whevt_detail", 101, [
      encodeLog("MessagePosted", [7n, ALI, "Details", 900719925474099312345n], 101, 0),
      encodeLog("MessageLiked", [7n, SARA], 101, 1),
      encodeLog("MessageLiked", [7n, FATIMA], 101, 2),
    ]);

    const detail = await request(app).get("/api/messages/7?page=1&pageSize=1");
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({
      id: "7",
      content: "Details",
      tipWei: "900719925474099312345",
      likeCount: 2,
      likes: {
        page: 1,
        pageSize: 1,
        total: 2,
        items: [{ liker: FATIMA, blockNumber: 101, logIndex: 2, confirmed: false }],
      },
    });
  });

  it("returns 404 for a valid but missing message ID", async () => {
    const { app } = setup();
    const response = await request(app).get("/api/messages/999");
    expect(response.status).toBe(404);
    expect(response.body.error).toContain("999");
  });

  it("rejects invalid IDs, page numbers, and page sizes", async () => {
    const { app } = setup();
    for (const path of [
      "/api/messages?page=0",
      "/api/messages?page=1.5",
      "/api/messages?page=not-a-number",
      "/api/messages?pageSize=0",
      "/api/messages?pageSize=101",
      "/api/messages/0",
      "/api/messages/-1",
      "/api/messages/not-a-number",
      `/api/messages/${"9".repeat(78)}`,
      "/api/messages/1?page=1&pageSize=101",
    ]) {
      expect((await request(app).get(path)).status, path).toBe(400);
    }
  });

  it("returns exact cumulative wei totals and distinguishes the live contract balance", async () => {
    const { app, chain } = setup();
    chain.contractBalance = 456789012345678901234567890n;
    await deliver(app, "whevt_stats_posts", 101, [
      encodeLog("MessagePosted", [1n, ALI, "One wei", 1n], 101, 0),
      encodeLog("MessagePosted", [2n, SARA, "Large tip", 123456789012345678901234567890n], 101, 1),
      encodeLog("MessageLiked", [2n, FATIMA], 101, 2),
    ]);
    await deliver(app, "whevt_stats_withdrawal_one", 102, [
      encodeLog("Withdrawn", [ALI, 999999999999999999n], 102, 0),
    ]);
    await deliver(app, "whevt_stats_withdrawal_two", 103, [
      encodeLog("Withdrawn", [ALI, 2000000000000000001n], 103, 0),
    ]);

    const response = await request(app).get("/api/stats");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      totalMessages: 2,
      totalLikes: 1,
      cumulativeTipsWei: "123456789012345678901234567891",
      withdrawals: {
        count: 2,
        cumulativeAmountWei: "3000000000000000000",
        latest: {
          owner: ALI,
          amountWei: "2000000000000000001",
          blockNumber: 103,
        },
      },
      contractBalanceWei: "456789012345678901234567890",
      contractOwner: getAddress(ALI),
      balanceInfo: expect.stringContaining("live RPC balance"),
    });
  });

  it("keeps stats available when the owner lookup fails", async () => {
    const { app, chain } = setup();
    chain.getContractOwner = async () => {
      throw new Error("RPC unavailable");
    };
    chain.getContractBalance = async () => {
      throw new Error("RPC unavailable");
    };

    const response = await request(app).get("/api/stats");

    expect(response.status).toBe(200);
    expect(response.body.contractOwner).toBeNull();
    expect(response.body.contractBalanceWei).toBeNull();
  });
});
