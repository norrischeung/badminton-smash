"use client";

import React, { useState, useRef } from "react";
import { Upload, Flag, Calculator, SkipBack, SkipForward } from "lucide-react";
import { calculateSmashSpeedKmh, getSpeedRating } from "@/utils/smashPhysics";

interface VideoSmashAnalyzerProps {
  onNewRecord: (speedKmh: number, flightMs: number, distance: number) => void;
}

export default function VideoSmashAnalyzer({ onNewRecord }: VideoSmashAnalyzerProps) {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [hitTime, setHitTime] = useState<number | null>(null);
  const [endTime, setEndTime] = useState<number | null>(null);
  const [distance, setDistance] = useState<number>(11.5);
  const [slowMoFactor, setSlowMoFactor] = useState<number>(8); // iPhone 240fps 匯出為 30fps 時慢 8 倍
  const [calculatedSpeed, setCalculatedSpeed] = useState<number | null>(null);
  const [realFlightMs, setRealFlightMs] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(file));
    setHitTime(null);
    setEndTime(null);
    setCalculatedSpeed(null);
  };

  const stepFrame = (deltaSeconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    const next = Math.min(duration, Math.max(0, video.currentTime + deltaSeconds));
    video.currentTime = next;
    setCurrentTime(next);
  };

  const handleCalculate = () => {
    if (hitTime === null || endTime === null || endTime <= hitTime) return;
    const videoDeltaSec = endTime - hitTime;
    // 還原真實物理時間（除以慢動作倍數）
    const realSeconds = videoDeltaSec / slowMoFactor;
    const flightMs = Math.round(realSeconds * 1000);
    const speed = calculateSmashSpeedKmh(distance, flightMs);

    setRealFlightMs(flightMs);
    setCalculatedSpeed(speed);
    onNewRecord(speed, flightMs, distance);
  };

  const rating = calculatedSpeed ? getSpeedRating(calculatedSpeed) : null;

  return (
    <div className="flex flex-col gap-4">
      {/* 1. 上傳影片或播放器 */}
      {!videoUrl ? (
        <label className="rounded-3xl bg-slate-900 border-2 border-dashed border-slate-700 hover:border-emerald-500 p-8 flex flex-col items-center justify-center text-center gap-3 cursor-pointer transition">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Upload className="w-6 h-6" />
          </div>
          <div>
            <div className="text-sm font-black text-white">
              從 iPhone 相簿選擇殺球影片
            </div>
            <div className="text-xs text-slate-400 mt-1">
              建議使用 iPhone「慢動作 (240fps)」側面拍攝，誤差最細
            </div>
          </div>
          <input
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      ) : (
        <div className="rounded-3xl bg-slate-900 border border-slate-800 p-3 flex flex-col gap-3">
          <video
            ref={videoRef}
            src={videoUrl}
            playsInline
            controls
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            className="w-full max-h-64 rounded-2xl bg-black object-contain"
          />

          {/* 逐格微調時間軸 */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => stepFrame(-0.033)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <SkipBack className="w-3.5 h-3.5" />
              <span>-1格</span>
            </button>

            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.005}
              value={currentTime}
              onChange={(e) => {
                const t = parseFloat(e.target.value);
                setCurrentTime(t);
                if (videoRef.current) videoRef.current.currentTime = t;
              }}
              className="flex-1 accent-emerald-500 cursor-pointer"
            />

            <button
              onClick={() => stepFrame(0.033)}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
            >
              <span>+1格</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 標記 A 點與 B 點 */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setHitTime(currentTime)}
              className="py-2.5 px-3 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>
                1. 設為擊球點 {hitTime !== null ? `(${hitTime.toFixed(3)}s)` : ""}
              </span>
            </button>

            <button
              onClick={() => setEndTime(currentTime)}
              className="py-2.5 px-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>
                2. 設為落地點 {endTime !== null ? `(${endTime.toFixed(3)}s)` : ""}
              </span>
            </button>
          </div>

          <label className="text-center text-xs font-bold text-slate-400 hover:text-white cursor-pointer">
            更換另一段影片
            <input
              type="file"
              accept="video/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>
      )}

      {/* 2. 影片倍率與距離設定 */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col gap-3">
        <div>
          <div className="text-xs font-extrabold text-slate-300 mb-1.5">
            拍攝幀率模式（iPhone 慢動作通常為 240fps = 8x）：
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "正常錄影", factor: 1, desc: "1x 原速" },
              { label: "120fps 慢動作", factor: 4, desc: "4x 放慢" },
              { label: "240fps 慢動作", factor: 8, desc: "8x 放慢" },
            ].map((item) => (
              <button
                key={item.factor}
                onClick={() => setSlowMoFactor(item.factor)}
                className={`py-2 px-2 rounded-xl border text-center cursor-pointer ${
                  slowMoFactor === item.factor
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                <div className="text-xs font-extrabold">{item.label}</div>
                <div className="text-[11px] opacity-75">{item.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-extrabold text-slate-300 mb-1.5">
            標記兩點之間的實際球場距離：
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "過網距離", val: 6.7 },
              { label: "標準殺球", val: 11.5 },
              { label: "底線對角", val: 13.4 },
            ].map((d) => (
              <button
                key={d.val}
                onClick={() => setDistance(d.val)}
                className={`py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                  distance === d.val
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                {d.label} ({d.val}m)
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleCalculate}
          disabled={hitTime === null || endTime === null || endTime <= hitTime}
          className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-35 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <Calculator className="w-4 h-4" />
          <span>計算殺球球速</span>
        </button>

        {calculatedSpeed !== null && rating && (
          <div className="rounded-2xl bg-slate-950 border border-slate-800 p-4 text-center">
            <div className="text-4xl font-black text-white tabular-nums">
              {calculatedSpeed} <span className="text-base text-slate-400">km/h</span>
            </div>
            <div className="text-xs font-bold mt-1">
              <span className={rating.color}>{rating.label}</span> • 真實飛行{" "}
              {realFlightMs} ms
            </div>
          </div>
        )}
      </div>
    </div>
  );
}