import type { ExerciseCategory, MuscleGroup } from "../types/database.types";

export interface MuscleOption {
  value: MuscleGroup;
  label: string;
  region: "Góra" | "Środek" | "Dół";
}

export const MUSCLE_OPTIONS: MuscleOption[] = [
  { value: "CHEST", label: "Klatka piersiowa", region: "Góra" },
  { value: "BACK_LATS", label: "Plecy – najszerszy", region: "Góra" },
  { value: "BACK_TRAPS", label: "Plecy – czworoboczne", region: "Góra" },
  { value: "BACK_ERECTORS", label: "Plecy – prostowniki", region: "Góra" },
  { value: "SHOULDERS_FRONT", label: "Barki – przód", region: "Góra" },
  { value: "SHOULDERS_MID", label: "Barki – środek", region: "Góra" },
  { value: "SHOULDERS_REAR", label: "Barki – tył", region: "Góra" },
  { value: "BICEPS", label: "Biceps", region: "Góra" },
  { value: "TRICEPS", label: "Triceps", region: "Góra" },
  { value: "FOREARMS", label: "Przedramiona", region: "Góra" },
  { value: "ABS_RECTUS", label: "Brzuch – prosty", region: "Środek" },
  { value: "ABS_OBLIQUES", label: "Brzuch – skośne", region: "Środek" },
  { value: "ABS_TRANSVERSE", label: "Brzuch – poprzeczny", region: "Środek" },
  { value: "QUADS", label: "Nogi – czworogłowy", region: "Dół" },
  { value: "HAMSTRINGS", label: "Nogi – dwugłowy", region: "Dół" },
  { value: "GLUTES", label: "Pośladki", region: "Dół" },
  { value: "CALVES", label: "Łydki", region: "Dół" },
];

export const MUSCLE_LABELS: Record<MuscleGroup, string> = MUSCLE_OPTIONS.reduce(
  (acc, item) => {
    acc[item.value] = item.label;
    return acc;
  },
  {} as Record<MuscleGroup, string>,
);

export const CATEGORY_OPTIONS: { value: ExerciseCategory; label: string }[] = [
  { value: "STRENGTH", label: "Siłowe (STRENGTH)" },
  { value: "CALISTHENICS", label: "Kalistenika (CALISTHENICS)" },
  { value: "CROSSFIT", label: "CrossFit (CROSSFIT)" },
];

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  STRENGTH: "Siłowe",
  CALISTHENICS: "Kalistenika",
  CROSSFIT: "CrossFit",
};

export const extractYouTubeId = (url: string): string | null => {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];

  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) return match[1];
  }

  return null;
};

export const normalizeSearch = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l");
