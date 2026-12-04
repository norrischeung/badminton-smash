"use client";

import React, { useState, useEffect } from "react";
import { Mic, Film, Trophy, Trash2 } from "lucide-react";
import AudioSmashRadar from "@/components/AudioSmashRadar";
import VideoSmashAnalyzer from "@/components/VideoSmashAnalyzer";
import { SmashRecord, getSpeedRating } from "@/utils/smashPhysics";

export default function BadmintonSmashApp() {
  const [activeTab, setActiveTab] = useState<"audio" | "video">("audio");
  const [records, setRecords] = useState<SmashRecord[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem("badminton_smash_records");
    if (saved) {
      try {
        setRecords(JSON.parse(saved));
      } catch {
        // 忽略損壞資料
      }
    }
  }, []);

  const handleAddRecord = (
    mode: "audio" | "video",
    speedKmh: number,
    flightMs: number,
    distanceMeters: number
  ) => {
    const newRec: SmashRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      mode,
      speedKmh,
      flightMs,
      distanceMeters,
      timestamp: new Date().toLocaleTimeString("zh-HK", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    };
    setRecords((prev) => {
      const next = [newRec, ...prev].slice(0, 30);
      localStorage.setItem("badminton_smash_records", JSON.stringify(next));
      return next;
    });
  };

  const handleClearRecords = () => {
    if (!confirm("確定清空所有測速紀錄？")) return;
    setRecords([]);
    localStorage.removeItem("badminton_smash_records");
  };

  const maxSpeed =
    records.length > 0 ? Math.max(...records.map((r) => r.speedKmh)) : null;

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 flex flex-col items-center p-4 sm:p-6">
      <div className="w-full max-w-lg flex flex-col gap-4">
        {/* 頂部標題與今日最高球速 */}
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
              <span>🏸 羽毛球殺球測速儀</span>
            </h1>
            <p className="text-xs text-slate-400 font-semibold">
              iPhone 聲波雷達 & 慢動作影像測速
            </p>
          </div>

          {maxSpeed !== null && (
            <div className="px-3 py-1.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-right">
              <div className="text-[10px] font-extrabold text-amber-300 flex items-center gap-1">
                <Trophy className="w-3 h-3" />
                <span>今日最高球速</span>
              </div>
              <div className="text-base font-black text-white tabular-nums">
                {maxSpeed} <span className="text-xs font-bold">km/h</span>
              </div>
            </div>
          )}
        </header>

        {/* 雙模式切換列 */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-900 border border-slate-800">
          <button
            onClick={() => setActiveTab("audio")}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeTab === "audio"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Mic className="w-4 h-4" />
            <span>即時聲音測速</span>
          </button>

          <button
            onClick={() => setActiveTab("video")}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeTab === "video"
                ? "bg-emerald-500 text-slate-950 shadow"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Film className="w-4 h-4" />
            <span>慢動作影片測速</span>
          </button>
        </div>

        {/* 主功能區 */}
        {activeTab === "audio" ? (
          <AudioSmashRadar
            onNewRecord={(speed, ms, dist) =>
              handleAddRecord("audio", speed, ms, dist)
            }
          />
        ) : (
          <VideoSmashAnalyzer
            onNewRecord={(speed, ms, dist) =>
              handleAddRecord("video", speed, ms, dist)
            }
          />
        )}

        {/* 最近測速紀錄 */}
        {records.length > 0 && (
          <section className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden mt-1">
            <div className="px-4 py-2.5 bg-slate-800/60 flex items-center justify-between text-xs font-extrabold text-slate-300">
              <span>最近測速紀錄 ({records.length})</span>
              <button
                onClick={handleClearRecords}
                className="flex items-center gap-1 text-slate-400 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>清空</span>
              </button>
            </div>

            <div className="divide-y divide-slate-800/70 max-h-60 overflow-y-auto">
              {records.map((rec) => {
                const r = getSpeedRating(rec.speedKmh);
                return (
                  <div
                    key={rec.id}
                    className="px-4 py-2.5 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                          rec.mode === "audio"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-sky-500/20 text-sky-300"
                        }`}
                      >
                        {rec.mode === "audio" ? "聲波" : "影片"}
                      </span>
                      <span className="font-black text-base text-white tabular-nums">
                        {rec.speedKmh} <span className="text-xs font-bold text-slate-400">km/h</span>
                      </span>
                      <span className={`font-bold ${r.color}`}>{r.label}</span>
                    </div>

                    <div className="text-right text-[11px] text-slate-400 tabular-nums">
                      <div>
                        {rec.distanceMeters}m • {rec.flightMs}ms
                      </div>
                      <div className="opacity-60">{rec.timestamp}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}