export type MuscleGroup =
  | "CHEST"
  | "BACK_LATS"
  | "BACK_TRAPS"
  | "BACK_ERECTORS"
  | "SHOULDERS_FRONT"
  | "SHOULDERS_MID"
  | "SHOULDERS_REAR"
  | "BICEPS"
  | "TRICEPS"
  | "FOREARMS"
  | "ABS_RECTUS"
  | "ABS_OBLIQUES"
  | "ABS_TRANSVERSE"
  | "QUADS"
  | "HAMSTRINGS"
  | "GLUTES"
  | "CALVES";

export type ExerciseCategory = "STRENGTH" | "CALISTHENICS" | "CROSSFIT";
export type UserRole = "USER" | "ADMIN";

export interface Exercise {
  id: string;
  name: string;
  description: string | null;
  muscle_group: MuscleGroup[];
  target_muscles?: string[] | null;
  category: ExerciseCategory;
  video_url?: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  role: UserRole;
  display_name?: string | null;
  weight?: number | null;
  height?: number | null;
  birth_date?: string | null;
  avatar_url?: string | null;
  created_at: string;
}
