import { Box, Text } from "ink";
import { theme } from "../theme.js";

export interface Column<Row> {
  readonly header: string;
  readonly value: (row: Row) => string;
  readonly align?: "left" | "right";
}

interface TableProps<Row> {
  readonly columns: readonly Column<Row>[];
  readonly rows: readonly Row[];
  /** Rows for which this returns true are shown in the success color. */
  readonly highlight?: (row: Row) => boolean;
}

function pad(text: string, width: number, align: "left" | "right"): string {
  return align === "right" ? text.padStart(width) : text.padEnd(width);
}

/** A plain text table with aligned columns. */
export function Table<Row>({ columns, rows, highlight }: TableProps<Row>) {
  const cells = rows.map((row) => columns.map((column) => column.value(row)));
  const widths = columns.map((column, i) =>
    Math.max(column.header.length, ...cells.map((rowCells) => rowCells[i]!.length)),
  );
  const line = (values: readonly string[]) =>
    values.map((value, i) => pad(value, widths[i]!, columns[i]!.align ?? "left")).join("  ");

  return (
    <Box flexDirection="column">
      <Text bold>{line(columns.map((column) => column.header))}</Text>
      <Text color={theme.border}>{widths.map((width) => "─".repeat(width)).join("  ")}</Text>
      {cells.map((rowCells, i) => (
        <Text key={i} color={highlight?.(rows[i]!) ? theme.success : undefined}>
          {line(rowCells)}
        </Text>
      ))}
    </Box>
  );
}
