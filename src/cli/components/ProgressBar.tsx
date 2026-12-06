import { Text } from "ink";
import { theme } from "../theme.js";

interface ProgressBarProps {
  readonly value: number;
  readonly total: number;
  readonly width?: number;
  readonly label?: string;
  /** Show "value/total" after the bar. */
  readonly showCount?: boolean;
}

export function ProgressBar({ value, total, width = 30, label, showCount = true }: ProgressBarProps) {
  const ratio = total > 0 ? Math.min(Math.max(value / total, 0), 1) : 0;
  const filled = Math.round(ratio * width);

  return (
    <Text>
      <Text color={theme.accent}>{"█".repeat(filled)}</Text>
      <Text color={theme.muted}>{"░".repeat(width - filled)}</Text>
      {showCount ? (
        <Text>
          {" "}
          {value}/{total}
        </Text>
      ) : null}
      {label ? <Text color={theme.muted}> {label}</Text> : null}
    </Text>
  );
}
