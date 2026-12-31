import { supabase } from "../config/supabaseClient";
import type { ExerciseCategory } from "../types/database.types";
import { CATEGORY_LABELS } from "../constants/muscles";

export type StatsPeriod = "7d" | "30d" | "all";

export interface AnalyticsData {
  totalUsers: number;
  newUsersInPeriod: number;
  totalExercises: number;
  workoutsInPeriod: number;
  totalVolumeInPeriod: number;
  avgVolumePerWorkout: number;
  sessionsOverTime: {
    labels: string[];
    counts: number[];
  };
  topExercises: {
    labels: string[];
    counts: number[];
  };
  exercisesByCategory: {
    labels: string[];
    counts: number[];
  };
}

interface RawRow {
  [key: string]: unknown;
}

const getCutoffDate = (period: StatsPeriod): Date | null => {
  if (period === "all") return null;
  const now = new Date();
  const days = period === "7d" ? 6 : 29;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - days);
  return start;
};

const toDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatShortDate = (dateKey: string, includeYear: boolean): string => {
  const [y, m, d] = dateKey.split("-");
  return includeYear ? `${d}.${m}.${y}` : `${d}.${m}`;
};

const parseRowDate = (row: RawRow): Date | null => {
  const raw = row.started_at ?? row.created_at ?? row.date;
  if (typeof raw !== "string") return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const parseVolume = (row: RawRow): number => {
  const raw = row.total_volume ?? row.volume ?? 0;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

export const getAnalyticsData = async (
  period: StatsPeriod,
): Promise<AnalyticsData> => {
  const [profilesRes, exercisesRes, workoutsRes, setsRes] = await Promise.all([
    supabase.from("profiles").select("id, created_at"),
    supabase.from("exercises").select("id, name, category"),
    supabase.from("workouts").select("*"),
    supabase.from("workout_sets").select("id, workout_id, exercise_id"),
  ]);

  if (profilesRes.error) {
    console.error("Błąd pobierania profili:", profilesRes.error);
    throw new Error("Nie udało się pobrać danych użytkowników.");
  }
  if (exercisesRes.error) {
    console.error("Błąd pobierania ćwiczeń:", exercisesRes.error);
    throw new Error("Nie udało się pobrać katalogu ćwiczeń.");
  }
  if (workoutsRes.error) {
    console.error("Błąd pobierania sesji treningowych:", workoutsRes.error);
    throw new Error(
      "Nie udało się pobrać sesji treningowych. Sprawdź polityki RLS dla roli ADMIN w tabeli workouts.",
    );
  }
  if (setsRes.error) {
    console.error("Błąd pobierania serii treningowych:", setsRes.error);
    throw new Error(
      "Nie udało się pobrać serii treningowych. Sprawdź polityki RLS dla roli ADMIN w tabeli workout_sets.",
    );
  }

  const profiles = (profilesRes.data ?? []) as Array<{
    id: string;
    created_at: string;
  }>;
  const exercises = (exercisesRes.data ?? []) as Array<{
    id: string;
    name: string;
    category: ExerciseCategory;
  }>;
  const workouts = (workoutsRes.data ?? []) as RawRow[];
  const workoutSets = (setsRes.data ?? []) as Array<{
    id: string;
    workout_id: string;
    exercise_id: string;
  }>;

  const cutoff = getCutoffDate(period);

  // 1. Użytkownicy
  const totalUsers = profiles.length;
  const newUsersInPeriod = cutoff
    ? profiles.filter((p) => {
        const dt = new Date(p.created_at);
        return !Number.isNaN(dt.getTime()) && dt >= cutoff;
      }).length
    : totalUsers;

  // 2. Sesje treningowe w wybranym okresie
  const filteredWorkouts = workouts.filter((w) => {
    if (!cutoff) return true;
    const dt = parseRowDate(w);
    return dt !== null && dt >= cutoff;
  });

  const workoutsInPeriod = filteredWorkouts.length;
  const totalVolumeInPeriod = filteredWorkouts.reduce(
    (sum, w) => sum + parseVolume(w),
    0,
  );
  const avgVolumePerWorkout =
    workoutsInPeriod > 0
      ? Math.round(totalVolumeInPeriod / workoutsInPeriod)
      : 0;

  // 3. Wykres liniowy: sesje w czasie
  const dailyCounts = new Map<string, number>();

  if (cutoff) {
    const today = new Date();
    const cursor = new Date(cutoff);
    const end = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
    );
    while (cursor <= end) {
      dailyCounts.set(toDateKey(cursor), 0);
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  for (const workout of filteredWorkouts) {
    const dt = parseRowDate(workout);
    if (!dt) continue;
    const key = toDateKey(dt);
    dailyCounts.set(key, (dailyCounts.get(key) ?? 0) + 1);
  }

  const sortedDateKeys = Array.from(dailyCounts.keys()).sort();
  const sessionsOverTime = {
    labels: sortedDateKeys.map((key) => formatShortDate(key, period === "all")),
    counts: sortedDateKeys.map((key) => dailyCounts.get(key) ?? 0),
  };

  // 4. Wykres słupkowy: najpopularniejsze ćwiczenia (wg liczby wykonanych serii)
  const filteredWorkoutIds = new Set(
    filteredWorkouts
      .map((w) => w.id)
      .filter((id): id is string => typeof id === "string"),
  );
  const exerciseNameById = new Map(exercises.map((ex) => [ex.id, ex.name]));
  const exerciseCounts = new Map<string, number>();

  for (const setRow of workoutSets) {
    if (!filteredWorkoutIds.has(setRow.workout_id)) continue;
    const name =
      exerciseNameById.get(setRow.exercise_id) ?? "Usunięte ćwiczenie";
    exerciseCounts.set(name, (exerciseCounts.get(name) ?? 0) + 1);
  }

  const topEntries = Array.from(exerciseCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const topExercises = {
    labels: topEntries.map(([name]) => name),
    counts: topEntries.map(([, count]) => count),
  };

  // 5. Wykres pierścieniowy: struktura katalogu ćwiczeń wg kategorii
  const categoryOrder: ExerciseCategory[] = [
    "STRENGTH",
    "CALISTHENICS",
    "CROSSFIT",
  ];
  const categoryCounts = new Map<ExerciseCategory, number>(
    categoryOrder.map((cat) => [cat, 0]),
  );

  for (const ex of exercises) {
    if (categoryCounts.has(ex.category)) {
      categoryCounts.set(
        ex.category,
        (categoryCounts.get(ex.category) ?? 0) + 1,
      );
    }
  }

  const exercisesByCategory = {
    labels: categoryOrder.map((cat) => CATEGORY_LABELS[cat]),
    counts: categoryOrder.map((cat) => categoryCounts.get(cat) ?? 0),
  };

  return {
    totalUsers,
    newUsersInPeriod,
    totalExercises: exercises.length,
    workoutsInPeriod,
    totalVolumeInPeriod: Math.round(totalVolumeInPeriod),
    avgVolumePerWorkout,
    sessionsOverTime,
    topExercises,
    exercisesByCategory,
  };
};
