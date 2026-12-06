import type { ReactNode } from "react";
import { Box, Text } from "ink";
import { theme } from "../theme.js";

interface PanelProps {
  readonly title: string;
  readonly children: ReactNode;
  readonly color?: string;
}

/** A bordered section with a title. */
export function Panel({ title, children, color = theme.border }: PanelProps) {
  return (
    <Box flexDirection="column" borderStyle="round" borderColor={color} paddingX={1} marginBottom={1}>
      <Text bold color={color === theme.border ? undefined : color}>
        {title}
      </Text>
      <Box flexDirection="column" marginTop={1}>
        {children}
      </Box>
    </Box>
  );
}

interface FieldProps {
  readonly label: string;
  readonly children: ReactNode;
  readonly labelWidth?: number;
}

/** A "label: value" line. */
export function Field({ label, children, labelWidth = 22 }: FieldProps) {
  return (
    <Box>
      <Box width={labelWidth}>
        <Text color={theme.muted}>{label}</Text>
      </Box>
      <Text>{children}</Text>
    </Box>
  );
}
