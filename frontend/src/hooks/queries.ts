// Server state via TanStack Query: caching, background refetch, polling while votes are pending.
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";

export const keys = {
  messages: (page: number, pageSize: number) => ["messages", page, pageSize] as const,
  message: (id: string) => ["message", id] as const,
  stats: ["stats"] as const,
};

export const useMessages = (page: number, pageSize = 10) =>
  useQuery({
    queryKey: keys.messages(page, pageSize),
    queryFn: ({ signal }) => api.messages(page, pageSize, signal),
    refetchInterval: 5_000,
  });

export const useStats = () => useQuery({ queryKey: keys.stats, queryFn: ({ signal }) => api.stats(signal), refetchInterval: 15_000 });
