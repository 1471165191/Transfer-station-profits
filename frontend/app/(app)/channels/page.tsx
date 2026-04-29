"use client";

import { useEffect, useState } from "react";
import { Badge } from "../../../components/badge";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty";
import { apiFetch } from "../../../lib/api";
import { formatPercent } from "../../../lib/utils";

type ChannelRow = {
  channelId: string;
  channelName: string;
  channelType: string;
  requests: number;
  successCount: number;
  failureCount: number;
  failureRate: number;
  avgLatencyMs?: number | null;
  lastError?: string | null;
  healthStatus: string;
};

export default function ChannelsPage() {
  const [range, setRange] = useState("7d");
  const [rows, setRows] = useState<ChannelRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setRange(params.get("range") ?? "7d");
    }
  }, []);

  useEffect(() => {
    apiFetch<ChannelRow[]>(`/api/channels/health?range=${range}`)
      .then((data) => {
        setRows(data);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载失败"));
  }, [range]);

  if (error) {
    return <EmptyState title="无法加载渠道健康" description={error} />;
  }

  return (
    <div>
      {rows.length === 0 ? (
        <EmptyState title="暂无渠道数据" description="如果日志中包含渠道字段，映射后这里会显示健康状态。" />
      ) : (
        <DataTable headers={["渠道", "类型", "请求数", "成功", "失败", "失败率", "平均延迟", "最后错误", "状态"]}>
          {rows.map((row) => (
            <tr key={row.channelId} className="border-t border-slate-100">
              <td className="px-4 py-3">
                <div className="font-medium">{row.channelName || "-"}</div>
                <div className="text-xs text-slate-500">{row.channelId}</div>
              </td>
              <td className="px-4 py-3">{row.channelType || "-"}</td>
              <td className="px-4 py-3">{row.requests}</td>
              <td className="px-4 py-3">{row.successCount}</td>
              <td className="px-4 py-3">{row.failureCount}</td>
              <td className="px-4 py-3">{formatPercent(row.failureRate)}</td>
              <td className="px-4 py-3">{row.avgLatencyMs ? `${row.avgLatencyMs.toFixed(0)} ms` : "-"}</td>
              <td className="max-w-xs truncate px-4 py-3 text-slate-500">{row.lastError || "-"}</td>
              <td className="px-4 py-3">
                <Badge
                  text={row.healthStatus}
                  tone={row.healthStatus === "正常" ? "success" : row.healthStatus === "警告" ? "warning" : "danger"}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      )}
    </div>
  );
}
