import { useWallet } from "../wallet/WalletProvider";
import { expectedNetworkName } from "../wallet/network";

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function ConnectButton() {
  const { hasWallet, account, chainOk, connecting, connect, switchChain } = useWallet();
  if (!hasWallet)
    return (
      <a className="button button-primary" href="https://metamask.io" target="_blank" rel="noreferrer">
        Install MetaMask
      </a>
    );
  if (!account)
    return (
      <button className="button button-primary" onClick={() => void connect()} disabled={connecting}>
        {connecting ? "Connecting…" : "Connect wallet"}
      </button>
    );
  if (!chainOk)
    return (
      <button className="button button-warning" onClick={() => void switchChain()}>
        Switch to {expectedNetworkName()}
      </button>
    );
  return (
    <span className="wallet-pill" aria-label={`Connected wallet ${account}`}>
      <span className="wallet-dot" />
      {short(account)}
    </span>
  );
}
