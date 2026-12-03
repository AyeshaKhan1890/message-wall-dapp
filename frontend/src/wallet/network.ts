import { getAddress } from "ethers";
import { CHAIN_ID } from "../generated/contract";

export const CHAIN_HEX = `0x${CHAIN_ID.toString(16)}`;

export interface WalletRpc {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
}

export function expectedNetworkName() {
  if (Number(CHAIN_ID) === 31337) return "Hardhat Local";
  if (Number(CHAIN_ID) === 11155111) return "Sepolia";
  return `Chain ${CHAIN_ID}`;
}

export async function connectWallet(eth: WalletRpc) {
  const result = await eth.request({ method: "eth_requestAccounts" });
  if (!Array.isArray(result) || typeof result[0] !== "string") throw new Error("MetaMask did not return an account.");
  const chainId = String(await eth.request({ method: "eth_chainId" })).toLowerCase();
  return { account: getAddress(result[0]).toLowerCase(), chainId };
}

export async function switchToExpectedNetwork(eth: WalletRpc) {
  try {
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX }] });
  } catch (err) {
    const code = typeof err === "object" && err !== null && "code" in err ? err.code : undefined;
    if (code !== 4902 || Number(CHAIN_ID) !== 31337) throw err;
    await eth.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: CHAIN_HEX,
          chainName: "Hardhat Local",
          rpcUrls: ["http://127.0.0.1:8545"],
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        },
      ],
    });
  }
}
