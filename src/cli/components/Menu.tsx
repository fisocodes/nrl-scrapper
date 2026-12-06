import { useState } from "react";
import { Box, Text, useInput } from "ink";
import { theme } from "../theme.js";

export interface MenuItem<Value> {
  readonly label: string;
  readonly description: string;
  readonly value: Value;
}

interface MenuProps<Value> {
  readonly items: readonly MenuItem<Value>[];
  readonly onSelect: (value: Value) => void;
  /** Index highlighted when the menu opens. */
  readonly initialIndex?: number;
}

/** A vertical list navigated with the arrow keys and confirmed with Enter. */
export function Menu<Value>({ items, onSelect, initialIndex = 0 }: MenuProps<Value>) {
  const [selected, setSelected] = useState(initialIndex);

  useInput((_input, key) => {
    if (key.upArrow) setSelected((index) => (index - 1 + items.length) % items.length);
    if (key.downArrow) setSelected((index) => (index + 1) % items.length);
    if (key.return) onSelect(items[selected]!.value);
  });

  return (
    <Box flexDirection="column">
      {items.map((item, index) => {
        const active = index === selected;
        return (
          <Box key={item.label}>
            <Box width={26}>
              <Text color={active ? theme.accent : undefined} bold={active}>
                {active ? "❯ " : "  "}
                {item.label}
              </Text>
            </Box>
            <Text color={theme.muted}>{item.description}</Text>
          </Box>
        );
      })}
    </Box>
  );
}
