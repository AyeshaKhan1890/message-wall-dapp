import { MaxUint256 } from "ethers";
import { Router } from "express";
import { z } from "zod";
import type { Db } from "../lib/db.ts";

const pageQuery = z.object({
  page: z.coerce.number().int().safe().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().safe().min(1).max(100).default(20),
});

const messageId = z
  .string()
  .max(78)
  .regex(/^[1-9]\d*$/, "message ID must be a positive decimal integer")
  .refine((value) => BigInt(value) <= MaxUint256, "message ID exceeds uint256")
  .transform((value) => BigInt(value));

export function messagesRouter(db: Db) {
  const router = Router();

  router.get("/", async (req, res) => {
    const query = pageQuery.parse(req.query);
    const [total, messages] = await Promise.all([
      db.message.count(),
      db.message.findMany({
        orderBy: [{ blockNumber: "desc" }, { logIndex: "desc" }, { id: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          createdEvent: { select: { confirmed: true } },
          _count: { select: { likes: true } },
        },
      }),
    ]);

    res.json({
      page: query.page,
      pageSize: query.pageSize,
      total,
      items: messages.map((message) => ({
        id: message.id.toString(),
        author: message.author,
        content: message.content,
        tipWei: message.tip.toString(),
        txHash: message.txHash,
        blockNumber: message.blockNumber,
        blockHash: message.blockHash,
        logIndex: message.logIndex,
        postedAt: message.postedAt.toISOString(),
        confirmed: message.createdEvent.confirmed,
        likeCount: message._count.likes,
      })),
    });
  });

  router.get("/:id", async (req, res) => {
    const id = messageId.parse(req.params.id);
    const query = pageQuery.parse(req.query);
    const message = await db.message.findUnique({
      where: { id },
      include: {
        createdEvent: { select: { confirmed: true } },
        _count: { select: { likes: true } },
        likes: {
          orderBy: [{ blockNumber: "desc" }, { logIndex: "desc" }],
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
          select: {
            liker: true,
            txHash: true,
            blockNumber: true,
            blockHash: true,
            logIndex: true,
            likedAt: true,
            event: { select: { confirmed: true } },
          },
        },
      },
    });

    if (!message) {
      res.status(404).json({ error: `message ${id} not found` });
      return;
    }

    res.json({
      id: message.id.toString(),
      author: message.author,
      content: message.content,
      tipWei: message.tip.toString(),
      txHash: message.txHash,
      blockNumber: message.blockNumber,
      blockHash: message.blockHash,
      logIndex: message.logIndex,
      postedAt: message.postedAt.toISOString(),
      confirmed: message.createdEvent.confirmed,
      likeCount: message._count.likes,
      likes: {
        page: query.page,
        pageSize: query.pageSize,
        total: message._count.likes,
        items: message.likes.map((like) => ({
          liker: like.liker,
          txHash: like.txHash,
          blockNumber: like.blockNumber,
          blockHash: like.blockHash,
          logIndex: like.logIndex,
          likedAt: like.likedAt.toISOString(),
          confirmed: like.event.confirmed,
        })),
      },
    });
  });

  return router;
}
