import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useInput } from "ink";
import type { ServiceContainer } from "../app/ServiceContainer.js";

export interface ScreenContextValue {
  readonly services: ServiceContainer;
  /** True when the app was opened from the menu; false when a command was run directly. */
  readonly interactive: boolean;
  /** Leaves the current screen: back to the menu, or out of the app for a direct command. */
  readonly leave: (error?: unknown) => void;
}

const ScreenContext = createContext<ScreenContextValue | undefined>(undefined);

export function ScreenProvider({ value, children }: { readonly value: ScreenContextValue; readonly children: ReactNode }) {
  return <ScreenContext.Provider value={value}>{children}</ScreenContext.Provider>;
}

export function useScreen(): ScreenContextValue {
  const context = useContext(ScreenContext);
  if (!context) throw new Error("useScreen must be used inside a ScreenProvider.");
  return context;
}

/**
 * Handles the end of a screen. A direct command closes the app as soon as it finishes;
 * from the menu, the result stays visible until the user presses Enter or Esc.
 */
export function useFinish(finished: boolean, error?: unknown): void {
  const { interactive, leave } = useScreen();

  useEffect(() => {
    if (finished && !interactive) leave(error);
  }, [finished, interactive, leave, error]);

  useInput(
    (_input, key) => {
      if (key.return || key.escape) leave();
    },
    { isActive: finished && interactive },
  );
}
