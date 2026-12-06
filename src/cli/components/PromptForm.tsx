import { useState } from "react";
import { Box, Text } from "ink";
import { theme } from "../theme.js";
import { TextPrompt } from "./TextPrompt.js";

export interface PromptField<Name extends string> {
  readonly name: Name;
  readonly label: string;
  readonly defaultValue?: string;
  readonly validate?: (value: string) => string | undefined;
}

interface PromptFormProps<Name extends string> {
  readonly fields: readonly PromptField<Name>[];
  readonly onSubmit: (values: Record<Name, string>) => void;
  readonly onCancel?: () => void;
}

/** Asks for each field in turn and returns all the answers together. */
export function PromptForm<Name extends string>({ fields, onSubmit, onCancel }: PromptFormProps<Name>) {
  const [answers, setAnswers] = useState<Partial<Record<Name, string>>>({});
  const step = Object.keys(answers).length;
  const field = fields[step];

  const answer = (value: string) => {
    const next = { ...answers, [field!.name]: value };
    setAnswers(next);
    if (step + 1 === fields.length) onSubmit(next as Record<Name, string>);
  };

  return (
    <Box flexDirection="column">
      {fields.slice(0, step).map((done) => (
        <Text key={done.name}>
          <Text color={theme.success}>✔ </Text>
          <Text bold>{done.label}</Text>
          <Text color={theme.accent}> {answers[done.name]}</Text>
        </Text>
      ))}
      {field ? (
        <TextPrompt
          key={field.name}
          label={field.label}
          {...(field.defaultValue !== undefined ? { defaultValue: field.defaultValue } : {})}
          {...(field.validate ? { validate: field.validate } : {})}
          onSubmit={answer}
          {...(onCancel ? { onCancel } : {})}
        />
      ) : null}
    </Box>
  );
}

/** Validators shared by the forms. */
export const validators = {
  integer(min: number, max = Number.MAX_SAFE_INTEGER) {
    return (value: string) => {
      const number = Number(value);
      return Number.isInteger(number) && number >= min && number <= max
        ? undefined
        : `Enter a whole number between ${min} and ${max}.`;
    };
  },
  layers(value: string) {
    return parseLayers(value) ? undefined : 'Enter neurons per hidden layer, e.g. "8" or "8,4" (or "0" for none).';
  },
};

/** "8,4" → [8, 4]; "0" or "" → []. Returns undefined when the text is not valid. */
export function parseLayers(value: string): number[] | undefined {
  const trimmed = value.trim();
  if (trimmed === "" || trimmed === "0") return [];
  const layers = trimmed.split(",").map((part) => Number(part.trim()));
  return layers.every((units) => Number.isInteger(units) && units > 0) ? layers : undefined;
}
