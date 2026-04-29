"use client";

import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { Badge } from "../../../components/badge";
import { DataTable } from "../../../components/data-table";
import { EmptyState } from "../../../components/empty";
import { apiFetch } from "../../../lib/api";

type AlertData = {
  rules: Record<string, unknown>;
  events: Array<{
    id: string;
    type: string;
    level: string;
    title: string;
    message: string;
    createdAt: string;
  }>;
};

export default function AlertsPage() {
  const [data, setData] = useState<AlertData | null>(null);
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);

  async function reload() {
    try {
      const result = await apiFetch<AlertData>("/api/alerts");
      setData(result);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
    }
  }

  useEffect(() => {
    reload();
  }, []);

  async function runOnce() {
    setRunning(true);
    try {
      await apiFetch("/api/alerts/run-once", { method: "POST" });
      await reload();
    } finally {
      setRunning(false);
    }
  }

  if (error) {
    return <EmptyState title="无法加载告警中心" description={error} />;
  }

  if (!data) {
    return <EmptyState title="正在加载告警中心" description="系统正在读取告警规则与历史事件。" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={runOnce} className="rounded-full bg-slate-950 px-4 py-2 text-sm text-white">
          {running ? "执行中..." : "立即执行一次告警"}
        </button>
      </div>
      {data.events.length === 0 ? (
        <EmptyState title="暂无告警事件" description="可以先在设置页配置规则，再执行一次告警扫描。" />
      ) : (
        <DataTable headers={["时间", "级别", "标题", "内容"]}>
          {data.events.map((event) => (
            <tr key={event.id} className="border-t border-slate-100">
              <td className="px-4 py-3 text-slate-500">{dayjs(event.createdAt).format("YYYY-MM-DD HH:mm:ss")}</td>
              <td className="px-4 py-3">
                <Badge text={event.level} tone={event.level === "critical" ? "danger" : "warning"} />
              </td>
              <td className="px-4 py-3 font-medium">{event.title}</td>
              <td className="px-4 py-3 text-slate-600">{event.message}</td>
            </tr>
          ))}
        </DataTable>
      )}
    </div>
  );
}
