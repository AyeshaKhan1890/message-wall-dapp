import { formatEther, parseEther } from "ethers";

export function messageByteLength(value: string) {
  return new TextEncoder().encode(value).length;
}

export function parseTipWei(value: string) {
  const amount = value.trim();
  if (!amount) return 0n;
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,18})?$/.test(amount)) {
    throw new Error("Enter a non-negative ETH amount with up to 18 decimal places.");
  }
  return parseEther(amount);
}

export function formatWeiAsEth(wei: string | bigint) {
  return formatEther(BigInt(wei)).replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
}
