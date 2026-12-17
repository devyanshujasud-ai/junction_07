"use client";
import {
  ResponsiveContainer,
  AreaChart,
  BarChart,
  Area,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { useId } from "react";
export default function Graph({
  title,
  data,
  type = "area",
  unit = "Spaces",
  compare,
}: {
  title: string;
  data: { name: string; value: number; other?: number }[];
  type?: string;
  unit?: string;
  compare?: string;
}) {
  const id = useId().replace(/:/g, "");
  const Chart = type === "bar" ? BarChart : AreaChart;
  return (
    <section className="blockPanel graph">
      <h3>{title}</h3>
      <div className="row my-3">
        <small>
          <i className="text-cyan-400">●</i> {unit}
        </small>
        {compare && (
          <small>
            <i className="text-amber-400">●</i> {compare}
          </small>
        )}
      </div>
      <div style={{ height: 170, width: "100%" }}>
        <ResponsiveContainer minWidth={1} minHeight={1}>
          <Chart data={data} margin={{ right: 10, left: -20 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#22d3ee" stopOpacity=".36" />
                <stop offset="1" stopColor="#22d3ee" stopOpacity=".02" />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="#25364b"
              vertical={false}
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              tickFormatter={(v) => (v.length > 12 ? v.slice(0, 10) + "…" : v)}
              minTickGap={10}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
            />
            <Tooltip
              contentStyle={{
                background: "#101d2e",
                border: "1px solid #304158",
                borderRadius: 10,
              }}
              cursor={{ fill: "#203246" }}
            />
            {type === "bar" ? (
              <Bar
                name={unit}
                dataKey="value"
                fill="#22d3ee"
                maxBarSize={32}
                radius={[5, 5, 0, 0]}
              />
            ) : (
              <Area
                type="monotone"
                name={unit}
                dataKey="value"
                strokeWidth={2.4}
                stroke="#22d3ee"
                fill={"url(#" + id + ")"}
              />
            )}
            {compare && (
              <Bar
                name={compare}
                dataKey="other"
                maxBarSize={32}
                radius={[5, 5, 0, 0]}
                fill="#F59E0B"
              />
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
