/** Colors used across the terminal interface, in one place so the look stays consistent. */
export const theme = {
  accent: "cyan",
  success: "green",
  warning: "yellow",
  danger: "red",
  muted: "gray",
  border: "gray",
} as const;

export function formatPercent(value: number, decimals = 1): string {
  return `${(value * 100).toFixed(decimals)} %`;
}
