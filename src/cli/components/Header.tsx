import { Box, Text } from "ink";
import { theme } from "../theme.js";

interface HeaderProps {
  readonly subtitle?: string;
}

export function Header({ subtitle }: HeaderProps) {
  return (
    <Box borderStyle="round" borderColor={theme.accent} paddingX={2} flexDirection="column" marginBottom={1}>
      <Text bold color={theme.accent}>
        NRL Match Classifier
      </Text>
      <Text color={theme.muted}>{subtitle ?? "Neural network trained on NRL match statistics"}</Text>
    </Box>
  );
}
