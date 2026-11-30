import { create } from "zustand";

export const isTimeBasedExercise = (name: string): boolean => {
  const n = name.toLowerCase();
  return (
    n.includes("deska") ||
    n.includes("plank") ||
    n.includes("zwis") ||
    n.includes("krzesełko") ||
    n.includes("wall sit") ||
    n.includes("l-sit") ||
    n.includes("hold") ||
    n.includes("izometr") ||
    n.includes("spacer farmera") ||
    n.includes("farmer")
  );
};

export interface WorkoutSet {
  id: string;
  weight: number;
  reps: number;
  rpe: number;
  restTime: number;
  completed: boolean;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  name: string;
  videoUrl?: string;
  restTime: number;
  isTimeBased?: boolean;
  sets: WorkoutSet[];
}

export interface HistoricalSet {
  weight: number;
  reps: number;
  rpe: number;
  restTime?: number;
}

export interface PlannedExerciseInput {
  exerciseId: string;
  name: string;
  targetSets: number;
  videoUrl?: string;
  restTime?: number;
  historicalSets?: HistoricalSet[];
}

interface WorkoutStore {
  isActive: boolean;
  startTime: Date | null;
  exercises: WorkoutExercise[];
  activeTimerEndTime: number | null;

  startWorkout: () => void;
  startWorkoutFromPlan: (plannedExercises: PlannedExerciseInput[]) => void;
  endWorkout: () => void;
  addExercise: (exerciseId: string, name: string) => void;
  toggleExerciseMode: (exerciseId: string) => void;
  addSet: (exerciseId: string) => void;
  updateSet: (
    exerciseId: string,
    setId: string,
    field: keyof WorkoutSet,
    value: number | boolean | string,
  ) => void;

  stopTimer: () => void;
  addTimeToTimer: (seconds: number) => void;
}

export const useWorkoutStore = create<WorkoutStore>((set) => ({
  isActive: false,
  startTime: null,
  exercises: [],
  activeTimerEndTime: null,

  startWorkout: () =>
    set({
      isActive: true,
      startTime: new Date(),
      exercises: [],
      activeTimerEndTime: null,
    }),

  startWorkoutFromPlan: (plannedExercises) =>
    set(() => {
      const exercises: WorkoutExercise[] = plannedExercises.map(
        (planEx, index) => {
          const timeBased = isTimeBasedExercise(planEx.name);

          const sets: WorkoutSet[] = Array.from({
            length: planEx.targetSets,
          }).map((_, setIndex) => {
            const historySet = planEx.historicalSets?.[setIndex];
            const fallbackSet =
              planEx.historicalSets?.[planEx.historicalSets.length - 1];

            return {
              id: `${Date.now()}-${index}-${setIndex}`,
              weight: historySet?.weight ?? fallbackSet?.weight ?? 0,
              reps: historySet?.reps ?? fallbackSet?.reps ?? 0,
              rpe: timeBased ? 0 : (historySet?.rpe ?? fallbackSet?.rpe ?? 8),
              restTime:
                planEx.restTime ??
                historySet?.restTime ??
                fallbackSet?.restTime ??
                90,
              completed: false,
            };
          });

          return {
            id: `${Date.now()}-${index}`,
            exerciseId: planEx.exerciseId,
            name: planEx.name,
            videoUrl: planEx.videoUrl,
            restTime: planEx.restTime || 90,
            isTimeBased: isTimeBasedExercise(planEx.name),
            sets,
          };
        },
      );

      return {
        isActive: true,
        startTime: new Date(),
        exercises,
        activeTimerEndTime: null,
      };
    }),

  endWorkout: () =>
    set({
      isActive: false,
      startTime: null,
      exercises: [],
      activeTimerEndTime: null,
    }),

  addExercise: (exerciseId, name) =>
    set((state) => ({
      exercises: [
        ...state.exercises,
        {
          id: Date.now().toString(),
          exerciseId,
          name,
          restTime: 90,
          isTimeBased: isTimeBasedExercise(name),
          sets: [],
        },
      ],
    })),

  toggleExerciseMode: (exerciseId) =>
    set((state) => ({
      exercises: state.exercises.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        const nextIsTimeBased = !ex.isTimeBased;
        return {
          ...ex,
          isTimeBased: nextIsTimeBased,
          sets: ex.sets.map((s) => ({
            ...s,
            rpe: nextIsTimeBased ? 0 : s.rpe || 8,
          })),
        };
      }),
    })),

  addSet: (exerciseId) =>
    set((state) => ({
      exercises: state.exercises.map((ex) => {
        if (ex.id === exerciseId) {
          const lastSet = ex.sets[ex.sets.length - 1];
          const newSet: WorkoutSet = {
            id: Date.now().toString(),
            weight: lastSet ? lastSet.weight : 0,
            reps: lastSet ? lastSet.reps : 0,
            rpe: ex.isTimeBased ? 0 : lastSet ? lastSet.rpe : 8,
            restTime: lastSet ? lastSet.restTime : ex.restTime || 90,
            completed: false,
          };
          return { ...ex, sets: [...ex.sets, newSet] };
        }
        return ex;
      }),
    })),

  updateSet: (exerciseId, setId, field, value) =>
    set((state) => {
      let newTimerEndTime = state.activeTimerEndTime;

      const updatedExercises = state.exercises.map((ex) => {
        if (ex.id === exerciseId) {
          if (field === "completed" && value === true) {
            const targetSet = ex.sets.find((s) => s.id === setId);
            const timeToUse = targetSet?.restTime || ex.restTime || 90;
            newTimerEndTime = Date.now() + timeToUse * 1000;
          }

          return {
            ...ex,
            sets: ex.sets.map((s) =>
              s.id === setId ? { ...s, [field]: value } : s,
            ),
          };
        }
        return ex;
      });

      return {
        exercises: updatedExercises,
        activeTimerEndTime: newTimerEndTime,
      };
    }),

  stopTimer: () => set({ activeTimerEndTime: null }),

  addTimeToTimer: (seconds) =>
    set((state) => {
      if (!state.activeTimerEndTime) return state;
      return { activeTimerEndTime: state.activeTimerEndTime + seconds * 1000 };
    }),
}));
