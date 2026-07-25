import { useCallback, useEffect, useState } from "react";
import {
  getLatestTelemetry,
  getSessions,
  sendCommand,
  STAGE_LABELS,
  type LatestTelemetry,
  type DeviceSession,
} from "@/api/device";
import { Activity, Wind, Moon, AlertTriangle, Mic2, History } from "lucide-react";

const DEVICE_ID = "t5ai-sleep-box-001";

function MetricCard({
  label,
  value,
  unit,
  icon: Icon,
  alert,
}: {
  label: string;
  value: string | number;
  unit?: string;
  icon: React.ElementType;
  alert?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-cream p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2 text-ink/60">
        <Icon className="h-5 w-5" />
        <span className="text-sm font-medium">{label}</span>
      </div>
      <div className={`font-display text-3xl font-semibold ${alert ? "text-rose-600" : "text-ink"}`}>
        {value}
        {unit && <span className="ml-1 text-base font-normal text-ink/50">{unit}</span>}
      </div>
    </div>
  );
}

function StageBar({ minutes }: { minutes: Record<string, number> }) {
  const total = Object.values(minutes).reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="h-4 w-full overflow-hidden rounded-full bg-ink/10">
      {Object.entries(minutes).map(([stage, min]) => {
        const pct = (min / total) * 100;
        const color =
          stage === "wake" ? "bg-rose-500" : stage === "rem" ? "bg-violet-500" : stage === "light" ? "bg-sky-500" : "bg-indigo-600";
        return (
          <div
            key={stage}
            className={`${color} float-left h-full`}
            style={{ width: `${pct}%` }}
          />
        );
      })}
    </div>
  );
}

