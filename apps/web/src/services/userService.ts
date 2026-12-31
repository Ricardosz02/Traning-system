import { supabase } from "../config/supabaseClient";
import type { Profile, UserRole } from "../types/database.types";

export interface UserWithStats extends Profile {
  workouts_count: number;
}

export interface GdprUserExport {
  exported_at: string;
  gdpr_basis: string;
  profile: Profile;
  training_plans: unknown[];
  workouts: unknown[];
  workout_sets: unknown[];
  body_measurements: unknown[];
}

export const getUsersWithStats = async (): Promise<UserWithStats[]> => {
  const [profilesRes, workoutsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("workouts").select("user_id"),
  ]);

  if (profilesRes.error) {
    console.error("Błąd pobierania profili:", profilesRes.error.message);
    throw new Error("Nie udało się pobrać listy użytkowników.");
  }

  const workoutCounts = new Map<string, number>();
  if (!workoutsRes.error && workoutsRes.data) {
    for (const row of workoutsRes.data as Array<{ user_id: string }>) {
      if (row.user_id) {
        workoutCounts.set(
          row.user_id,
          (workoutCounts.get(row.user_id) ?? 0) + 1,
        );
      }
    }
  }

  const profiles = (profilesRes.data ?? []) as Profile[];
  return profiles.map((profile) => ({
    ...profile,
    workouts_count: workoutCounts.get(profile.id) ?? 0,
  }));
};

export const updateUserRole = async (
  userId: string,
  newRole: UserRole,
): Promise<Profile> => {
  const { data, error } = await supabase
    .from("profiles")
    .update({ role: newRole })
    .eq("id", userId)
    .select()
    .single();

  if (error) {
    console.error("Błąd zmiany roli użytkownika:", error);
    throw new Error(
      "Nie udało się zmienić roli użytkownika. Sprawdź polityki RLS dla roli ADMIN w tabeli profiles.",
    );
  }

  return data as Profile;
};

export const exportUserDataJson = async (
  profile: Profile,
): Promise<GdprUserExport> => {
  const [plansRes, workoutsRes, measurementsRes] = await Promise.all([
    supabase.from("training_plans").select("*").eq("user_id", profile.id),
    supabase.from("workouts").select("*").eq("user_id", profile.id),
    supabase.from("body_measurements").select("*").eq("user_id", profile.id),
  ]);

  const workouts = (workoutsRes.data ?? []) as Array<{ id: string }>;
  const workoutIds = workouts.map((w) => w.id).filter(Boolean);

  let workoutSets: unknown[] = [];
  if (workoutIds.length > 0) {
    const setsRes = await supabase
      .from("workout_sets")
      .select("*")
      .in("workout_id", workoutIds);
    if (!setsRes.error && setsRes.data) {
      workoutSets = setsRes.data;
    }
  }

  return {
    exported_at: new Date().toISOString(),
    gdpr_basis: "Art. 20 RODO – prawo do przenoszenia danych",
    profile,
    training_plans: plansRes.data ?? [],
    workouts,
    workout_sets: workoutSets,
    body_measurements: measurementsRes.data ?? [],
  };
};

export const deleteUserAccount = async (userId: string): Promise<void> => {
  const { error } = await supabase.rpc("admin_delete_user", {
    target_user_id: userId,
  });

  if (error) {
    console.error("Błąd usuwania konta użytkownika:", error);
    throw new Error(
      error.message ||
        "Nie udało się usunąć konta. Upewnij się, że w Supabase utworzono funkcję RPC admin_delete_user.",
    );
  }
};
