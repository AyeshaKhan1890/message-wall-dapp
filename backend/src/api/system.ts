import { Router } from "express";
import { env } from "../config/env.ts";
import type { ChainReader } from "../lib/chain.ts";
import type { Db } from "../lib/db.ts";

export function systemRouter(db: Db, chain: ChainReader, getLastConfirmedBlock: () => Promise<number>) {
  const r = Router();

  // Liveness: the process is up.
  r.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Readiness: dependencies reachable (use for load balancers / orchestrators).
  r.get("/ready", async (_req, res) => {
    const withTimeout = <T>(p: Promise<T>) => Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 5_000))]);
    const [dbOk, head] = await Promise.allSettled([withTimeout(db.$queryRaw`SELECT 1`), withTimeout(chain.getBlockNumber())]);
    const ok = dbOk.status === "fulfilled" && head.status === "fulfilled";
    res.status(ok ? 200 : 503).json({ ok, database: dbOk.status === "fulfilled", rpc: head.status === "fulfilled" });
  });

  // GET /api/stats -> global numbers + indexer sync status
  r.get("/api/stats", async (_req, res) => {
    const [totalMessages, totalLikes, tips, withdrawalCount, withdrawals, latestWithdrawal, contractBalance, contractOwner, lastConfirmedBlock, head] = await Promise.all([
      db.message.count(),
      db.like.count(),
      db.message.aggregate({ _sum: { tip: true } }),
      db.withdrawal.count(),
      db.withdrawal.aggregate({ _sum: { amount: true } }),
      db.withdrawal.findFirst({ orderBy: [{ blockNumber: "desc" }, { logIndex: "desc" }] }),
      chain.getContractBalance().catch(() => null),
      chain.getContractOwner().catch(() => null),
      getLastConfirmedBlock(),
      chain.getBlockNumber().catch(() => null),
    ]);
    res.json({
      totalMessages,
      totalLikes,
      cumulativeTipsWei: (tips._sum.tip ?? 0n).toString(),
      withdrawals: {
        count: withdrawalCount,
        cumulativeAmountWei: (withdrawals._sum.amount ?? 0n).toString(),
        latest: latestWithdrawal
          ? {
              owner: latestWithdrawal.owner,
              amountWei: latestWithdrawal.amount.toString(),
              txHash: latestWithdrawal.txHash,
              blockNumber: latestWithdrawal.blockNumber,
              blockHash: latestWithdrawal.blockHash,
              logIndex: latestWithdrawal.logIndex,
              withdrawnAt: latestWithdrawal.withdrawnAt.toISOString(),
            }
          : null,
      },
      contractBalanceWei: contractBalance?.toString() ?? null,
      contractOwner,
      balanceInfo: "contractBalanceWei is the live RPC balance; cumulative values are historical indexed event totals.",
      chainId: env.chainId,
      contract: env.contractAddress,
      sync: { lastConfirmedBlock, chainHead: head, lagBlocks: head === null ? null : head - lastConfirmedBlock, webhookEnabled: env.webhookEnabled },
    });
  });

  return r;
}
