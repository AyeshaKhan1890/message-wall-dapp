import { describe, expect, it } from "vitest";
import { getAddress } from "ethers";
import { CHAIN_HEX, connectWallet, expectedNetworkName, switchToExpectedNetwork, type WalletRpc } from "../src/wallet/network";

const ACCOUNT = "0x00000000000000000000000000000000000000a1";

describe("wallet network helpers", () => {
  it("requests and normalizes the connected account and chain", async () => {
    const calls: string[] = [];
    const provider: WalletRpc = {
      async request({ method }) {
        calls.push(method);
        if (method === "eth_requestAccounts") return [getAddress(ACCOUNT)];
        return CHAIN_HEX.toUpperCase();
      },
    };

    await expect(connectWallet(provider)).resolves.toEqual({
      account: ACCOUNT,
      chainId: CHAIN_HEX,
    });
    expect(calls).toEqual(["eth_requestAccounts", "eth_chainId"]);
  });

  it("surfaces user rejection from the wallet instead of hiding it", async () => {
    const provider: WalletRpc = {
      async request() {
        throw Object.assign(new Error("User rejected"), { code: 4001 });
      },
    };
    await expect(connectWallet(provider)).rejects.toMatchObject({ code: 4001 });
  });

  it("requests a switch to the generated deployment network", async () => {
    const calls: { method: string; params?: unknown[] }[] = [];
    const provider: WalletRpc = {
      async request(args) {
        calls.push(args);
        return null;
      },
    };

    await switchToExpectedNetwork(provider);
    expect(calls).toEqual([{ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] }]);
    expect(expectedNetworkName()).not.toBe("");
  });
});
