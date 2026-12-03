import { CHAIN_ID } from "./generated/contract";

export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:4000";
export const EXPLORER = Number(CHAIN_ID) === 11155111 ? "https://sepolia.etherscan.io" : undefined;
