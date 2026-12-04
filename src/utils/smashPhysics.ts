export interface SmashRecord {
  id: string;
  mode: "audio" | "video";
  speedKmh: number;
  flightMs: number;
  distanceMeters: number;
  timestamp: string;
}

/**
 * 根據飛行距離 (米) 與飛行時間 (毫秒) 估算殺球出拍初速 (km/h)
 * 羽毛球空氣阻力極大，平均速度乘以經驗衰減補償係數 (~1.38) 約為出拍瞬間初速
 */
export function calculateSmashSpeedKmh(
  distanceMeters: number,
  flightTimeMs: number,
  dragCompensation = 1.38
): number {
  if (flightTimeMs <= 30) return 0;
  const seconds = flightTimeMs / 1000;
  const avgSpeedMs = distanceMeters / seconds;
  const initialSpeedKmh = avgSpeedMs * 3.6 * dragCompensation;
  // 合理範圍限制在 60 ~ 450 km/h
  return Math.round(Math.min(450, Math.max(60, initialSpeedKmh)));
}

export function getSpeedRating(speedKmh: number): {
  label: string;
  color: string;
} {
  if (speedKmh >= 300) return { label: "職業重砲級 🔥", color: "text-rose-400" };
  if (speedKmh >= 240) return { label: "業餘高手級 ⚡", color: "text-amber-400" };
  if (speedKmh >= 180) return { label: "進階發力級 💪", color: "text-emerald-400" };
  return { label: "熱身控球級 🏸", color: "text-sky-400" };
}