import { NavLink, Outlet } from "react-router";
import { useWallet } from "../wallet/WalletProvider";
import { expectedNetworkName } from "../wallet/network";
import { ConnectButton } from "./ConnectButton";

export function Layout() {
  const { account, error } = useWallet();
  return (
    <div className="app-shell">
      <header className="site-header">
        <NavLink to="/" className="brand">
          <span className="brand-mark">MW</span>
          <span>
            <strong>Message Wall</strong>
            <small>Open words, on-chain</small>
          </span>
        </NavLink>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end>Wall</NavLink>
        </nav>
        <div className="header-actions">
          <span className="network-label">{expectedNetworkName()}</span>
          <ConnectButton />
        </div>
      </header>
      {error && <p className="error-banner" role="alert">{error}</p>}
      {!account && <span className="sr-only">Wallet is disconnected</span>}
      <main className="page-container">
        <Outlet />
      </main>
      <footer className="site-footer">
        <span>Every post and like is recorded on the blockchain.</span>
        <span>Reads are indexed for a faster wall.</span>
      </footer>
    </div>
  );
}
