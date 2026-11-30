import React from "react";
import { motion } from "motion/react";

const FLOATING_GLITTERS = [
  { id: 1, top: "8%", left: "4%", size: 22, delay: 0, duration: 3.1, kind: "star" },
  { id: 2, top: "14%", left: "91%", size: 26, delay: 0.4, duration: 2.8, kind: "heart" },
  { id: 3, top: "28%", left: "95%", size: 18, delay: 1.1, duration: 3.6, kind: "star" },
  { id: 4, top: "36%", left: "2%", size: 24, delay: 0.7, duration: 3.3, kind: "heart" },
  { id: 5, top: "54%", left: "94%", size: 28, delay: 1.5, duration: 2.9, kind: "star" },
  { id: 6, top: "66%", left: "3%", size: 20, delay: 0.2, duration: 3.8, kind: "star" },
  { id: 7, top: "79%", left: "92%", size: 22, delay: 0.9, duration: 3.0, kind: "heart" },
  { id: 8, top: "88%", left: "6%", size: 26, delay: 1.3, duration: 3.5, kind: "star" },
  { id: 9, top: "20%", left: "16%", size: 14, delay: 0.6, duration: 2.5, kind: "star" },
  { id: 10, top: "48%", left: "86%", size: 15, delay: 1.8, duration: 2.6, kind: "star" },
  { id: 11, top: "73%", left: "14%", size: 16, delay: 0.3, duration: 2.7, kind: "heart" },
  { id: 12, top: "11%", left: "78%", size: 18, delay: 1.0, duration: 3.2, kind: "star" },
] as const;

export const BarbieSparkleBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0"
    >
      {FLOATING_GLITTERS.map((item) => (
        <motion.div
          key={item.id}
          initial={{ opacity: 0.35, scale: 0.8, y: 0 }}
          animate={{
            opacity: [0.25, 0.95, 0.35],
            scale: [0.8, 1.25, 0.85],
            y: [0, -16, 0],
            rotate: item.kind === "star" ? [0, 35, 0] : [-8, 10, -8],
          }}
          transition={{
            duration: item.duration,
            delay: item.delay,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{
            position: "absolute",
            top: item.top,
            left: item.left,
            width: item.size,
            height: item.size,
          }}
        >
          {item.kind === "star" ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-full h-full drop-shadow-[0_0_8px_rgba(236,72,153,0.65)]"
            >
              <path
                d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z"
                fill="url(#barbieStarGrad)"
              />
              <defs>
                <linearGradient
                  id="barbieStarGrad"
                  x1="1"
                  y1="1"
                  x2="23"
                  y2="23"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#FF69B4" />
                  <stop offset="0.5" stopColor="#F472B6" />
                  <stop offset="1" stopColor="#FFF1F2" />
                </linearGradient>
              </defs>
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-full h-full drop-shadow-[0_0_8px_rgba(219,39,119,0.45)]"
            >
              <path
                d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                fill="#F472B6"
                fillOpacity="0.65"
              />
            </svg>
          )}
        </motion.div>
      ))}
    </div>
  );
};

interface SparkleBurstProps {
  burstKey: number;
}

const BURST_PARTICLES = [
  { x: -72, y: -44, rot: -45, color: "#EC4899" },
  { x: -44, y: -68, rot: 25, color: "#D946EF" },
  { x: 0, y: -78, rot: 60, color: "#F43F5E" },
  { x: 46, y: -64, rot: -30, color: "#FB7185" },
  { x: 76, y: -38, rot: 45, color: "#EC4899" },
  { x: -64, y: 12, rot: -15, color: "#E879F9" },
  { x: 68, y: 18, rot: 35, color: "#F472B6" },
  { x: 18, y: -52, rot: 90, color: "#FBBF24" },
  { x: -24, y: -48, rot: -75, color: "#FDE047" },
];

export const SparkleBurst: React.FC<SparkleBurstProps> = ({ burstKey }) => {
  if (burstKey === 0) return null;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-6 flex justify-center overflow-visible z-20"
    >
      <div className="relative w-1 h-1">
        {BURST_PARTICLES.map((p, idx) => (
          <motion.span
            key={idx}
            initial={{ opacity: 1, scale: 0.3, x: 0, y: 0, rotate: 0 }}
            animate={{
              opacity: [1, 1, 0],
              scale: [0.4, 1.35, 0.2],
              x: p.x,
              y: p.y,
              rotate: p.rot,
            }}
            transition={{
              duration: 0.85,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="absolute block w-3.5 h-3.5"
          >
            <svg viewBox="0 0 24 24" fill="none" className="w-full h-full">
              <path
                d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z"
                fill={p.color}
              />
            </svg>
          </motion.span>
        ))}
      </div>
    </div>
  );
};
