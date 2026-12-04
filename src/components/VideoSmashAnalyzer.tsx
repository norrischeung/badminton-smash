"use client";

import React, { useState, useRef } from "react";
import { Camera, Upload, Flag, Calculator, SkipBack, SkipForward } from "lucide-react";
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
  const [slowMoFactor, setSlowMoFactor] = useState<number>(8);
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
      {/* 1. 直接開相機拍片 / 揀相簿 / 影片播放器 */}
      {!videoUrl ? (
        <div className="rounded-3xl bg-slate-900 border border-slate-800 p-6 flex flex-col items-center justify-center text-center gap-4">
          <div>
            <div className="text-sm font-black text-white">
              拍低殺球再逐格計球速
            </div>
            <div className="text-xs text-slate-400 mt-1">
              可以直接開相機拍攝，或者由相簿揀現有影片
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
            <label className="py-3.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition">
              <Camera className="w-4 h-4 shrink-0" />
              <span>即開相機拍片</span>
              <input
                type="file"
                accept="video/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <label className="py-3.5 px-4 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition">
              <Upload className="w-4 h-4 shrink-0" />
              <span>從相簿選擇</span>
              <input
                type="file"
                accept="video/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>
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
              <Flag className="w-3.5 h-3.5 shrink-0" />
              <span>
                1. 設為擊球點 {hitTime !== null ? `(${hitTime.toFixed(3)}s)` : ""}
              </span>
            </button>

            <button
              onClick={() => setEndTime(currentTime)}
              className="py-2.5 px-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5 shrink-0" />
              <span>
                2. 設為落地點 {endTime !== null ? `(${endTime.toFixed(3)}s)` : ""}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-4 text-xs font-bold text-slate-400 pt-0.5">
            <label className="hover:text-emerald-400 cursor-pointer">
              重新拍片
              <input
                type="file"
                accept="video/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <span>•</span>
            <label className="hover:text-white cursor-pointer">
              改由相簿揀片
              <input
                type="file"
                accept="video/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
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