import { useState, type FormEvent } from "react";
import { TxStatus } from "../components/TxStatus";
import { EXPLORER } from "../config";
import { useMessages, useStats } from "../hooks/queries";
import { useTransaction } from "../hooks/useTransaction";
import { appContract } from "../lib/contract";
import { formatWeiAsEth, messageByteLength, parseTipWei } from "../lib/format";
import { useWallet } from "../wallet/WalletProvider";
import { ConnectButton, short } from "../components/ConnectButton";

const PAGE_SIZE = 8;

export function MessageWallPage() {
  const { account, chainOk, getSigner } = useWallet();
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState("");
  const [tip, setTip] = useState("");
  const [formError, setFormError] = useState<string>();
  const [likedHere, setLikedHere] = useState<Record<string, string>>({});
  const { data: messages, isPending: messagesPending, isFetching, error: messagesError } = useMessages(page, PAGE_SIZE);
  const { data: stats, isPending: statsPending, error: statsError } = useStats();
  const transaction = useTransaction();

  const busy = transaction.state.kind === "wallet" || transaction.state.kind === "pending";
  const canTransact = !!account && chainOk && !busy;
  const messageBytes = messageByteLength(message);
  const isOwner =
    !!account && !!stats?.contractOwner && account.toLowerCase() === stats.contractOwner.toLowerCase();

  async function postMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(undefined);
    if (!message.trim()) {
      setFormError("Write a message before posting.");
      return;
    }
    if (messageBytes > 280) {
      setFormError("Messages must be 280 UTF-8 bytes or fewer.");
      return;
    }

    let tipWei: bigint;
    try {
      tipWei = parseTipWei(tip);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Enter a valid ETH tip.");
      return;
    }

    const confirmed = await transaction.run(async () =>
      appContract(await getSigner()).getFunction("post")(message, { value: tipWei }),
    );
    if (confirmed) {
      setMessage("");
      setTip("");
      setPage(1);
    }
  }

  async function likeMessage(id: string) {
    if (!account) return;
    const confirmed = await transaction.run(async () =>
      appContract(await getSigner()).getFunction("like")(BigInt(id)),
    );
    if (confirmed) setLikedHere((current) => ({ ...current, [id]: account }));
  }

  async function withdrawTips() {
    await transaction.run(async () => appContract(await getSigner()).getFunction("withdraw")());
  }

  return (
    <div className="wall">
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> A shared space on Ethereum</span>
          <h1>Say something<br /><em>worth keeping.</em></h1>
          <p>Short notes from real people, posted directly to the chain. Leave a thought, add a tip, or show a message some love.</p>
        </div>
        <div className="hero-stamp" aria-hidden="true">
          <span>THE</span>
          <strong>WALL</strong>
          <span>IS YOURS</span>
          <i>✳</i>
        </div>
      </section>

      <section className="stats-grid" aria-label="Message Wall statistics">
        {statsError ? (
          <p className="inline-error" role="alert">Stats unavailable: {statsError.message}</p>
        ) : (
          <>
            <Stat label="Messages" value={statsPending ? "—" : stats?.totalMessages.toLocaleString() ?? "0"} />
            <Stat label="Likes" value={statsPending ? "—" : stats?.totalLikes.toLocaleString() ?? "0"} />
            <Stat label="Tips collected" value={statsPending ? "—" : `${formatWeiAsEth(stats?.cumulativeTipsWei ?? "0")} ETH`} />
            <Stat
              label="Contract balance"
              value={
                statsPending
                  ? "—"
                  : stats?.contractBalanceWei === null || stats?.contractBalanceWei === undefined
                    ? "Unavailable"
                    : `${formatWeiAsEth(stats.contractBalanceWei)} ETH`
              }
            />
          </>
        )}
      </section>
      {stats?.withdrawals && (
        <p className="stats-note">
          {stats.withdrawals.count.toLocaleString()} withdrawals · {formatWeiAsEth(stats.withdrawals.cumulativeAmountWei)} ETH withdrawn cumulatively.
          {" "}{stats.balanceInfo}
        </p>
      )}

      <div className="wall-columns">
        <aside className="wall-sidebar">
          <section className="composer panel">
            <div className="section-heading">
              <span className="section-icon">✎</span>
              <div>
                <h2>Leave a note</h2>
                <p>Your words, on-chain forever.</p>
              </div>
            </div>
            <form onSubmit={(event) => void postMessage(event)}>
              <label className="sr-only" htmlFor="message-content">Your message</label>
              <textarea
                id="message-content"
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value);
                  setFormError(undefined);
                }}
                maxLength={280}
                rows={5}
                placeholder="What’s on your mind?"
                aria-describedby="message-count"
              />
              <div className="composer-meta">
                <span id="message-count" className={messageBytes > 280 ? "byte-count over-limit" : "byte-count"}>
                  {messageBytes} / 280 bytes
                </span>
                <label className="tip-input">
                  <span>Tip <small>optional</small></span>
                  <span className="eth-input-wrap">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={tip}
                      onChange={(event) => setTip(event.target.value)}
                      placeholder="0.00"
                      aria-label="Optional ETH tip"
                    />
                    <span>ETH</span>
                  </span>
                </label>
              </div>
              {formError && <p className="inline-error" role="alert">{formError}</p>}
              <button className="button button-primary post-button" type="submit" disabled={!canTransact || messageBytes > 280}>
                {!account ? "Connect to post" : !chainOk ? "Switch network to post" : busy ? "Transaction in progress…" : "Post to the wall"}
                <span aria-hidden="true">↗</span>
              </button>
            </form>
            {!account && <p className="helper-text">Connect your wallet to share a message.</p>}
            {account && !chainOk && <p className="helper-text">Switch to the configured network before posting.</p>}
            <TxStatus state={transaction.state} />
          </section>

          {isOwner && (
            <section className="owner-panel panel">
              <div>
                <span className="eyebrow">Contract owner</span>
                <h2>Withdraw tips</h2>
                <p>Send the contract’s current balance to the owner wallet.</p>
              </div>
              <button className="button button-secondary" onClick={() => void withdrawTips()} disabled={!canTransact}>
                Withdraw ETH
              </button>
            </section>
          )}

          <div className="wallet-prompt panel">
            <span className="prompt-icon">◎</span>
            <div>
              <strong>{account ? `Connected: ${short(account)}` : "Your wallet, your voice"}</strong>
              <p>{account ? (chainOk ? "You’re ready to post and like." : "Change networks to interact.") : "Connect MetaMask to join the conversation."}</p>
              {!account && <ConnectButton />}
            </div>
          </div>
        </aside>

        <section className="feed-section" aria-labelledby="feed-title">
          <div className="feed-heading">
            <div>
              <span className="eyebrow">From the community</span>
              <h2 id="feed-title">The wall <span className="feed-count">{messages?.total ?? "…"}</span></h2>
            </div>
            <span className="live-indicator"><i /> Live feed</span>
          </div>

          {messagesPending && <div className="state-card" role="status">Loading the wall…</div>}
          {messagesError && <div className="state-card state-error" role="alert">Couldn’t load messages: {messagesError.message}</div>}
          {!messagesPending && !messagesError && messages?.items.length === 0 && (
            <div className="state-card empty-state">
              <span>✳</span>
              <h3>The wall is quiet.</h3>
              <p>Be the first to leave a note for the community.</p>
            </div>
          )}

          <div className="message-list" aria-live="polite">
            {messages?.items.map((item, index) => {
              const likedByCurrentWallet = !!account && likedHere[item.id] === account;
              return (
                <article className="message-card panel" key={item.id} style={{ animationDelay: `${index * 55}ms` }}>
                  <header className="message-card-header">
                    <div className="author-avatar">{item.author.slice(2, 4).toUpperCase()}</div>
                    <div className="author-info">
                      <strong>{short(item.author)}</strong>
                      <span>{new Date(item.postedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                    </div>
                    <span className={item.confirmed ? "index-status indexed" : "index-status indexing"}>
                      <i /> {item.confirmed ? "Indexed" : "Indexing"}
                    </span>
                  </header>
                  <p className="message-content">{item.content}</p>
                  <footer className="message-card-footer">
                    <span className="tip-display">
                      <span aria-hidden="true">◇</span>
                      {BigInt(item.tipWei) > 0n ? `${formatWeiAsEth(item.tipWei)} ETH tipped` : "No tip"}
                    </span>
                    <div className="message-actions">
                      {EXPLORER && (
                        <a className="transaction-link" href={`${EXPLORER}/tx/${item.txHash}`} target="_blank" rel="noreferrer" aria-label="View post transaction">
                          ↗
                        </a>
                      )}
                      <button
                        className={likedByCurrentWallet ? "like-button is-liked" : "like-button"}
                        onClick={() => void likeMessage(item.id)}
                        disabled={!canTransact || likedByCurrentWallet}
                        aria-label={likedByCurrentWallet ? "Already liked" : `Like message, ${item.likeCount} likes`}
                      >
                        <span aria-hidden="true">{likedByCurrentWallet ? "♥" : "♡"}</span>
                        {item.likeCount}
                      </button>
                    </div>
                  </footer>
                </article>
              );
            })}
          </div>

          {messages && messages.total > PAGE_SIZE && (
            <div className="pagination">
              <button className="button button-quiet" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1 || isFetching}>
                ← Newer
              </button>
              <span>Page {page} of {Math.ceil(messages.total / PAGE_SIZE)}</span>
              <button className="button button-quiet" onClick={() => setPage((current) => current + 1)} disabled={page * PAGE_SIZE >= messages.total || isFetching}>
                Older →
              </button>
            </div>
          )}
          {isFetching && !messagesPending && <p className="feed-refresh">Refreshing index…</p>}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
