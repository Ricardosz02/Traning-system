import React, { useState } from "react";
import type { MuscleGroup } from "../types/database.types";
import { MUSCLE_LABELS } from "../constants/muscles";

interface MuscleMapSvgProps {
  selectedMuscles?: MuscleGroup[];
  intensityMap?: Partial<Record<MuscleGroup, number>>;
  onToggle?: (muscle: MuscleGroup) => void;
  compact?: boolean;
}

export const MuscleMapSvg: React.FC<MuscleMapSvgProps> = ({
  selectedMuscles = [],
  intensityMap,
  onToggle,
  compact = false,
}) => {
  const [hovered, setHovered] = useState<MuscleGroup | null>(null);
  const interactive = Boolean(onToggle);

  const maxIntensity = intensityMap
    ? Math.max(1, ...Object.values(intensityMap).map((v) => v ?? 0))
    : 1;

  const getFill = (muscle: MuscleGroup): string => {
    if (intensityMap) {
      const val = intensityMap[muscle] ?? 0;
      if (val <= 0) return hovered === muscle ? "#cbd5e1" : "#e2e8f0";
      const ratio = val / maxIntensity;
      if (ratio >= 0.75) return "#dc2626";
      if (ratio >= 0.45) return "#f97316";
      return "#fbbf24";
    }

    const isSelected = selectedMuscles.includes(muscle);
    if (isSelected) {
      return hovered === muscle ? "#1d4ed8" : "#2563eb";
    }
    return hovered === muscle && interactive ? "#bfdbfe" : "#e2e8f0";
  };

  const muscleProps = (muscle: MuscleGroup) => ({
    fill: getFill(muscle),
    stroke: "#475569",
    strokeWidth: 1.2,
    style: {
      cursor: interactive ? "pointer" : "default",
      transition: "fill 0.15s ease",
    },
    onMouseEnter: () => setHovered(muscle),
    onMouseLeave: () => setHovered(null),
    onClick: () => onToggle?.(muscle),
  });

  const svgWidth = compact ? 145 : 185;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: compact ? "16px" : "28px",
          flexWrap: "wrap",
        }}
      >
        {/* WIDOK Z PRZODU */}
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "#64748b",
              marginBottom: "6px",
              textTransform: "uppercase",
            }}
          >
            Przód
          </div>
          <svg
            viewBox="0 0 200 420"
            width={svgWidth}
            role="img"
            aria-label="Sylwetka anatomiczna - przód"
          >
            <ellipse
              cx="100"
              cy="32"
              rx="18"
              ry="22"
              fill="#f1f5f9"
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <rect
              x="90"
              y="52"
              width="20"
              height="16"
              rx="4"
              fill="#f1f5f9"
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <ellipse
              cx="44"
              cy="212"
              rx="7"
              ry="11"
              fill="#f1f5f9"
              stroke="#94a3b8"
            />
            <ellipse
              cx="156"
              cy="212"
              rx="7"
              ry="11"
              fill="#f1f5f9"
              stroke="#94a3b8"
            />
            <ellipse
              cx="81"
              cy="396"
              rx="10"
              ry="8"
              fill="#f1f5f9"
              stroke="#94a3b8"
            />
            <ellipse
              cx="119"
              cy="396"
              rx="10"
              ry="8"
              fill="#f1f5f9"
              stroke="#94a3b8"
            />

            <g {...muscleProps("BACK_TRAPS")}>
              <title>{MUSCLE_LABELS.BACK_TRAPS}</title>
              <path d="M88,62 L66,73 L74,79 L92,69 Z" />
              <path d="M112,62 L134,73 L126,79 L108,69 Z" />
            </g>

            <g {...muscleProps("SHOULDERS_MID")}>
              <title>{MUSCLE_LABELS.SHOULDERS_MID}</title>
              <path d="M60,74 C47,80 43,95 47,108 L54,106 C52,95 54,84 62,79 Z" />
              <path d="M140,74 C153,80 157,95 153,108 L146,106 C148,95 146,84 138,79 Z" />
            </g>

            <g {...muscleProps("SHOULDERS_FRONT")}>
              <title>{MUSCLE_LABELS.SHOULDERS_FRONT}</title>
              <path d="M62,76 L72,80 L69,105 L54,106 C53,95 55,83 62,76 Z" />
              <path d="M138,76 L128,80 L131,105 L146,106 C147,95 145,83 138,76 Z" />
            </g>

            <g {...muscleProps("CHEST")}>
              <title>{MUSCLE_LABELS.CHEST}</title>
              <path d="M72,80 L98,80 L98,116 C85,118 73,114 69,104 Z" />
              <path d="M128,80 L102,80 L102,116 C115,118 127,114 131,104 Z" />
            </g>

            <g {...muscleProps("BICEPS")}>
              <title>{MUSCLE_LABELS.BICEPS}</title>
              <path d="M49,108 L65,106 L62,150 L46,148 Z" />
              <path d="M151,108 L135,106 L138,150 L154,148 Z" />
            </g>

            <g {...muscleProps("FOREARMS")}>
              <title>{MUSCLE_LABELS.FOREARMS}</title>
              <path d="M46,152 L61,152 L53,202 L40,200 Z" />
              <path d="M154,152 L139,152 L147,202 L160,200 Z" />
            </g>

            <g {...muscleProps("ABS_OBLIQUES")}>
              <title>{MUSCLE_LABELS.ABS_OBLIQUES}</title>
              <path d="M70,116 L84,120 L85,178 L72,172 Z" />
              <path d="M130,116 L116,120 L115,178 L128,172 Z" />
            </g>

            <g {...muscleProps("ABS_RECTUS")}>
              <title>{MUSCLE_LABELS.ABS_RECTUS}</title>
              <rect x="86" y="120" width="13" height="18" rx="3" />
              <rect x="101" y="120" width="13" height="18" rx="3" />
              <rect x="86" y="140" width="13" height="18" rx="3" />
              <rect x="101" y="140" width="13" height="18" rx="3" />
              <rect x="87" y="160" width="12" height="18" rx="3" />
              <rect x="101" y="160" width="12" height="18" rx="3" />
            </g>

            <g {...muscleProps("ABS_TRANSVERSE")}>
              <title>{MUSCLE_LABELS.ABS_TRANSVERSE}</title>
              <path d="M75,180 L125,180 L116,204 L84,204 Z" />
            </g>

            <g {...muscleProps("QUADS")}>
              <title>{MUSCLE_LABELS.QUADS}</title>
              <path d="M72,206 L97,210 L95,302 L73,298 C66,266 66,232 72,206 Z" />
              <path d="M128,206 L103,210 L105,302 L127,298 C134,266 134,232 128,206 Z" />
            </g>

            <g {...muscleProps("CALVES")}>
              <title>{MUSCLE_LABELS.CALVES}</title>
              <path d="M74,310 L92,310 L87,386 L77,386 C71,360 70,332 74,310 Z" />
              <path d="M126,310 L108,310 L113,386 L123,386 C129,360 130,332 126,310 Z" />
            </g>
          </svg>
        </div>

        {/* WIDOK Z TYŁU */}
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "#64748b",
              marginBottom: "6px",
              textTransform: "uppercase",
            }}
          >
            Tył
          </div>
          <svg
            viewBox="0 0 200 420"
            width={svgWidth}
            role="img"
            aria-label="Sylwetka anatomiczna - tył"
          >
            <ellipse
              cx="100"
              cy="32"
              rx="18"
              ry="22"
              fill="#f1f5f9"
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <rect
              x="90"
              y="52"
              width="20"
              height="14"
              rx="4"
              fill="#f1f5f9"
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <ellipse
              cx="44"
              cy="212"
              rx="7"
              ry="11"
              fill="#f1f5f9"
              stroke="#94a3b8"
            />
            <ellipse
              cx="156"
              cy="212"
              rx="7"
              ry="11"
              fill="#f1f5f9"
              stroke="#94a3b8"
            />
            <ellipse
              cx="81"
              cy="396"
              rx="10"
              ry="8"
              fill="#f1f5f9"
              stroke="#94a3b8"
            />
            <ellipse
              cx="119"
              cy="396"
              rx="10"
              ry="8"
              fill="#f1f5f9"
              stroke="#94a3b8"
            />

            <g {...muscleProps("BACK_TRAPS")}>
              <title>{MUSCLE_LABELS.BACK_TRAPS}</title>
              <path d="M88,62 L112,62 L132,77 L114,118 L100,132 L86,118 L68,77 Z" />
            </g>

            <g {...muscleProps("SHOULDERS_MID")}>
              <title>{MUSCLE_LABELS.SHOULDERS_MID}</title>
              <path d="M60,74 C47,80 43,95 47,108 L54,106 C52,95 54,84 62,79 Z" />
              <path d="M140,74 C153,80 157,95 153,108 L146,106 C148,95 146,84 138,79 Z" />
            </g>

            <g {...muscleProps("SHOULDERS_REAR")}>
              <title>{MUSCLE_LABELS.SHOULDERS_REAR}</title>
              <path d="M62,77 L72,82 L69,105 L54,106 C53,95 55,83 62,77 Z" />
              <path d="M138,77 L128,82 L131,105 L146,106 C147,95 145,83 138,77 Z" />
            </g>

            <g {...muscleProps("BACK_LATS")}>
              <title>{MUSCLE_LABELS.BACK_LATS}</title>
              <path d="M69,105 L86,120 L85,168 L72,158 Z" />
              <path d="M131,105 L114,120 L115,168 L128,158 Z" />
            </g>

            <g {...muscleProps("BACK_ERECTORS")}>
              <title>{MUSCLE_LABELS.BACK_ERECTORS}</title>
              <path d="M88,134 L99,134 L99,184 L85,184 Z" />
              <path d="M101,134 L112,134 L115,184 L101,184 Z" />
            </g>

            <g {...muscleProps("TRICEPS")}>
              <title>{MUSCLE_LABELS.TRICEPS}</title>
              <path d="M49,108 L65,106 L62,150 L46,148 Z" />
              <path d="M151,108 L135,106 L138,150 L154,148 Z" />
            </g>

            <g {...muscleProps("FOREARMS")}>
              <title>{MUSCLE_LABELS.FOREARMS}</title>
              <path d="M46,152 L61,152 L53,202 L40,200 Z" />
              <path d="M154,152 L139,152 L147,202 L160,200 Z" />
            </g>

            <g {...muscleProps("GLUTES")}>
              <title>{MUSCLE_LABELS.GLUTES}</title>
              <path d="M72,186 L99,186 L99,232 C82,234 70,225 69,208 Z" />
              <path d="M128,186 L101,186 L101,232 C118,234 130,225 131,208 Z" />
            </g>

            <g {...muscleProps("HAMSTRINGS")}>
              <title>{MUSCLE_LABELS.HAMSTRINGS}</title>
              <path d="M71,234 L97,234 L94,302 L73,298 Z" />
              <path d="M129,234 L103,234 L106,302 L127,298 Z" />
            </g>

            <g {...muscleProps("CALVES")}>
              <title>{MUSCLE_LABELS.CALVES}</title>
              <path d="M73,310 L93,310 C95,336 91,366 86,386 L78,386 C72,364 69,336 73,310 Z" />
              <path d="M127,310 L107,310 C105,336 109,366 114,386 L122,386 C128,364 131,336 127,310 Z" />
            </g>
          </svg>
        </div>
      </div>

      <div
        style={{
          minHeight: "22px",
          textAlign: "center",
          fontSize: "13px",
          color: "#334155",
        }}
      >
        {hovered ? (
          <>
            <strong>{MUSCLE_LABELS[hovered]}</strong>
            {intensityMap && (
              <span> – {intensityMap[hovered] ?? 0} serii / tydz.</span>
            )}
          </>
        ) : interactive ? (
          <span style={{ color: "#94a3b8" }}>
            Kliknij partię na sylwetce lub zaznacz na liście
          </span>
        ) : null}
      </div>
    </div>
  );
};
