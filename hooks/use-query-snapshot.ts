"use client";

import { useConvex } from "convex/react";
import { getFunctionName, makeFunctionReference, type FunctionArgs, type FunctionReference, type FunctionReturnType } from "convex/server";
import { useEffect, useMemo, useState } from "react";

/** One-shot reports deliberately do not keep reactive subscriptions to history. */
export function useQuerySnapshot<Query extends FunctionReference<"query">>(
  query: Query,
  args: FunctionArgs<Query> | "skip",
  refreshEveryMs = 0,
) {
  const client = useConvex();
  const name = getFunctionName(query);
  const serializedArgs = args === "skip" ? null : JSON.stringify(args);
  const key = JSON.stringify([name, serializedArgs]);
  const stableArgs = useMemo(() => serializedArgs === null ? null : JSON.parse(serializedArgs) as FunctionArgs<Query>, [serializedArgs]);
  const reference = useMemo(() => makeFunctionReference<"query", FunctionArgs<Query>, FunctionReturnType<Query>>(name), [name]);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data?: FunctionReturnType<Query>;
    error?: string;
    updatedAt?: number;
    refreshing: boolean;
  }>();

  useEffect(() => {
    if (stableArgs === null) return;
    let disposed = false;
    let inFlight = false;
    let attempted = false;
    let lastAttempt = 0;
    const load = async () => {
      if (disposed || inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      attempted = true;
      lastAttempt = Date.now();
      setResult((previous) => ({ ...(previous?.key === key ? previous : {}), key, error: undefined, refreshing: true }));
      try {
        const data = await client.query(reference, stableArgs);
        if (!disposed) setResult({ key, data, updatedAt: Date.now(), refreshing: false });
      } catch {
        if (!disposed) setResult((previous) => ({ ...(previous?.key === key ? previous : {}), key, error: "Les données n’ont pas pu être actualisées. Réessayez dans quelques instants.", refreshing: false }));
      } finally {
        inFlight = false;
      }
    };
    const onVisible = () => {
      if (!attempted || (refreshEveryMs > 0 && Date.now() - lastAttempt >= refreshEveryMs)) void load();
    };
    void load();
    document.addEventListener("visibilitychange", onVisible);
    const timer = refreshEveryMs > 0 ? window.setInterval(load, refreshEveryMs) : undefined;
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, [client, key, reference, stableArgs, revision, refreshEveryMs]);

  const current = args !== "skip" && result?.key === key ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    updatedAt: current?.updatedAt,
    refreshing: current?.refreshing ?? false,
    refresh: () => setRevision((value) => value + 1),
  };
}
