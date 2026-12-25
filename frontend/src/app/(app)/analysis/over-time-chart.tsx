"use client";

import { Bar, BarChart, ReferenceLine, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";
import { HIGHEST_COLUMN } from "@/spendings/column-heights";

export type Column = {
  /** The first day that counts, such as "2026-12-20". */
  start: string;
  date: string;
  /** For the axis. */
  shortDate: string;
  amount: string;
  /** From 0 to 1000. */
  height: number;
};

/** The texts come from the columns, so there is nothing to configure. */
const CONFIG = {} satisfies ChartConfig;

/** Draws the columns. Screen readers get a table instead, so they skip this. */
export function OverTimeChart({ columns }: { columns: Column[] }) {
  const highest = columns.find(({ height }) => height === HIGHEST_COLUMN);
  const shortDates = new Map(
    columns.map(({ start, shortDate }) => [start, shortDate]),
  );

  return (
    <ChartContainer
      aria-hidden
      config={CONFIG}
      // Only a tap shows an amount. Recharts would also show one while someone scrolls past, and leave it open.
      onTouchMoveCapture={(event) => event.stopPropagation()}
      // The first date can be wider than its column, and then uses the margin of the page.
      className="aspect-auto h-52 w-full [&_.recharts-surface]:overflow-visible"
    >
      <BarChart
        data={columns}
        accessibilityLayer={false}
        // Room for the amount above the line.
        margin={{ top: 20, right: 0, bottom: 0, left: 4 }}
        barCategoryGap="15%"
      >
        <XAxis
          dataKey="start"
          tickFormatter={(start: string) => shortDates.get(start) ?? ""}
          tickLine={false}
          axisLine={{ stroke: "var(--color-border)" }}
          interval="equidistantPreserveStart"
          minTickGap={12}
        />
        <YAxis hide domain={[0, HIGHEST_COLUMN]} />
        <ChartTooltip isAnimationActive={false} content={ColumnTooltip} />
        <Bar
          dataKey="height"
          fill="var(--color-primary)"
          radius={[2, 2, 0, 0]}
          maxBarSize={48}
          // Keeps the smallest amounts visible, but not those of 0.
          minPointSize={(height) => (height ? 2 : 0)}
          isAnimationActive={false}
        />
        {highest && (
          <ReferenceLine
            y={HIGHEST_COLUMN}
            stroke="var(--color-muted-foreground)"
            strokeDasharray="4 4"
            label={{
              value: highest.amount,
              position: "insideBottomLeft",
              offset: 6,
              className: "fill-foreground font-medium tabular-nums",
            }}
          />
        )}
      </BarChart>
    </ChartContainer>
  );
}

/** Not the one of shadcn/ui, because that shows the height, which means nothing to people. */
function ColumnTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly { payload?: Column }[];
}) {
  const column = payload?.[0]?.payload;
  if (!active || !column) {
    return null;
  }
  return (
    <div className="rounded-lg border bg-background px-2.5 py-1.5 text-sm shadow-xl">
      <p className="text-muted-foreground">{column.date}</p>
      <p className="font-medium tabular-nums">{column.amount}</p>
    </div>
  );
}
