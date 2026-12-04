"use client";

import React, { useState, useRef, useEffect } from "react";
import { Mic, MicOff, Volume2, RotateCcw } from "lucide-react";
import { calculateSmashSpeedKmh, getSpeedRating } from "@/utils/smashPhysics";

interface AudioSmashRadarProps {
  onNewRecord: (speedKmh: number, flightMs: number, distance: number) => void;
}

export default function AudioSmashRadar({ onNewRecord }: AudioSmashRadarProps) {
  const [isListening, setIsListening] = useState(false);
  const [distance, setDistance] = useState<number>(11.5); // 預設中後場殺球至對手場區落地約 11.5 米
  const [threshold, setThreshold] = useState<number>(0.32); // 收音觸發門檻 (0.05 ~ 0.9)
  const [currentVolume, setCurrentVolume] = useState<number>(0);
  const [statusText, setStatusText] = useState<string>("點擊下方按鈕啟動收音咪");
  const [lastSpeed, setLastSpeed] = useState<number | null>(null);
  const [lastFlightMs, setLastFlightMs] = useState<number | null>(null);
  const [enableVoice, setEnableVoice] = useState<boolean>(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  // 狀態機 Refs（避免閉包讀取舊值）
  const hitTimestampRef = useRef<number | null>(null);
  const lastPeakTimeRef = useRef<number>(0);
  const thresholdRef = useRef<number>(threshold);
  const distanceRef = useRef<number>(distance);
  const voiceRef = useRef<boolean>(enableVoice);

  useEffect(() => {
    thresholdRef.current = threshold;
  }, [threshold]);

  useEffect(() => {
    distanceRef.current = distance;
  }, [distance]);

  useEffect(() => {
    voiceRef.current = enableVoice;
  }, [enableVoice]);

  const speakSpeed = (speed: number) => {
    if (!voiceRef.current || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`${speed} 公里`);
    utter.lang = "zh-HK";
    utter.rate = 1.1;
    window.speechSynthesis.speak(utter);
  };

  const stopListening = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    hitTimestampRef.current = null;
    setIsListening(false);
    setCurrentVolume(0);
    setStatusText("已停止偵測");
  };

  const startListening = async () => {
    try {
      // 關閉降噪與自動增益，保留最真實的清脆擊球瞬態音浪！
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const AudioContextClass =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioContextClass();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;

      source.connect(analyser);

      audioCtxRef.current = audioCtx;
      streamRef.current = stream;
      hitTimestampRef.current = null;
      setIsListening(true);
      setStatusText("🎯 聆聽中... 請用力殺球！");

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const detectLoop = () => {
        analyser.getByteTimeDomainData(dataArray);

        // 計算當前音浪峰值 (0 ~ 1)
        let peak = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const amplitude = Math.abs(dataArray[i] - 128) / 128;
          if (amplitude > peak) peak = amplitude;
        }
        setCurrentVolume(peak);

        const now = performance.now();

        // 若等待第二次落地聲超過 1.2 秒，視為普通高遠球，自動重置等待下一次殺球
        if (hitTimestampRef.current !== null && now - hitTimestampRef.current > 1200) {
          hitTimestampRef.current = null;
          setStatusText("🎯 超時重置，請再次殺球！");
        }

        // 偵測到超過門檻的清脆音浪，且距離上一個波峰至少 90ms（避開同一聲的殘響）
        if (peak >= thresholdRef.current && now - lastPeakTimeRef.current > 90) {
          lastPeakTimeRef.current = now;

          if (hitTimestampRef.current === null) {
            // 捕捉到第 1 聲：拍面擊球瞬間！
            hitTimestampRef.current = now;
            setStatusText("💥 捕捉到擊球聲！等待落地／接球聲...");
          } else {
            // 捕捉到第 2 聲：落地或對手接球瞬間！
            const flightMs = Math.round(now - hitTimestampRef.current);
            hitTimestampRef.current = null;

            // 合理殺球飛行時間：110ms ~ 950ms
            if (flightMs >= 110 && flightMs <= 950) {
              const speed = calculateSmashSpeedKmh(distanceRef.current, flightMs);
              setLastSpeed(speed);
              setLastFlightMs(flightMs);
              setStatusText(`✅ 測速完成！飛行 ${flightMs} ms，準備下一球...`);
              onNewRecord(speed, flightMs, distanceRef.current);
              speakSpeed(speed);
            } else {
              setStatusText("🎯 聆聽中... 請用力殺球！");
            }
          }
        }

        rafRef.current = requestAnimationFrame(detectLoop);
      };

      detectLoop();
    } catch {
      setStatusText("⚠️ 無法存取麥克風，請確認瀏覽器已允許權限（需 HTTPS 或 localhost）");
    }
  };

  useEffect(() => {
    return () => stopListening();
  }, []);

  const rating = lastSpeed ? getSpeedRating(lastSpeed) : null;

  return (
    <div className="flex flex-col gap-4">
      {/* 1. 球速大錶盤 */}
      <div className="rounded-3xl bg-slate-900 border border-slate-800 p-6 text-center relative overflow-hidden">
        <div className="text-xs font-extrabold tracking-widest uppercase text-emerald-400 mb-2">
          ACOUSTIC SMASH RADAR
        </div>

        <div className="flex items-baseline justify-center gap-2 my-2">
          <span className="text-7xl sm:text-8xl font-black tabular-nums text-white tracking-tight">
            {lastSpeed ?? "---"}
          </span>
          <span className="text-xl font-extrabold text-slate-400">km/h</span>
        </div>

        {rating && lastFlightMs ? (
          <div className="flex items-center justify-center gap-2 text-sm font-extrabold">
            <span className={rating.color}>{rating.label}</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400">飛行 {lastFlightMs} ms</span>
          </div>
        ) : (
          <div className="text-xs font-bold text-slate-500">
            將 iPhone 放喺場邊，殺球兩聲（擊球＋落地）即出球速
          </div>
        )}

        {/* 即時收音音量條 */}
        <div className="mt-5">
          <div className="flex justify-between text-[11px] font-bold text-slate-400 mb-1">
            <span>即時音浪強度</span>
            <span>觸發線：{Math.round(threshold * 100)}%</span>
          </div>
          <div className="h-3 w-full bg-slate-950 rounded-full overflow-hidden relative border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500 transition-all duration-75"
              style={{ width: `${Math.min(100, Math.round(currentVolume * 100))}%` }}
            />
            {/* 門檻標記線 */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
              style={{ left: `${Math.round(threshold * 100)}%` }}
            />
          </div>
        </div>

        <div className="mt-3 text-xs font-bold text-emerald-300 min-h-4">
          {statusText}
        </div>
      </div>

      {/* 2. 距離與靈敏度參數設定 */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col gap-3.5">
        <div>
          <div className="text-xs font-extrabold text-slate-300 mb-2">
            預計擊球飛行距離（預設中後場殺落對手場區）：
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "殺球過網", val: 6.7, desc: "6.7m" },
              { label: "標準殺球", val: 11.5, desc: "11.5m" },
              { label: "底線對角", val: 13.4, desc: "13.4m" },
            ].map((preset) => (
              <button
                key={preset.val}
                onClick={() => setDistance(preset.val)}
                className={`py-2 px-2 rounded-xl border text-center transition cursor-pointer ${
                  distance === preset.val
                    ? "bg-emerald-500/20 border-emerald-500 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-extrabold">{preset.label}</div>
                <div className="text-[11px] opacity-75 font-bold">{preset.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs font-extrabold text-slate-300 mb-1">
            <span>收音觸發靈敏度（環境嘈雜請調高門檻）</span>
            <span className="text-emerald-400">{Math.round(threshold * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.85}
            step={0.05}
            value={threshold}
            onChange={(e) => setThreshold(parseFloat(e.target.value))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-slate-800">
          <button
            onClick={() => setEnableVoice((prev) => !prev)}
            className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border cursor-pointer ${
              enableVoice
                ? "bg-sky-500/15 border-sky-500/40 text-sky-300"
                : "bg-slate-950 border-slate-800 text-slate-500"
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{enableVoice ? "語音報速：開" : "語音報速：關"}</span>
          </button>

          {hitTimestampRef.current !== null && (
            <button
              onClick={() => {
                hitTimestampRef.current = null;
                setStatusText("🎯 已重置，請再次殺球！");
              }}
              className="flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置等待</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. 啟動 / 停止按鈕 */}
      <button
        onClick={isListening ? stopListening : startListening}
        className={`w-full py-4 rounded-2xl font-black text-base flex items-center justify-center gap-2 shadow-lg transition cursor-pointer ${
          isListening
            ? "bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/20"
            : "bg-emerald-500 hover:bg-emerald-600 text-slate-950 shadow-emerald-500/25"
        }`}
      >
        {isListening ? (
          <>
            <MicOff className="w-5 h-5" />
            <span>停止收音測速</span>
          </>
        ) : (
          <>
            <Mic className="w-5 h-5" />
            <span>開始收音測速</span>
          </>
        )}
      </button>
    </div>
  );
}