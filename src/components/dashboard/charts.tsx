"use client";

import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { MonthlyPoint } from "@/types";

const tooltipStyle: React.CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: 12,
  fontSize: 12.5,
  color: "var(--fg)",
  boxShadow: "var(--shadow-md)",
  padding: "8px 12px",
};

const axisTick = { fontSize: 11.5, fill: "var(--muted)" };

function ChartEmpty({ height, label }: { height: number; label: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-bg text-muted"
      style={{ height }}
    >
      <BarChart3 className="h-6 w-6" />
      <p className="text-[12.5px] font-semibold">{label}</p>
    </div>
  );
}

/* ----------------------------------------------- revenue + appointment volume */

export function RevenueVolumeChart({ data, height = 288 }: { data: MonthlyPoint[]; height?: number }) {
  const hasData = (data || []).some((d) => d.appointments > 0 || d.revenue > 0);
  if (!hasData) return <ChartEmpty height={height} label="No consultation activity in the last 6 months yet" />;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-[11.5px] font-semibold text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> Revenue (BDT)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-accent/70" /> Appointments
        </span>
      </div>
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 6, right: 4, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="cs-revenue-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.32} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} dy={6} />
            <YAxis
              yAxisId="revenue"
              tickLine={false}
              axisLine={false}
              tick={axisTick}
              width={58}
              tickFormatter={(v: any) => `৳${Number(v) >= 1000 ? `${Math.round(Number(v) / 1000)}k` : v}`}
            />
            <YAxis
              yAxisId="volume"
              orientation="right"
              tickLine={false}
              axisLine={false}
              tick={axisTick}
              width={30}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ fill: "color-mix(in srgb, var(--primary) 7%, transparent)" }}
              formatter={((value: any, name: any) => {
                if (name === "revenue") return [formatCurrency(Number(value)), "Revenue"];
                return [String(value), "Appointments"];
              }) as any}
            />
            <Bar
              yAxisId="volume"
              dataKey="appointments"
              name="appointments"
              fill="color-mix(in srgb, var(--accent) 55%, transparent)"
              radius={[6, 6, 0, 0]}
              barSize={20}
            />
            <Area
              yAxisId="revenue"
              type="monotone"
              dataKey="revenue"
              name="revenue"
              stroke="var(--primary)"
              strokeWidth={2.5}
              fill="url(#cs-revenue-fill)"
              dot={{ r: 3, fill: "var(--primary)", strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ donuts */

export function DonutChart({
  data,
  centerLabel = "total",
  height = 210,
}: {
  data: { label: string; value: number; color: string }[];
  centerLabel?: string;
  height?: number;
}) {
  const rows = (data || []).filter((d) => d.value > 0);
  const total = rows.reduce((sum, d) => sum + d.value, 0);
  if (total === 0) return <ChartEmpty height={height} label="Nothing to chart yet" />;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-7">
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="label"
              innerRadius="63%"
              outerRadius="90%"
              paddingAngle={3}
              stroke="none"
            >
              {rows.map((row) => (
                <Cell key={row.label} fill={row.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={((value: any, name: any) => [String(value), name]) as any}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold leading-none text-fg">{total}</span>
          <span className="mt-1 text-[11px] font-semibold text-muted">{centerLabel}</span>
        </div>
      </div>
      <ul className="w-full flex-1 space-y-2.5">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-3 text-[13px]">
            <span className="inline-flex items-center gap-2 font-semibold text-fg">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: row.color }} />
              {row.label}
            </span>
            <span className="font-bold text-muted">
              {row.value}
              <span className="ml-1.5 text-[11.5px] font-semibold">
                ({Math.round((row.value / total) * 100)}%)
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const STATUS_COLORS: Record<string, string> = {
  Pending: "#f59e0b",
  Confirmed: "#10b981",
  "In-Progress": "#3b82f6",
  Completed: "#0ea5e9",
  Cancelled: "#f43f5e",
};

export function StatusDonutChart({ data }: { data: { status: string; count: number }[] }) {
  return (
    <DonutChart
      centerLabel="appointments"
      data={(data || []).map((row) => ({
        label: row.status,
        value: row.count,
        color: STATUS_COLORS[row.status] || "#94a3b8",
      }))}
    />
  );
}

/* --------------------------------------------------------- specialty volume */

export function SpecialtyBarChart({
  data,
}: {
  data: { department: string; appointments: number; revenue: number }[];
}) {
  const rows = (data || []).filter((d) => d.appointments > 0);
  if (rows.length === 0) return <ChartEmpty height={240} label="No paid consultations by specialty yet" />;

  return (
    <div style={{ width: "100%", height: Math.max(220, rows.length * 44 + 24) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 18, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" horizontal={false} />
          <XAxis type="number" tickLine={false} axisLine={false} tick={axisTick} allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="department"
            tickLine={false}
            axisLine={false}
            tick={{ ...axisTick, fontSize: 12, fontWeight: 600 }}
            width={132}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: "color-mix(in srgb, var(--primary) 7%, transparent)" }}
            formatter={((value: any, _name: any, item: any) => [
              `${value} appointments · ${formatCurrency(Number(item?.payload?.revenue ?? 0))} revenue`,
              item?.payload?.department || "Specialty",
            ]) as any}
          />
          <Bar dataKey="appointments" fill="var(--primary)" radius={[0, 8, 8, 0]} barSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
