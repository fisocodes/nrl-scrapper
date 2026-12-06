import { Box, Text } from "ink";
import { theme } from "../theme.js";

export function ErrorMessage({ error }: { readonly error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <Box borderStyle="round" borderColor={theme.danger} paddingX={1} marginBottom={1}>
      <Text color={theme.danger}>✖ {message}</Text>
    </Box>
  );
}

export function SuccessMessage({ children }: { readonly children: string }) {
  return <Text color={theme.success}>✔ {children}</Text>;
}

/** Keyboard hints shown at the bottom of a screen. */
export function KeyHints({ hints }: { readonly hints: readonly string[] }) {
  return (
    <Box marginTop={1}>
      <Text color={theme.muted}>{hints.join("  ·  ")}</Text>
    </Box>
  );
}
