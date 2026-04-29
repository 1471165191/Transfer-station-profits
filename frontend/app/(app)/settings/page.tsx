"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../../lib/api";
import { EmptyState } from "../../../components/empty";

type SchemaColumn = {
  name: string;
  dataType: string;
};

type SchemaData = {
  tables: Array<{ name: string; columns: SchemaColumn[] }>;
  candidates: Record<string, string[]>;
};

type NewApiConnectionSummary = {
  dbType: "mysql" | "sqlite";
  host?: string;
  port?: number;
  user?: string;
  database?: string;
  sqlitePath?: string;
  configured: boolean;
  hasPassword: boolean;
};

type ModelCostRow = {
  modelName: string;
  costMode: "ratio" | "token";
  costRatio?: number | null;
  inputCostPer1m?: number | null;
  outputCostPer1m?: number | null;
  currency: string;
};

const EMPTY_SCHEMA: SchemaData = {
  tables: [],
  candidates: { userTables: [], tokenTables: [], logTables: [], channelTables: [], orderTables: [] }
};

const DEFAULT_MODEL_COSTS = JSON.stringify(
  [
    { modelName: "gpt-4o", costMode: "ratio", costRatio: 0.7, currency: "CNY" },
    { modelName: "claude-3-5-sonnet", costMode: "ratio", costRatio: 0.8, currency: "CNY" }
  ],
  null,
  2
);

function parseMysqlConnectionString(input: string) {
  try {
    const normalized = input.startsWith("mysql://") ? input : `mysql://${input}`;
    const url = new URL(normalized);
    return {
      host: url.hostname,
      port: url.port || "3306",
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, "")
    };
  } catch {
    return null;
  }
}

function pickField(columns: string[], candidates: string[]) {
  const lowered = columns.map((item) => item.toLowerCase());

  for (const candidate of candidates) {
    const exactIndex = lowered.findIndex((item) => item === candidate);
    if (exactIndex >= 0) {
      return columns[exactIndex];
    }
  }

  for (const candidate of candidates) {
    const includesIndex = lowered.findIndex((item) => item.includes(candidate));
    if (includesIndex >= 0) {
      return columns[includesIndex];
    }
  }

  return "";
}

function autoDetectMapping(schema: SchemaData) {
  const tableMap = new Map(schema.tables.map((table) => [table.name, table.columns.map((column) => column.name)]));

  const userTable = schema.candidates.userTables[0] ?? "";
  const logTable = schema.candidates.logTables[0] ?? "";
  const channelTable = schema.candidates.channelTables[0] ?? "";

  const userColumns = tableMap.get(userTable) ?? [];
  const logColumns = tableMap.get(logTable) ?? [];
  const channelColumns = tableMap.get(channelTable) ?? [];

  return {
    userTable,
    userIdField: pickField(userColumns, ["id", "user_id", "userid"]),
    userNameField: pickField(userColumns, ["username", "name", "nickname", "email"]),
    userBalanceField: pickField(userColumns, ["quota", "balance", "remain_quota", "used_quota"]),
    userCreatedAtField: pickField(userColumns, ["created_at", "create_time", "createdat"]),
    logTable,
    logUserIdField: pickField(logColumns, ["user_id", "userid", "uid"]),
    logModelField: pickField(logColumns, ["model_name", "model", "model_id"]),
    logSpendField: pickField(logColumns, ["quota", "consume_quota", "used_quota", "amount", "price"]),
    logTokenCountField: pickField(logColumns, ["token_count", "tokens", "total_tokens"]),
    logInputTokensField: pickField(logColumns, ["prompt_tokens", "input_tokens"]),
    logOutputTokensField: pickField(logColumns, ["completion_tokens", "output_tokens"]),
    logCreatedAtField: pickField(logColumns, ["created_at", "createdat", "create_time", "timestamp"]),
    logChannelIdField: pickField(logColumns, ["channel_id", "channelid"]),
    logErrorField: pickField(logColumns, ["error", "error_msg", "message"]),
    logStatusCodeField: pickField(logColumns, ["status_code", "code"]),
    logSuccessField: pickField(logColumns, ["success", "is_success"]),
    logResponseTimeField: pickField(logColumns, ["response_time", "latency", "use_time", "duration"]),
    channelTable,
    channelIdField: pickField(channelColumns, ["id", "channel_id"]),
    channelNameField: pickField(channelColumns, ["name", "channel_name"]),
    channelTypeField: pickField(channelColumns, ["type", "channel_type"])
  };
}

