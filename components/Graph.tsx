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
          <i className="text-blue-800">●</i> {unit}
        </small>
        {compare && (
          <small>
            <i className="text-amber-800">●</i> {compare}
          </small>
        )}
      </div>
      <div style={{ height: 170, width: "100%" }}>
        <ResponsiveContainer minWidth={1} minHeight={1}>
          <Chart data={data} margin={{ right: 10, left: -20 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#0758a5" stopOpacity=".36" />
                <stop offset="1" stopColor="#0758a5" stopOpacity=".02" />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="#d3dfec"
              vertical={false}
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#465b70", fontSize: 11 }}
              tickFormatter={(v) => (v.length > 12 ? v.slice(0, 10) + "…" : v)}
              minTickGap={10}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#465b70", fontSize: 11 }}
            />
            <Tooltip
              contentStyle={{
                background: "#ffffff",
                border: "1px solid #a1b7ca",
                borderRadius: 10,
              }}
              cursor={{ fill: "#edf4fb" }}
            />
            {type === "bar" ? (
              <Bar
                name={unit}
                dataKey="value"
                fill="#0758a5"
                maxBarSize={32}
                radius={[5, 5, 0, 0]}
              />
            ) : (
              <Area
                type="monotone"
                name={unit}
                dataKey="value"
                strokeWidth={2.4}
                stroke="#0758a5"
                fill={"url(#" + id + ")"}
              />
            )}
            {compare && (
              <Bar
                name={compare}
                dataKey="other"
                maxBarSize={32}
                radius={[5, 5, 0, 0]}
                fill="#a85600"
              />
            )}
          </Chart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
