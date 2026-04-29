"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MetricCard } from "../../../components/card";
import { ProfitTrendChart, RequestTrendChart } from "../../../components/chart-card";
import { EmptyState } from "../../../components/empty";
import { apiFetch } from "../../../lib/api";
import { formatCurrency, formatPercent } from "../../../lib/utils";
import { Summary, TrendPoint } from "../../../types";

export default function DashboardPage() {
  const [range, setRange] = useState<"1d" | "7d" | "30d">("7d");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setRange((params.get("range") ?? "7d") as "1d" | "7d" | "30d");
    }
  }, []);

  useEffect(() => {
    Promise.all([
      apiFetch<Summary>(`/api/dashboard/summary?range=${range}`),
      apiFetch<TrendPoint[]>(`/api/dashboard/trends?range=${range === "1d" ? "7d" : range}`)
    ])
      .then(([summaryData, trendData]) => {
        setSummary(summaryData);
        setTrends(trendData);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "加载失败"));
  }, [range]);

  const setupGuide = (
    <section className="rounded-[2rem] border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-orange-50 p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <div className="text-sm font-medium text-emerald-700">第一次接入看这里</div>
          <h2 className="mt-2 text-2xl font-semibold text-slate-950">3 步完成中转站接入</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            这个系统不会改你的 NewAPI 源码，也不会接管请求链路。你只需要提供一个只读数据库连接，然后在页面里确认一次表映射，就能开始看利润和风控数据。
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/settings" className="rounded-full bg-slate-950 px-4 py-2 text-sm text-white">
            立即开始接入
          </Link>
          <Link href="/settings" className="rounded-full bg-white px-4 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
            去配置数据库
          </Link>
        </div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
          <div className="text-xs font-semibold tracking-[0.25em] text-slate-400">STEP 1</div>
          <div className="mt-2 text-lg font-semibold text-slate-900">填只读数据库</div>
          <div className="mt-2 text-sm leading-6 text-slate-500">去“系统设置”填 Host、端口、库名、账号、密码，然后点“测试数据库连接”。</div>
        </div>
        <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
          <div className="text-xs font-semibold tracking-[0.25em] text-slate-400">STEP 2</div>
          <div className="mt-2 text-lg font-semibold text-slate-900">确认表映射</div>
          <div className="mt-2 text-sm leading-6 text-slate-500">系统会自动探测候选表。你只需要确认用户表、日志表、渠道表，以及几个关键字段。</div>
        </div>
        <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
          <div className="text-xs font-semibold tracking-[0.25em] text-slate-400">STEP 3</div>
          <div className="mt-2 text-lg font-semibold text-slate-900">填模型成本</div>
          <div className="mt-2 text-sm leading-6 text-slate-500">配置每个模型的成本倍率或 Token 单价，保存后仪表盘、用户利润、模型利润就会开始出数据。</div>
        </div>
      </div>
    </section>
  );

  if (error) {
    const isSetupError = error.includes("日志表映射") || error.includes("数据库连接") || error.includes("Internal Server Error");
    return (
      <div className="space-y-6">
        {setupGuide}
        <EmptyState
          title={isSetupError ? "还没有完成接入" : "暂时无法加载仪表盘"}
          description={
            isSetupError
              ? "当前站点还没完成数据库连接或表映射，所以还没有经营数据。请先去“系统设置”完成接入，再回来看利润、用户和渠道分析。"
              : error
          }
        />
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="space-y-6">
        {setupGuide}
        <EmptyState title="正在准备数据" description="如果这是第一次接入，请先去系统设置完成数据库连接、表映射和模型成本配置。" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {setupGuide}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <MetricCard title="请求数" value={String(summary.totalRequests)} hint="当前时间范围内的请求总量" />
        <MetricCard title="消耗额度" value={formatCurrency(summary.totalSpend)} hint="日志里记录的消耗额度合计" />
        <MetricCard title="估算收入" value={formatCurrency(summary.totalRevenue)} hint="第一版默认把消耗额度视作收入，可叠加收入倍率" />
        <MetricCard title="估算成本" value={formatCurrency(summary.totalCost)} hint="根据模型成本配置计算" />
        <MetricCard title="估算毛利" value={formatCurrency(summary.totalProfit)} hint="收入减去成本" />
        <MetricCard title="毛利率" value={formatPercent(summary.profitRate)} hint="毛利除以收入" />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <ProfitTrendChart data={trends} />
        <RequestTrendChart data={trends} />
      </div>
    </div>
  );
}
