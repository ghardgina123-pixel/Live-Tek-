import { queryOptions } from "@tanstack/react-query";
import { getSupportInbox } from "./support.functions";
export const supportInboxOptions = (filters: { q: string; category: string; status: string; page: number }) => queryOptions({
  queryKey: ["support-admin", "inbox", filters], queryFn: () => getSupportInbox({ data: filters }), staleTime: 0, gcTime: 0,
});
