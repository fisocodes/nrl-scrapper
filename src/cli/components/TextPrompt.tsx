import { useState } from "react";
import { Box, Text, useInput } from "ink";
import { theme } from "../theme.js";

interface TextPromptProps {
  readonly label: string;
  /** Used when the user presses Enter without typing anything. */
  readonly defaultValue?: string;
  /** Returns an error message, or undefined when the value is valid. */
  readonly validate?: (value: string) => string | undefined;
  readonly onSubmit: (value: string) => void;
  readonly onCancel?: () => void;
}

/** A one-line text input. */
export function TextPrompt({ label, defaultValue, validate, onSubmit, onCancel }: TextPromptProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string>();

  useInput((input, key) => {
    if (key.escape) {
      onCancel?.();
      return;
    }
    if (key.return) {
      const submitted = value.trim() === "" ? (defaultValue ?? "") : value.trim();
      const problem = validate?.(submitted);
      if (problem) {
        setError(problem);
        return;
      }
      onSubmit(submitted);
      return;
    }
    if (key.backspace || key.delete) {
      setValue((current) => current.slice(0, -1));
      return;
    }
    if (input && !key.ctrl && !key.meta) {
      setValue((current) => current + input);
      setError(undefined);
    }
  });

  return (
    <Box flexDirection="column">
      <Text>
        <Text color={theme.accent}>? </Text>
        <Text bold>{label}</Text>
        {defaultValue ? <Text color={theme.muted}> ({defaultValue})</Text> : null}
        <Text> {value}</Text>
        <Text color={theme.accent}>█</Text>
      </Text>
      {error ? <Text color={theme.danger}>  {error}</Text> : null}
    </Box>
  );
}
