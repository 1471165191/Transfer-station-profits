"use client";

import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { Badge } from "../../../components/badge";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty";
import { apiFetch } from "../../../lib/api";
import { cn, formatCurrency, formatPercent } from "../../../lib/utils";

type UserRow = {
  userId: string;
  userName: string;
  requests: number;
  revenue: number;
  cost: number;
  profit: number;
  profitRate: number;
  lastRequestAt?: string;
  anomalies: string[];
};

export default function UsersPage() {
  const [range, setRange] = useState("7d");
  const [sort, setSortState] = useState("profit_asc");
  const [rows, setRows] = useState<UserRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setRange(params.get("range") ?? "7d");
      setSortState(params.get("sort") ?? "profit_asc");
    }
  }, []);

  useEffect(() => {
    apiFetch<UserRow[]>(`/api/users/profit?range=${range}&sort=${sort}`)
      .then((data) => {
        setRows(data);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载失败"));
  }, [range, sort]);

  function setSort(nextSort: string) {
    if (typeof window === "undefined") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    params.set("sort", nextSort);
    window.location.href = `/users?${params.toString()}`;
  }

  if (error) {
    return <EmptyState title="无法加载用户利润分析" description={error} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          ["revenue_desc", "按收入"],
          ["cost_desc", "按成本"],
          ["profit_asc", "按毛利升序"],
          ["requests_desc", "按请求数"]
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setSort(value)}
            className={cn("rounded-full px-4 py-2 text-sm", sort === value ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600")}
          >
            {label}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <EmptyState title="暂无用户数据" description="请先完成表映射，或确认所选时间范围内存在请求日志。" />
      ) : (
        <DataTable headers={["用户", "请求数", "收入", "成本", "毛利", "毛利率", "最近请求", "异常标签"]}>
          {rows.map((row) => (
            <tr key={row.userId} className={cn("border-t border-slate-100", row.profit < 0 && "bg-rose-50/80")}>
              <td className="px-4 py-3">
                <div className="font-medium text-slate-900">{row.userName || "-"}</div>
                <div className="text-xs text-slate-500">{row.userId}</div>
              </td>
              <td className="px-4 py-3">{row.requests}</td>
              <td className="px-4 py-3">{formatCurrency(row.revenue)}</td>
              <td className="px-4 py-3">{formatCurrency(row.cost)}</td>
              <td className="px-4 py-3 font-semibold">{formatCurrency(row.profit)}</td>
              <td className="px-4 py-3">{formatPercent(row.profitRate)}</td>
              <td className="px-4 py-3 text-slate-500">{row.lastRequestAt ? dayjs(row.lastRequestAt).format("MM-DD HH:mm") : "-"}</td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  {row.anomalies.length === 0 ? <Badge text="正常" tone="success" /> : null}
                  {row.anomalies.map((tag) => (
                    <Badge key={tag} text={tag} tone={tag === "profit_negative" ? "danger" : "warning"} />
                  ))}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
    </div>
  );
}
