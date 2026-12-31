import { supabase } from "../config/supabaseClient";
import type { PlanExercise, TrainingPlan } from "../types/database.types";

export interface PlanExerciseInput {
  exercise_id: string;
  day_of_week: number;
  order_in_day: number;
  target_sets: number;
  target_reps: string;
  rest_time: number;
}

export interface PlanSavePayload {
  name: string;
  description: string | null;
  exercises: PlanExerciseInput[];
}

export interface TemplatePlanWithExercises extends TrainingPlan {
  plan_exercises: PlanExercise[];
}

export const getTemplatePlans = async (): Promise<
  TemplatePlanWithExercises[]
> => {
  const { data: plansData, error: plansError } = await supabase
    .from("training_plans")
    .select("*")
    .eq("is_template", true)
    .order("created_at", { ascending: false });

  if (plansError) {
    console.error("Błąd pobierania szablonów planów:", plansError);
    throw new Error(
      "Nie udało się pobrać listy szablonów planów. Upewnij się, że wykonano migrację SQL (kolumna is_template).",
    );
  }

  const plans = (plansData ?? []) as TrainingPlan[];
  if (plans.length === 0) return [];

  const planIds = plans.map((p) => p.id);
  const { data: itemsData, error: itemsError } = await supabase
    .from("plan_exercises")
    .select("*")
    .in("plan_id", planIds)
    .order("day_of_week", { ascending: true })
    .order("order_in_day", { ascending: true });

  if (itemsError) {
    console.error("Błąd pobierania ćwiczeń planów:", itemsError);
    throw new Error("Nie udało się pobrać ćwiczeń przypisanych do szablonów.");
  }

  const itemsByPlan = new Map<string, PlanExercise[]>();
  for (const item of (itemsData ?? []) as PlanExercise[]) {
    const list = itemsByPlan.get(item.plan_id) ?? [];
    list.push(item);
    itemsByPlan.set(item.plan_id, list);
  }

  return plans.map((plan) => ({
    ...plan,
    plan_exercises: itemsByPlan.get(plan.id) ?? [],
  }));
};

export const getTemplatePlanById = async (
  planId: string,
): Promise<TemplatePlanWithExercises> => {
  const [planRes, itemsRes] = await Promise.all([
    supabase.from("training_plans").select("*").eq("id", planId).single(),
    supabase
      .from("plan_exercises")
      .select("*")
      .eq("plan_id", planId)
      .order("day_of_week", { ascending: true })
      .order("order_in_day", { ascending: true }),
  ]);

  if (planRes.error || !planRes.data) {
    console.error("Błąd pobierania szablonu planu:", planRes.error);
    throw new Error("Nie udało się pobrać danych szablonu planu.");
  }

  if (itemsRes.error) {
    console.error("Błąd pobierania ćwiczeń planu:", itemsRes.error);
    throw new Error("Nie udało się pobrać ćwiczeń przypisanych do planu.");
  }

  return {
    ...(planRes.data as TrainingPlan),
    plan_exercises: (itemsRes.data ?? []) as PlanExercise[],
  };
};

export const createTemplatePlan = async (
  payload: PlanSavePayload,
): Promise<TrainingPlan> => {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Brak aktywnej sesji administratora.");
  }

  const { data: createdPlan, error: planError } = await supabase
    .from("training_plans")
    .insert([
      {
        user_id: user.id,
        name: payload.name.trim(),
        description: payload.description?.trim() || null,
        is_template: true,
      },
    ])
    .select()
    .single();

  if (planError || !createdPlan) {
    console.error("Błąd tworzenia szablonu planu:", planError);
    throw new Error("Nie udało się utworzyć szablonu planu.");
  }

  const plan = createdPlan as TrainingPlan;

  if (payload.exercises.length > 0) {
    const rows = payload.exercises.map((item) => ({
      plan_id: plan.id,
      exercise_id: item.exercise_id,
      day_of_week: item.day_of_week,
      order_in_day: item.order_in_day,
      target_sets: item.target_sets,
      target_reps: item.target_reps.trim() || null,
      rest_time: item.rest_time,
    }));

    const { error: itemsError } = await supabase
      .from("plan_exercises")
      .insert(rows);

    if (itemsError) {
      await supabase.from("training_plans").delete().eq("id", plan.id);
      console.error("Błąd zapisu ćwiczeń w szablonie:", itemsError);
      throw new Error("Nie udało się zapisać listy ćwiczeń w szablonie.");
    }
  }

  return plan;
};

export const updateTemplatePlan = async (
  planId: string,
  payload: PlanSavePayload,
): Promise<void> => {
  const { error: planError } = await supabase
    .from("training_plans")
    .update({
      name: payload.name.trim(),
      description: payload.description?.trim() || null,
    })
    .eq("id", planId);

  if (planError) {
    console.error("Błąd aktualizacji szablonu planu:", planError);
    throw new Error("Nie udało się zaktualizować metadanych szablonu.");
  }

  const { error: clearError } = await supabase
    .from("plan_exercises")
    .delete()
    .eq("plan_id", planId);

  if (clearError) {
    console.error("Błąd czyszczenia pozycji szablonu:", clearError);
    throw new Error("Nie udało się zaktualizować ćwiczeń w szablonie.");
  }

  if (payload.exercises.length > 0) {
    const rows = payload.exercises.map((item) => ({
      plan_id: planId,
      exercise_id: item.exercise_id,
      day_of_week: item.day_of_week,
      order_in_day: item.order_in_day,
      target_sets: item.target_sets,
      target_reps: item.target_reps.trim() || null,
      rest_time: item.rest_time,
    }));

    const { error: insertError } = await supabase
      .from("plan_exercises")
      .insert(rows);

    if (insertError) {
      console.error("Błąd zapisu nowych pozycji szablonu:", insertError);
      throw new Error("Nie udało się zapisać zaktualizowanej listy ćwiczeń.");
    }
  }
};

export const deleteTemplatePlan = async (planId: string): Promise<void> => {
  const { error: itemsError } = await supabase
    .from("plan_exercises")
    .delete()
    .eq("plan_id", planId);

  if (itemsError) {
    console.error("Błąd usuwania ćwiczeń szablonu:", itemsError);
    throw new Error("Nie udało się usunąć powiązanych ćwiczeń szablonu.");
  }

  const { error: planError } = await supabase
    .from("training_plans")
    .delete()
    .eq("id", planId);

  if (planError) {
    console.error("Błąd usuwania szablonu planu:", planError);
    throw new Error("Nie udało się usunąć szablonu planu.");
  }
};
