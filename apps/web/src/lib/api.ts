import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { CreateDriveInput, Drive } from "@pc2027/shared";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)
  ?.trim()
  .replace(/\/+$/, "") || "";

export const DRIVES_QUERY_KEY = ["drives", "2027"] as const;

function sortDrives(list: Drive[]): Drive[] {
  return [...list].sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    if (cmp !== 0) return cmp;
    return b.verifications - a.verifications;
  });
}

async function fetchDrives(): Promise<Drive[]> {
  const res = await fetch(`${API_BASE}/api/drives`);
  if (!res.ok) {
    throw new Error("Failed to load 2027 placement drives.");
  }
  const data = (await res.json()) as { drives: Drive[] };
  return sortDrives(data.drives ?? []);
}

export function useDrivesQuery() {
  return useQuery({
    queryKey: DRIVES_QUERY_KEY,
    queryFn: fetchDrives,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: 4,
    retryDelay: (attempt) => Math.min(800 * 2 ** attempt, 4000),
  });
}

export function useCreateDriveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateDriveInput): Promise<Drive> => {
      const res = await fetch(`${API_BASE}/api/drives`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { drive?: Drive; error?: string };
      if (!res.ok || !json.drive) {
        throw new Error(json.error || "Failed to publish drive.");
      }
      return json.drive;
    },
    onSuccess: (created) => {
      queryClient.setQueryData<Drive[]>(DRIVES_QUERY_KEY, (prev) => {
        const list = prev ?? [];
        if (list.some((d) => d.id === created.id)) return list;
        return sortDrives([...list, created]);
      });
    },
  });
}

interface ReactionVariables {
  id: string;
  delta: 1 | -1;
}

interface ReactionResponse {
  drive: Drive;
  hidden?: boolean;
}

export function useVerifyDriveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      delta,
    }: ReactionVariables): Promise<ReactionResponse> => {
      const res = await fetch(
        `${API_BASE}/api/drives/${encodeURIComponent(id)}/verify`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ delta }),
        }
      );
      const json = (await res.json()) as Partial<ReactionResponse> & {
        error?: string;
      };
      if (!res.ok || !json.drive) {
        throw new Error(json.error || "Failed to update verification.");
      }
      return { drive: json.drive, hidden: json.hidden };
    },
    onMutate: async ({ id, delta }) => {
      await queryClient.cancelQueries({ queryKey: DRIVES_QUERY_KEY });
      const previous = queryClient.getQueryData<Drive[]>(DRIVES_QUERY_KEY);
      queryClient.setQueryData<Drive[]>(DRIVES_QUERY_KEY, (old) =>
        sortDrives(
          (old ?? []).map((d) =>
            d.id === id
              ? { ...d, verifications: Math.max(0, d.verifications + delta) }
              : d
          )
        )
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(DRIVES_QUERY_KEY, context.previous);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData<Drive[]>(DRIVES_QUERY_KEY, (old) => {
        const list = old ?? [];
        if (data.hidden) {
          return list.filter((d) => d.id !== data.drive.id);
        }
        return sortDrives(
          list.map((d) => (d.id === data.drive.id ? data.drive : d))
        );
      });
    },
  });
}

export function useFlagDriveMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      delta,
    }: ReactionVariables): Promise<ReactionResponse> => {
      const res = await fetch(
        `${API_BASE}/api/drives/${encodeURIComponent(id)}/flag`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ delta }),
        }
      );
      const json = (await res.json()) as Partial<ReactionResponse> & {
        error?: string;
      };
      if (!res.ok || !json.drive) {
        throw new Error(json.error || "Failed to update flag.");
      }
      return { drive: json.drive, hidden: json.hidden };
    },
    onMutate: async ({ id, delta }) => {
      await queryClient.cancelQueries({ queryKey: DRIVES_QUERY_KEY });
      const previous = queryClient.getQueryData<Drive[]>(DRIVES_QUERY_KEY);
      queryClient.setQueryData<Drive[]>(DRIVES_QUERY_KEY, (old) =>
        sortDrives(
          (old ?? []).map((d) =>
            d.id === id ? { ...d, flags: Math.max(0, d.flags + delta) } : d
          )
        )
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(DRIVES_QUERY_KEY, context.previous);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData<Drive[]>(DRIVES_QUERY_KEY, (old) => {
        const list = old ?? [];
        if (data.hidden) {
          return list.filter((d) => d.id !== data.drive.id);
        }
        return sortDrives(
          list.map((d) => (d.id === data.drive.id ? data.drive : d))
        );
      });
    },
  });
}
