"use client";

import { useEffect, useState } from "react";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty";
import { apiFetch } from "../../../lib/api";
import { formatCurrency, formatPercent } from "../../../lib/utils";

type ModelRow = {
  modelName: string;
  requests: number;
  tokens: number;
  revenue: number;
  cost: number;
  profit: number;
  profitRate: number;
  suggestion: string;
};

export default function ModelsPage() {
  const [range, setRange] = useState("7d");
  const [rows, setRows] = useState<ModelRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setRange(params.get("range") ?? "7d");
    }
  }, []);

  useEffect(() => {
    apiFetch<ModelRow[]>(`/api/models/profit?range=${range}`)
      .then((data) => {
        setRows(data);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载失败"));
  }, [range]);

  if (error) {
    return <EmptyState title="无法加载模型利润分析" description={error} />;
  }

  return (
    <div>
      {rows.length === 0 ? (
        <EmptyState title="暂无模型数据" description="先配置映射与模型成本，模型利润分析才会更准确。" />
      ) : (
        <DataTable headers={["模型", "请求数", "Token 数", "收入", "成本", "毛利", "毛利率", "建议动作"]}>
          {rows.map((row) => (
            <tr key={row.modelName} className="border-t border-slate-100">
              <td className="px-4 py-3 font-medium">{row.modelName}</td>
              <td className="px-4 py-3">{row.requests}</td>
              <td className="px-4 py-3">{row.tokens || "-"}</td>
              <td className="px-4 py-3">{formatCurrency(row.revenue)}</td>
              <td className="px-4 py-3">{formatCurrency(row.cost)}</td>
              <td className="px-4 py-3">{formatCurrency(row.profit)}</td>
              <td className="px-4 py-3">{formatPercent(row.profitRate)}</td>
              <td className="px-4 py-3 text-slate-600">{row.suggestion}</td>
            </tr>
          ))}
        </DataTable>
      )}
    </div>
  );
}
