import { Text, useAnimation } from "ink";
import { theme } from "../theme.js";

const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

interface SpinnerProps {
  readonly label: string;
}

export function Spinner({ label }: SpinnerProps) {
  const { frame } = useAnimation({ interval: 80 });
  return (
    <Text>
      <Text color={theme.accent}>{FRAMES[frame % FRAMES.length]}</Text> {label}
    </Text>
  );
}
