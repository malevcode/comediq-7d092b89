import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  approveClaims,
  claimMics,
  fetchHostedMicIds,
  fetchMyClaims,
  fetchPendingClaims,
  hostedMicIdsQueryKey,
  myClaimsQueryKey,
  pendingClaimsQueryKey,
  rejectClaims,
  type MicClaim,
} from "@/api/micClaims";
import { useAuth } from "@/contexts/AuthContext";
import { micIsHosted } from "@/lib/micClaimRules";
import type { OpenMic } from "@/types/openMic";

/**
 * Whether a mic is going spare: no creator_id and no verified mic_hosts row.
 * A mic with a host cannot be claimed at all (the database enforces it too).
 * Pass the set from useHostedMicIds; without it only creator_id is checked.
 */
export function micHasNoHost(
  mic: Pick<OpenMic, "uniqueIdentifier" | "creatorId">,
  hostedIds?: ReadonlySet<string>,
): boolean {
  return !micIsHosted(mic.uniqueIdentifier, mic.creatorId, hostedIds);
}

/** Every mic that already has a host. Readable logged out. */
export function useHostedMicIds() {
  return useQuery({
    queryKey: hostedMicIdsQueryKey,
    queryFn: fetchHostedMicIds,
    staleTime: 60 * 1000,
  });
}

/** The signed-in user's claims, with quick lookups by mic. */
export function useMyMicClaims() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: myClaimsQueryKey(user?.id),
    queryFn: () => fetchMyClaims(user!.id),
    enabled: Boolean(user?.id),
    staleTime: 60 * 1000,
  });

  const byMicId = useMemo(() => {
    const map = new Map<string, MicClaim>();
    for (const claim of query.data ?? []) map.set(claim.mic_id, claim);
    return map;
  }, [query.data]);

  return {
    claims: query.data ?? [],
    byMicId,
    pending: (query.data ?? []).filter((claim) => claim.status === "pending"),
    isLoading: query.isLoading,
  };
}

export function useClaimMics() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ micIds, note }: { micIds: string[]; note?: string }) => {
      if (!user) throw new Error("Sign in to claim a mic.");
      return claimMics(micIds, user.id, note);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: myClaimsQueryKey(user?.id) });
      queryClient.invalidateQueries({ queryKey: pendingClaimsQueryKey });
      queryClient.invalidateQueries({ queryKey: hostedMicIdsQueryKey });
      queryClient.invalidateQueries({ queryKey: ["openMics"] });
    },
  });
}

/* ------------------------------- admin side ------------------------------ */

export function usePendingMicClaims() {
  return useQuery({
    queryKey: pendingClaimsQueryKey,
    queryFn: fetchPendingClaims,
    staleTime: 30 * 1000,
  });
}

export function useDecideMicClaims() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: pendingClaimsQueryKey });
    queryClient.invalidateQueries({ queryKey: ["mic-claims"] });
    // An approval sets creator_id, so the host's listings change too.
    queryClient.invalidateQueries({ queryKey: ["my-mics"] });
    queryClient.invalidateQueries({ queryKey: ["openMics"] });
  };

  return {
    approve: useMutation({ mutationFn: approveClaims, onSuccess: invalidate }),
    reject: useMutation({ mutationFn: rejectClaims, onSuccess: invalidate }),
  };
}
