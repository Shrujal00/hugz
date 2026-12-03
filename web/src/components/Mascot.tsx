"use client";

import { useEffect, useRef } from "react";
import { registerMascot } from "@/lib/mascot-motion";
import { HUG_COLORS, isHugColor, isHugShape, type HugColor, type HugShape } from "@/lib/palette";

const SHAPES: Record<HugShape, React.ReactNode> = {
  circle: <circle cx="50" cy="52" r="38" />,
  squircle: <rect x="13" y="15" width="74" height="74" rx="28" />,
  arch: <path d="M14 90V54a36 36 0 0 1 72 0v36z" />,
  pill: <rect x="6" y="26" width="88" height="58" rx="29" />,
  egg: <path d="M50 12c21 0 38 17 38 40 0 23-17 38-38 38S12 75 12 52c0-23 17-40 38-40z" />,
  tilt: <rect x="15" y="17" width="70" height="70" rx="20" transform="rotate(-9 50 52)" />,
};

type Props = {
  color?: HugColor | string;
  shape?: HugShape | string;
  logo?: boolean;
  alive?: boolean;
  size?: number | string;
  className?: string;
  title?: string;
  mood?: Mood;
  state?: HugState;
};

type Mood = "idle" | "shut" | "happy" | "down" | "wide" | "sleepy" | "worried";
export type HugState = "idle" | "working" | "waiting" | "needs-you" | "done" | "failed";

const MOOD_TRANSFORM: Record<Mood, string> = {
  idle: "none",
  shut: "scaleY(0.12)",
  happy: "translateY(-4px) scaleY(0.42)",
  down: "translateY(7px) scaleY(0.78)",
  wide: "translateY(-2px) scale(1.18, 1.22)",
  sleepy: "translateY(3px) scaleY(0.4)",
  worried: "translateY(2px) scale(0.86, 0.7) rotate(-4deg)",
};

const STATE_MOOD: Record<HugState, Mood> = { idle: "idle", working: "down", waiting: "sleepy", "needs-you": "wide", done: "happy", failed: "worried" };
const STATE_MOTION: Record<HugState, string> = {
  idle: "",
  working: "hugz-m-work",
  waiting: "hugz-m-breathe",
  "needs-you": "hugz-m-call",
  done: "hugz-m-done",
  failed: "hugz-m-sad",
};

export function Mascot({ color = "mint", shape = "circle", logo, alive = true, size = 32, className, title, mood: moodProp, state }: Props) {
  const mood = moodProp ?? (state ? STATE_MOOD[state] : "idle");
  const svgRef = useRef<SVGSVGElement>(null);
  const eyesRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!alive || !svgRef.current || !eyesRef.current) return;
    const lids = Array.from(eyesRef.current.querySelectorAll<SVGElement>("[data-lid]"));
    return registerMascot(svgRef.current, eyesRef.current, lids);
  }, [alive]);

  const c = isHugColor(color) ? HUG_COLORS[color] : HUG_COLORS.mint;
  const s = isHugShape(shape) ? shape : "circle";
  const lidStyle = { transformBox: "fill-box", transformOrigin: "center" } as const;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={[className, state ? STATE_MOTION[state] : ""].filter(Boolean).join(" ") || undefined}
      style={{ overflow: "visible" }}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {logo ? <circle cx="50" cy="50" r="40" fill="#f6f5f8" /> : <g fill={c.fill}>{SHAPES[s]}</g>}
      <g
        ref={eyesRef}
        style={{
          ...lidStyle,
          transform: MOOD_TRANSFORM[mood],
          transition: "transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      >
        <rect data-lid x={logo ? 31 : 35.5} y={logo ? 40 : 38} width="9" height="16" rx="4.5" fill="#0a0a0a" style={lidStyle} />
        <rect data-lid x={logo ? 60 : 56} y={logo ? 40 : 38} width="9" height="16" rx="4.5" fill="#0a0a0a" style={lidStyle} />
      </g>
    </svg>
  );
}
