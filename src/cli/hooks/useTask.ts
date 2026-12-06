import { useEffect, useState } from "react";

export type TaskState<Result> =
  | { readonly status: "running" }
  | { readonly status: "done"; readonly result: Result }
  | { readonly status: "failed"; readonly error: unknown };

/**
 * Runs an asynchronous task once when the component mounts and tracks its state.
 * Pass `enabled: false` to wait (for example until the user has answered the prompts).
 */
export function useTask<Result>(task: () => Promise<Result>, enabled = true): TaskState<Result> {
  const [state, setState] = useState<TaskState<Result>>({ status: "running" });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    setState({ status: "running" });
    task().then(
      (result) => !cancelled && setState({ status: "done", result }),
      (error: unknown) => !cancelled && setState({ status: "failed", error }),
    );

    return () => {
      cancelled = true;
    };
    // The task is started once per enable; later renders must not restart it.
  }, [enabled]);

  return state;
}