export default function SettingsPage() {
  const [schema, setSchema] = useState<SchemaData | null>(null);
  const [connection, setConnection] = useState({
    dbType: "mysql" as "mysql" | "sqlite",
    host: "",
    port: "3306",
    user: "",
    password: "",
    database: "",
    sqlitePath: ""
  });
  const [connectionString, setConnectionString] = useState("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<Record<string, string | number>>({});
  const [rules, setRules] = useState<Record<string, string | number | boolean>>({});
  const [modelCostsText, setModelCostsText] = useState(DEFAULT_MODEL_COSTS);
  const [status, setStatus] = useState("");
  const [showAdvancedConnection, setShowAdvancedConnection] = useState(false);
  const [showManualMapping, setShowManualMapping] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  useEffect(() => {
    Promise.all([
      apiFetch<NewApiConnectionSummary>("/api/settings/newapi-connection"),
      apiFetch<Record<string, string>>("/api/settings/mapping"),
      apiFetch<Record<string, string | number>>("/api/settings/general"),
      apiFetch<{ rules: Record<string, string | number | boolean> }>("/api/alerts"),
      apiFetch<ModelCostRow[]>("/api/settings/model-costs")
    ])
      .then(async ([connectionData, mappingData, generalData, alertData, modelCostData]) => {
        const nextConnection = {
          dbType: connectionData.dbType,
          host: connectionData.host ?? "",
          port: String(connectionData.port ?? 3306),
          user: connectionData.user ?? "",
          password: "",
          database: connectionData.database ?? "",
          sqlitePath: connectionData.sqlitePath ?? ""
        };

        setConnection(nextConnection);
        if (nextConnection.host && nextConnection.user && nextConnection.database) {
          setConnectionString(`mysql://${nextConnection.user}:******@${nextConnection.host}:${nextConnection.port}/${nextConnection.database}`);
        }

        setMapping(mappingData);
        setGeneral(generalData);
        setRules(alertData.rules);
        setModelCostsText(modelCostData.length > 0 ? JSON.stringify(modelCostData, null, 2) : DEFAULT_MODEL_COSTS);

        if (connectionData.configured) {
          try {
            const schemaData = await apiFetch<SchemaData>("/api/newapi/schema");
            setSchema(schemaData);
            setStep(2);
          } catch {
            setSchema(EMPTY_SCHEMA);
          }
        } else {
          setSchema(EMPTY_SCHEMA);
        }
      })
      .catch((error) => {
        setStatus(error instanceof Error ? error.message : "加载失败");
        setSchema(EMPTY_SCHEMA);
      });
  }, []);

  const connectionReady = useMemo(() => Boolean(connection.host && connection.user && connection.database), [connection]);

  async function saveConnection() {
    const result = await apiFetch<NewApiConnectionSummary>("/api/settings/newapi-connection", {
      method: "POST",
      body: JSON.stringify({
        dbType: connection.dbType,
        host: connection.host,
        port: Number(connection.port),
        user: connection.user,
        password: connection.password,
        database: connection.database,
        sqlitePath: connection.sqlitePath
      })
    });

    setConnection((prev) => ({ ...prev, password: "" }));
    setStatus("数据库连接已保存");

    if (result.configured) {
      setStep(2);
    }
  }

  async function testDb() {
    await apiFetch("/api/settings/test-db", { method: "POST" });
    setStatus("数据库连接成功，可以继续下一步");
  }

  async function runAutoDetect() {
    const schemaData = await apiFetch<SchemaData>("/api/newapi/schema");
    setSchema(schemaData);
    const guessed = autoDetectMapping(schemaData);
    setMapping((prev) => ({ ...guessed, ...prev }));
    setStatus("系统已经帮你自动识别了一批表和字段，你只需要检查一下对不对");
    setStep(2);
  }

  async function saveMapping() {
    await apiFetch("/api/settings/mapping", {
      method: "POST",
      body: JSON.stringify(mapping)
    });
    setStatus("表映射已保存，可以继续配置模型成本");
    setStep(3);
  }

  async function saveModelCosts() {
    const payload = JSON.parse(modelCostsText) as ModelCostRow[];
    await apiFetch("/api/settings/model-costs", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    setStatus("模型成本已保存，回仪表盘就能开始看利润数据");
  }

  async function saveGeneral() {
    await apiFetch("/api/settings/general", {
      method: "POST",
      body: JSON.stringify(general)
    });
    setStatus("通用设置已保存");
  }

  async function saveRules() {
    await apiFetch("/api/alerts/rules", {
      method: "POST",
      body: JSON.stringify(rules)
    });
    setStatus("告警规则已保存");
  }

  async function testTelegram() {
    await apiFetch("/api/alerts/test-telegram", { method: "POST" });
    setStatus("Telegram 测试消息已发送");
  }

  function applyConnectionString() {
    const parsed = parseMysqlConnectionString(connectionString);
    if (!parsed) {
      setStatus("连接串格式不对，请粘贴 mysql://user:password@host:3306/dbname");
      return;
    }
    setConnection((prev) => ({
      ...prev,
      host: parsed.host,
      port: parsed.port,
      user: parsed.user,
      password: parsed.password,
      database: parsed.database
    }));
    setStatus("连接串已拆分完成，点“测试数据库连接”即可");
  }

  function renderField(key: string, label: string) {
    return (
      <label key={key} className="space-y-2">
        <div className="text-sm font-medium text-slate-700">{label}</div>
        <input
          value={mapping[key] ?? ""}
          onChange={(event) => setMapping((prev) => ({ ...prev, [key]: event.target.value }))}
          className="w-full rounded-2xl border border-slate-200 px-4 py-3"
          placeholder={label}
        />
      </label>
    );
  }

  if (!schema) {
    return <EmptyState title="正在加载接入向导" description={status || "系统正在准备接入页面。"} />;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-orange-50 p-6">
        <div className="text-sm font-medium text-emerald-700">最简单的接入方式</div>
        <h1 className="mt-2 text-2xl font-semibold text-slate-950">站主只需要 1 条连接串，系统自动识别</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          如果你是和中转站站主合作，最省事的方式就是让对方给你一个 MySQL 只读连接串。你把它粘贴到下面，点测试，然后点一键识别。不要一开始就让别人理解什么是表映射。
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["第 1 步", "粘贴数据库连接串", "例如 mysql://newapi_ro:password@127.0.0.1:3306/newapi"],
            ["第 2 步", "点一键识别", "系统自动猜用户表、日志表、渠道表和关键字段"],
            ["第 3 步", "检查一下就完成", "只有自动猜错时，才需要手动改少数字段"]
          ].map(([stepTitle, title, desc]) => (
            <div key={title} className="rounded-3xl bg-white p-5 ring-1 ring-slate-200">
              <div className="text-xs font-semibold tracking-[0.25em] text-slate-400">{stepTitle}</div>
              <div className="mt-2 text-lg font-semibold text-slate-900">{title}</div>
              <div className="mt-2 text-sm leading-6 text-slate-500">{desc}</div>
            </div>
          ))}
        </div>
      </section>

      {status ? <div className="rounded-2xl bg-slate-950 px-4 py-3 text-sm text-white">{status}</div> : null}

      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-lg font-semibold">快速接入</div>
            <div className="mt-1 text-sm text-slate-500">推荐直接粘贴一整条 MySQL 连接串，系统自动拆分。</div>
          </div>
          <div className="flex gap-3">
            <button onClick={applyConnectionString} className="rounded-full bg-slate-950 px-4 py-2 text-sm text-white">
              解析连接串
            </button>
            <button onClick={testDb} className="rounded-full bg-emerald-600 px-4 py-2 text-sm text-white">
              测试数据库连接
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-2">
          <div className="text-sm font-medium text-slate-700">把站主给你的连接串直接粘贴到这里</div>
          <textarea
            value={connectionString}
            onChange={(event) => setConnectionString(event.target.value)}
            className="min-h-[120px] w-full rounded-3xl border border-slate-200 bg-slate-950 p-4 font-mono text-sm text-emerald-200"
            placeholder="mysql://newapi_ro:password@127.0.0.1:3306/newapi"
          />
          <div className="text-xs text-slate-500">如果对方只会给你连接串，这里就是最简单的输入方式。</div>
        </div>

        <div className="mt-6">
          <button
            onClick={() => setShowAdvancedConnection((value) => !value)}
            className="text-sm font-medium text-slate-700 underline underline-offset-4"
          >
            {showAdvancedConnection ? "收起高级填写" : "如果没有连接串，点这里手动填写"}
          </button>
        </div>

        {showAdvancedConnection ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {[
              ["host", "数据库地址", "例如 127.0.0.1 或 db.example.com"],
              ["port", "端口", "默认 3306"],
              ["user", "只读账号", "例如 newapi_ro"],
              ["password", "只读密码", "请输入只读密码"],
              ["database", "数据库名", "例如 newapi"]
            ].map(([key, label, placeholder]) => (
              <label key={key} className="space-y-2">
                <div className="text-sm font-medium text-slate-700">{label}</div>
                <input
                  type={key === "password" ? "password" : "text"}
                  value={connection[key as keyof typeof connection] as string}
                  onChange={(event) => setConnection((prev) => ({ ...prev, [key]: event.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3"
                  placeholder={placeholder}
                />
              </label>
            ))}
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          <button onClick={saveConnection} className="rounded-full bg-slate-950 px-4 py-2 text-sm text-white" disabled={!connectionReady}>
            保存连接
          </button>
          <button onClick={runAutoDetect} className="rounded-full bg-orange-500 px-4 py-2 text-sm text-white" disabled={!connectionReady}>
            一键识别表和字段
          </button>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-lg font-semibold">自动识别结果</div>
            <div className="mt-1 text-sm text-slate-500">先让系统自动猜；只有猜得不对时，才点开手动修改。</div>
          </div>
          <button onClick={saveMapping} className="rounded-full bg-slate-950 px-4 py-2 text-sm text-white">
            保存识别结果
          </button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl bg-slate-50 p-4">
            <div className="text-xs text-slate-400">用户表</div>
            <div className="mt-2 text-base font-semibold text-slate-900">{mapping.userTable || "还没识别"}</div>
            <div className="mt-2 text-sm text-slate-500">用户 ID：{mapping.userIdField || "-"}</div>
            <div className="mt-1 text-sm text-slate-500">用户名：{mapping.userNameField || "-"}</div>
          </div>
          <div className="rounded-3xl bg-slate-50 p-4">
            <div className="text-xs text-slate-400">日志表</div>
            <div className="mt-2 text-base font-semibold text-slate-900">{mapping.logTable || "还没识别"}</div>
            <div className="mt-2 text-sm text-slate-500">用户 ID：{mapping.logUserIdField || "-"}</div>
            <div className="mt-1 text-sm text-slate-500">模型：{mapping.logModelField || "-"}</div>
            <div className="mt-1 text-sm text-slate-500">消耗：{mapping.logSpendField || "-"}</div>
          </div>
          <div className="rounded-3xl bg-slate-50 p-4">
            <div className="text-xs text-slate-400">渠道表</div>
            <div className="mt-2 text-base font-semibold text-slate-900">{mapping.channelTable || "还没识别"}</div>
            <div className="mt-2 text-sm text-slate-500">渠道 ID：{mapping.channelIdField || "-"}</div>
            <div className="mt-1 text-sm text-slate-500">渠道名称：{mapping.channelNameField || "-"}</div>
          </div>
        </div>

        <div className="mt-6">
          <button
            onClick={() => setShowManualMapping((value) => !value)}
            className="text-sm font-medium text-slate-700 underline underline-offset-4"
          >
            {showManualMapping ? "收起手动修改" : "如果识别错了，点这里手动修改"}
          </button>
        </div>

        {showManualMapping ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {[
              ["userTable", "用户表"],
              ["userIdField", "用户 ID 字段"],
              ["userNameField", "用户名字段"],
              ["userBalanceField", "余额/额度字段"],
              ["userCreatedAtField", "用户创建时间字段"],
              ["logTable", "日志表"],
              ["logUserIdField", "日志用户 ID 字段"],
              ["logModelField", "模型字段"],
              ["logSpendField", "消耗额度字段"],
              ["logTokenCountField", "Token 数字段"],
              ["logInputTokensField", "输入 Token 字段"],
              ["logOutputTokensField", "输出 Token 字段"],
              ["logCreatedAtField", "创建时间字段"],
              ["logChannelIdField", "渠道 ID 字段"],
              ["logErrorField", "错误字段"],
              ["logStatusCodeField", "状态码字段"],
              ["logSuccessField", "成功字段"],
              ["logResponseTimeField", "耗时字段"],
              ["channelTable", "渠道表"],
              ["channelIdField", "渠道 ID 字段"],
              ["channelNameField", "渠道名称字段"],
              ["channelTypeField", "渠道类型字段"]
            ].map(([key, label]) => renderField(key, label))}
          </div>
        ) : null}
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-lg font-semibold">模型成本</div>
            <div className="mt-1 text-sm text-slate-500">第一次接入只需要配最常用的几个模型，不需要一次全填完。</div>
          </div>
          <button onClick={saveModelCosts} className="rounded-full bg-slate-950 px-4 py-2 text-sm text-white">
            保存模型成本
          </button>
        </div>
        <textarea
          value={modelCostsText}
          onChange={(event) => setModelCostsText(event.target.value)}
          className="mt-6 min-h-[220px] w-full rounded-3xl border border-slate-200 bg-slate-950 p-4 font-mono text-sm text-emerald-200"
        />
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-lg font-semibold">高级设置</div>
            <div className="mt-1 text-sm text-slate-500">这部分不是第一次接入必须项，可以后面再改。</div>
          </div>
          <div className="flex gap-3">
            <button onClick={saveGeneral} className="rounded-full bg-orange-500 px-4 py-2 text-sm text-white">
              保存通用设置
            </button>
            <button onClick={saveRules} className="rounded-full bg-slate-950 px-4 py-2 text-sm text-white">
              保存告警规则
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="text-sm font-semibold text-slate-800">通用设置</div>
            {[
              ["revenueMultiplier", "收入倍率"],
              ["costCurrency", "成本货币"],
              ["profitRateAlertThreshold", "毛利率阈值"],
              ["abnormalSpendMultiplier", "异常消耗倍数"],
              ["newUserHighSpendThreshold", "新用户高消耗阈值"],
              ["channelFailureRateThreshold", "渠道失败率阈值"],
              ["modelProfitRateThreshold", "模型毛利率阈值"]
            ].map(([key, label]) => (
              <label key={key} className="block space-y-2">
                <div className="text-sm font-medium text-slate-700">{label}</div>
                <input
                  value={String(general[key] ?? "")}
                  onChange={(event) => setGeneral((prev) => ({ ...prev, [key]: event.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3"
                  placeholder={label}
                />
              </label>
            ))}
          </div>
          <div className="space-y-4">
            <div className="text-sm font-semibold text-slate-800">告警规则</div>
            {[
              ["enableNegativeProfitAlert", "开启亏损用户告警"],
              ["singleUserSpendThreshold", "单用户消耗阈值"],
              ["spendSpikeMultiplier", "爆量倍数"],
              ["channelFailureRateThreshold", "渠道失败率阈值"],
              ["modelProfitRateThreshold", "模型毛利率阈值"]
            ].map(([key, label]) => (
              <label key={key} className="block space-y-2">
                <div className="text-sm font-medium text-slate-700">{label}</div>
                <input
                  value={String(rules[key] ?? "")}
                  onChange={(event) => setRules((prev) => ({ ...prev, [key]: event.target.value }))}
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3"
                  placeholder={label}
                />
              </label>
            ))}
            <button onClick={testTelegram} className="rounded-full bg-slate-950 px-4 py-2 text-sm text-white">
              测试 Telegram
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
