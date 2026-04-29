"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart, Legend } from "recharts";
import { TrendPoint } from "../types";

export function ProfitTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-80 rounded-3xl border border-slate-200 bg-white p-4">
      <div className="mb-4 text-lg font-semibold">收入 / 成本 / 毛利趋势</div>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f766e" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#0f766e" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" />
          <YAxis />
          <Tooltip />
          <Legend />
          <Area type="monotone" dataKey="revenue" stroke="#0f766e" fill="url(#profitGradient)" />
          <Area type="monotone" dataKey="cost" stroke="#f97316" fill="transparent" />
          <Area type="monotone" dataKey="profit" stroke="#0f172a" fill="transparent" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RequestTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="h-80 rounded-3xl border border-slate-200 bg-white p-4">
      <div className="mb-4 text-lg font-semibold">请求量趋势</div>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" />
          <YAxis />
          <Tooltip />
          <Bar dataKey="requests" fill="#0f172a" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
