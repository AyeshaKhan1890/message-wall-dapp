import { contractInterface, type RawLog } from "../lib/chain.ts";

export type AppEvent =
  | {
      name: "ElectionCreated";
      args: { electionId: number; creator: string; title: string; options: string[]; startTime: number; endTime: number; allowlistOnly: boolean };
    }
  | { name: "VotersRegistered"; args: { electionId: number; voters: string[] } }
  | { name: "VoteCast"; args: { electionId: number; voter: string; option: number } }
  | { name: "ElectionCancelled"; args: { electionId: number } }
  | { name: "MessagePosted"; args: { id: string; author: string; message: string; tip: string } }
  | { name: "MessageLiked"; args: { id: string; liker: string } }
  | { name: "Withdrawn"; args: { owner: string; amount: string } };

export type DecodedLog = AppEvent & {
  id: string; // `${txHash}:${logIndex}`
  blockNumber: number;
  blockHash: string;
  blockTimestamp: number;
  txHash: string;
  logIndex: number;
};

/** Decode one of OUR four events; returns null for anything else (RoleGranted, Paused, ...). */
export function decodeLog(log: RawLog, blockTimestamp: number): DecodedLog | null {
  let parsed;
  try {
    parsed = contractInterface.parseLog({ topics: log.topics, data: log.data });
  } catch {
    return null;
  }
  if (!parsed) return null;

  const base = {
    id: `${log.transactionHash.toLowerCase()}:${log.logIndex}`,
    blockNumber: log.blockNumber,
    blockHash: log.blockHash.toLowerCase(),
    blockTimestamp,
    txHash: log.transactionHash.toLowerCase(),
    logIndex: log.logIndex,
  };
  const a = parsed.args;
  switch (parsed.name) {
    case "ElectionCreated":
      return {
        ...base,
        name: "ElectionCreated",
        args: {
          electionId: Number(a.electionId),
          creator: String(a.creator).toLowerCase(),
          title: String(a.title),
          options: Array.from(a.options as string[]),
          startTime: Number(a.startTime),
          endTime: Number(a.endTime),
          allowlistOnly: Boolean(a.allowlistOnly),
        },
      };
    case "VotersRegistered":
      return { ...base, name: "VotersRegistered", args: { electionId: Number(a.electionId), voters: Array.from(a.voters as string[]).map((v) => v.toLowerCase()) } };
    case "VoteCast":
      return { ...base, name: "VoteCast", args: { electionId: Number(a.electionId), voter: String(a.voter).toLowerCase(), option: Number(a.option) } };
    case "ElectionCancelled":
      return { ...base, name: "ElectionCancelled", args: { electionId: Number(a.electionId) } };
    case "MessagePosted":
      return {
        ...base,
        name: "MessagePosted",
        args: {
          id: String(a.id),
          author: String(a.author).toLowerCase(),
          message: String(a.message),
          tip: String(a.tip),
        },
      };
    case "MessageLiked":
      return { ...base, name: "MessageLiked", args: { id: String(a.id), liker: String(a.liker).toLowerCase() } };
    case "Withdrawn":
      return { ...base, name: "Withdrawn", args: { owner: String(a.owner).toLowerCase(), amount: String(a.amount) } };
    default:
      return null;
  }
}
