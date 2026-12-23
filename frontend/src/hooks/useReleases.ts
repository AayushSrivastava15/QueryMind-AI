import { useCallback, useEffect, useState } from "react";
import { fetchLatestRelease, type ReleaseSnapshot } from "../services/releaseService";

export interface UseReleasesState {
  release: ReleaseSnapshot | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useReleases(): UseReleasesState {
  const [release, setRelease] = useState<ReleaseSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchLatestRelease({
      forceRefresh: reloadTick > 0,
      signal: controller.signal,
    })
      .then((snapshot) => {
        if (!controller.signal.aborted) {
          setRelease(snapshot);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to verify published desktop releases right now.",
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [reloadTick]);

  const refresh = useCallback(() => {
    setReloadTick((n) => n + 1);
  }, []);

  return { release, loading, error, refresh };
}
