// Types of the backend API responses (keep in sync with backend/src/api).
export interface Page<T> {
  page: number;
  pageSize: number;
  total: number;
  items: T[];
}

export interface MessageItem {
  id: string;
  author: string;
  content: string;
  tipWei: string;
  txHash: string;
  blockNumber: number;
  blockHash: string;
  logIndex: number;
  postedAt: string;
  confirmed: boolean;
  likeCount: number;
}

export interface LikeItem {
  liker: string;
  txHash: string;
  blockNumber: number;
  blockHash: string;
  logIndex: number;
  likedAt: string;
  confirmed: boolean;
}

export interface MessageDetail extends MessageItem {
  likes: Page<LikeItem>;
}

export interface Stats {
  totalMessages: number;
  totalLikes: number;
  cumulativeTipsWei: string;
  withdrawals: {
    count: number;
    cumulativeAmountWei: string;
    latest: {
      owner: string;
      amountWei: string;
      txHash: string;
      blockNumber: number;
      blockHash: string;
      logIndex: number;
      withdrawnAt: string;
    } | null;
  };
  contractBalanceWei: string | null;
  contractOwner: string | null;
  balanceInfo: string;
  chainId: number;
  contract: string;
  sync: { lastConfirmedBlock: number; chainHead: number | null; lagBlocks: number | null; webhookEnabled: boolean };
}