export default function SleepBox() {
  const [telemetry, setTelemetry] = useState<LatestTelemetry | null>(null);
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [commandMsg, setCommandMsg] = useState<string>("");

  const refresh = useCallback(async () => {
    try {
      const [latestTelemetry, sessionList] = await Promise.all([
        getLatestTelemetry(DEVICE_ID),
        getSessions(DEVICE_ID),
      ]);
      setTelemetry(latestTelemetry);
      setSessions(sessionList);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "控制台数据加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(id);
  }, [refresh]);

  async function issueCommand(cmd: Parameters<typeof sendCommand>[0]) {
    try {
      await sendCommand(cmd);
      setCommandMsg("指令已下发，设备将在下次轮询时执行。");
    } catch (error) {
      setCommandMsg(error instanceof Error ? error.message : "指令下发失败");
    }
    window.setTimeout(() => setCommandMsg(""), 3000);
  }

  const latestSession = sessions[0];

  return (
    <main className="min-h-screen bg-cream pb-20 pt-24">
      <div className="container">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-semibold text-ink">睡眠盒子控制台</h1>
            <p className="mt-1 text-ink/60">T5AI-CORE 多传感器睡眠监测系统</p>
          </div>
          <div className="text-right text-sm text-ink/50">
            <div>设备 ID</div>
            <div className="font-medium text-ink">{DEVICE_ID}</div>
          </div>
        </div>

        {loading ? (
          <div className="py-20 text-center text-ink/60">加载中...</div>
        ) : (
          <>
            {loadError && (
              <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <span>{loadError}</span>
              </div>
            )}
            <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label="当前分期"
                value={telemetry ? STAGE_LABELS[telemetry.sleepStage] : "--"}
                icon={Moon}
                alert={telemetry?.sleepStage === 0}
              />
              <MetricCard
                label="呼吸频率"
                value={telemetry ? telemetry.respirationRate.toFixed(1) : "--"}
                unit="次/分"
                icon={Wind}
              />
              <MetricCard
                label="AHI 指数"
                value={telemetry ? telemetry.ahiIndex.toFixed(1) : "--"}
                unit="次/小时"
                icon={Activity}
                alert={(telemetry?.ahiIndex ?? 0) > 5}
              />
              <MetricCard
                label="BRV 评分"
                value={telemetry ? telemetry.brvScore.toFixed(0) : "--"}
                unit="/100"
                icon={Mic2}
              />
            </div>

            {(telemetry?.apneaEvent || telemetry?.csPattern) && (
              <div className="mb-6 flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-700">
                <AlertTriangle className="h-5 w-5" />
                <span>
                  检测到异常事件：
                  {telemetry.apneaEvent ? "呼吸暂停 " : ""}
                  {telemetry.csPattern ? "潮式呼吸模式" : ""}
                </span>
              </div>
            )}

            <div className="mb-8 grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm lg:col-span-2">
                <h2 className="mb-4 font-display text-xl font-semibold text-ink">最近睡眠分期趋势</h2>
                {latestSession ? (
                  <>
                    <div className="mb-2 flex justify-between text-sm text-ink/60">
                      <span>
                        {new Date(latestSession.startedAt).toLocaleString("zh-CN")}
                      </span>
                      <span>AHI {latestSession.ahiIndex.toFixed(1)}</span>
                    </div>
                    <StageBar minutes={latestSession.stageMinutes} />
                    <div className="mt-4 grid grid-cols-4 gap-2 text-center text-sm">
                      {Object.entries(latestSession.stageMinutes).map(([stage, min]) => (
                        <div key={stage} className="rounded-lg bg-cream p-2">
                          <div className="text-ink/50">
                            {stage === "wake" ? "清醒" : stage === "rem" ? "REM" : stage === "light" ? "浅睡" : "深睡"}
                          </div>
                          <div className="font-semibold text-ink">{Number(min).toFixed(1)} min</div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-ink/50">暂无会话数据</div>
                )}
              </div>

              <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
                <h2 className="mb-4 font-display text-xl font-semibold text-ink">远程控制</h2>
                <div className="grid gap-3">
                  <button
                    onClick={() => issueCommand({ ledScene: "breathe", audioScene: "sleep" })}
                    className="rounded-xl bg-sky-600 px-4 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-95"
                  >
                    呼吸引导 + 助眠音
                  </button>
                  <button
                    onClick={() => issueCommand({ ledScene: "dusk" })}
                    className="rounded-xl bg-amber-600 px-4 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-95"
                  >
                    开启黄昏模式
                  </button>
                  <button
                    onClick={() => issueCommand({ ledScene: "sunrise", audioScene: "birds" })}
                    className="rounded-xl bg-orange-500 px-4 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-95"
                  >
                    模拟日出唤醒
                  </button>
                  <button
                    onClick={() => issueCommand({ ledScene: "off", audioScene: "none" })}
                    className="rounded-xl border border-ink/10 bg-cream px-4 py-3 text-sm font-medium text-ink transition-transform hover:scale-[1.02] active:scale-95"
                  >
                    关闭所有输出
                  </button>
                </div>
                {commandMsg && (
                  <div className="mt-3 text-sm text-ink/70">{commandMsg}</div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-ink/10 bg-white p-6 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-semibold text-ink">
                <History className="h-5 w-5" />
                历史会话
              </h2>
              {sessions.length === 0 ? (
                <div className="py-8 text-center text-ink/50">暂无历史数据</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-ink/50">
                      <tr>
                        <th className="pb-3 font-medium">开始时间</th>
                        <th className="pb-3 font-medium">AHI</th>
                        <th className="pb-3 font-medium">呼吸暂停</th>
                        <th className="pb-3 font-medium">微觉醒</th>
                        <th className="pb-3 font-medium">咳嗽</th>
                        <th className="pb-3 font-medium">分期占比</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink/5">
                      {sessions.map((s) => (
                        <tr key={s.id}>
                          <td className="py-3">{new Date(s.startedAt).toLocaleString("zh-CN")}</td>
                          <td className="py-3">{s.ahiIndex.toFixed(1)}</td>
                          <td className="py-3">{s.totalApneaEvents}</td>
                          <td className="py-3">{s.totalArousals}</td>
                          <td className="py-3">{s.totalCoughs}</td>
                          <td className="py-3">
                            <div className="w-32">
                              <StageBar minutes={s.stageMinutes} />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
