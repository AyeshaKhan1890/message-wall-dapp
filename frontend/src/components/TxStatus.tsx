import { EXPLORER } from "../config";
import { short } from "./ConnectButton";
import type { TxState } from "../hooks/useTransaction";

export function TxStatus({ state }: { state: TxState }) {
  const link = (hash: string) =>
    EXPLORER ? (
      <a href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">
        View on Etherscan ↗
      </a>
    ) : (
      <code>{short(hash)}</code>
    );
  switch (state.kind) {
    case "idle":
      return null;
    case "wallet":
      return <p className="tx muted" role="status">Confirm in your wallet…</p>;
    case "pending":
      return <p className="tx" role="status">Transaction pending… {link(state.hash)}</p>;
    case "confirmed":
      return <p className="tx ok" role="status">Confirmed on-chain. Feed updates may take a few seconds. {link(state.hash)}</p>;
    case "failed":
      return (
        <p className="tx error" role="alert">
          ✘ {state.message} {state.hash && link(state.hash)}
        </p>
      );
  }
}
