import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getExercises } from "../services/exerciseService";
import {
  createTemplatePlan,
  getTemplatePlanById,
  updateTemplatePlan,
  type PlanExerciseInput,
} from "../services/planService";
import type { Exercise, MuscleGroup } from "../types/database.types";
import {
  CATEGORY_LABELS,
  MUSCLE_LABELS,
  normalizeSearch,
} from "../constants/muscles";
import { MuscleMapSvg } from "../components/MuscleMapSvg";

interface EditablePlanItem {
  localId: string;
  exercise_id: string;
  day_of_week: number;
  target_sets: number;
  target_reps: string;
  rest_time: number;
}

const DAYS = [
  { num: 1, short: "Pon", full: "Poniedziałek" },
  { num: 2, short: "Wt", full: "Wtorek" },
  { num: 3, short: "Śr", full: "Środa" },
  { num: 4, short: "Czw", full: "Czwartek" },
  { num: 5, short: "Pt", full: "Piątek" },
  { num: 6, short: "Sob", full: "Sobota" },
  { num: 7, short: "Nd", full: "Niedziela" },
];

const createLocalId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const PlanEditor: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);

  const [catalog, setCatalog] = useState<Exercise[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [items, setItems] = useState<EditablePlanItem[]>([]);
  const [activeDay, setActiveDay] = useState<number>(1);

  const [exerciseSearch, setExerciseSearch] = useState("");
  const [selectedExerciseId, setSelectedExerciseId] = useState("");
  const [newSets, setNewSets] = useState<number>(3);
  const [newReps, setNewReps] = useState<string>("8-12");
  const [newRest, setNewRest] = useState<number>(90);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getExercises(),
      id ? getTemplatePlanById(id) : Promise.resolve(null),
    ])
      .then(([exercisesData, planData]) => {
        if (cancelled) return;
        setCatalog(exercisesData);
        if (exercisesData.length > 0) {
          setSelectedExerciseId(exercisesData[0].id);
        }

        if (planData) {
          setName(planData.name);
          setDescription(planData.description ?? "");
          setItems(
            planData.plan_exercises.map((item) => ({
              localId: item.id || createLocalId(),
              exercise_id: item.exercise_id,
              day_of_week: item.day_of_week,
              target_sets: item.target_sets ?? 3,
              target_reps: item.target_reps ?? "10",
              rest_time: item.rest_time ?? 90,
            })),
          );
          const firstDay = planData.plan_exercises[0]?.day_of_week;
          if (firstDay) setActiveDay(firstDay);
        }
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Nie udało się załadować danych kreatora planu.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const exerciseMap = useMemo(
    () => new Map(catalog.map((ex) => [ex.id, ex])),
    [catalog],
  );

  const filteredCatalog = useMemo(() => {
    const query = normalizeSearch(exerciseSearch.trim());
    if (!query) return catalog;
    return catalog.filter((ex) => normalizeSearch(ex.name).includes(query));
  }, [catalog, exerciseSearch]);

  const activeDayItems = useMemo(
    () => items.filter((item) => item.day_of_week === activeDay),
    [items, activeDay],
  );

  const dayCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const item of items) {
      counts[item.day_of_week] = (counts[item.day_of_week] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  const intensityMap = useMemo(() => {
    const map: Partial<Record<MuscleGroup, number>> = {};
    for (const item of items) {
      const ex = exerciseMap.get(item.exercise_id);
      if (!ex) continue;
      const sets = Math.max(0, Number(item.target_sets) || 0);
      for (const muscle of ex.muscle_group ?? []) {
        map[muscle] = (map[muscle] ?? 0) + sets;
      }
    }
    return map;
  }, [items, exerciseMap]);

  const totalWeeklySets = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.target_sets) || 0), 0),
    [items],
  );

  const handleAddExerciseToDay = () => {
    setFormError(null);
    const chosenId =
      filteredCatalog.find((e) => e.id === selectedExerciseId)?.id ??
      filteredCatalog[0]?.id;

    if (!chosenId) {
      setFormError("Wybierz ćwiczenie z katalogu.");
      return;
    }

    setItems((prev) => [
      ...prev,
      {
        localId: createLocalId(),
        exercise_id: chosenId,
        day_of_week: activeDay,
        target_sets: Math.max(1, Number(newSets) || 3),
        target_reps: newReps.trim() || "10",
        rest_time: Math.max(0, Number(newRest) || 60),
      },
    ]);
  };

  const handleUpdateItem = (
    localId: string,
    patch: Partial<Omit<EditablePlanItem, "localId">>,
  ) => {
    setItems((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, ...patch } : item,
      ),
    );
  };

  const handleRemoveItem = (localId: string) => {
    setItems((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleMoveItem = (localId: string, direction: "up" | "down") => {
    setItems((prev) => {
      const dayItems = prev.filter((i) => i.day_of_week === activeDay);
      const idx = dayItems.findIndex((i) => i.localId === localId);
      if (idx === -1) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= dayItems.length) return prev;

      const reordered = [...dayItems];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(targetIdx, 0, moved);

      const otherItems = prev.filter((i) => i.day_of_week !== activeDay);
      return [...otherItems, ...reordered];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError("Nazwa szablonu planu jest wymagana.");
      return;
    }

    if (items.length === 0) {
      setFormError(
        "Dodaj co najmniej jedno ćwiczenie do wybranego dnia tygodnia.",
      );
      return;
    }

    const normalizedExercises: PlanExerciseInput[] = [];
    for (let day = 1; day <= 7; day += 1) {
      const dayList = items.filter((item) => item.day_of_week === day);
      dayList.forEach((item, index) => {
        normalizedExercises.push({
          exercise_id: item.exercise_id,
          day_of_week: day,
          order_in_day: index + 1,
          target_sets: Math.max(1, Number(item.target_sets) || 1),
          target_reps: item.target_reps.trim() || "10",
          rest_time: Math.max(0, Number(item.rest_time) || 0),
        });
      });
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        exercises: normalizedExercises,
      };

      if (isEditMode && id) {
        await updateTemplatePlan(id, payload);
      } else {
        await createTemplatePlan(payload);
      }
      navigate("/plans");
    } catch (err: unknown) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Nie udało się zapisać szablonu planu.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="card">Ładowanie kreatora szablonu planu...</div>;
  }

  if (loadError) {
    return (
      <div
        className="card"
        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      >
        <div className="alert-error">{loadError}</div>
        <div>
          <button
            className="btn btn-secondary"
            onClick={() => navigate("/plans")}
          >
            Powrót do listy szablonów
          </button>
        </div>
      </div>
    );
  }

  const activeDayObj = DAYS.find((d) => d.num === activeDay)!;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">
            {isEditMode
              ? "Edycja szablonu planu"
              : "Nowy szablon planu treningowego"}
          </h2>
          <p className="page-subtitle">
            Ułóż rozkład ćwiczeń na dni tygodnia i weryfikuj balans partii
            mięśniowych na mapie cieplnej SVG.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} style={styles.layout}>
        {/* Lewa kolumna: metadane + rozkład tygodniowy */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            className="card"
            style={{ display: "flex", flexDirection: "column", gap: "14px" }}
          >
            <div>
              <label htmlFor="plan-name" className="label">
                Nazwa szablonu planu *
              </label>
              <input
                id="plan-name"
                type="text"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="np. Push / Pull / Legs – 3 dni"
                required
              />
            </div>

            <div>
              <label htmlFor="plan-desc" className="label">
                Opis i przeznaczenie szablonu
              </label>
              <textarea
                id="plan-desc"
                className="textarea"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Dla kogo przeznaczony jest plan, poziom zaawansowania, założenia..."
              />
            </div>
          </div>

          <div className="card">
            <h3 style={{ margin: "0 0 12px 0", fontSize: "16px" }}>
              Harmonogram dni treningowych
            </h3>

            <div style={styles.daysBar}>
              {DAYS.map((day) => {
                const count = dayCounts[day.num] ?? 0;
                const isActive = activeDay === day.num;
                return (
                  <button
                    key={day.num}
                    type="button"
                    className={
                      isActive
                        ? "btn btn-primary btn-sm"
                        : "btn btn-secondary btn-sm"
                    }
                    onClick={() => setActiveDay(day.num)}
                  >
                    {day.short}
                    {count > 0 && (
                      <span
                        style={{
                          padding: "1px 6px",
                          borderRadius: "999px",
                          fontSize: "11px",
                          backgroundColor: isActive
                            ? "rgba(255,255,255,0.22)"
                            : "#e2e8f0",
                          color: isActive ? "#ffffff" : "#334155",
                        }}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div style={styles.addBox}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: "14px",
                  marginBottom: "10px",
                }}
              >
                Dodaj ćwiczenie – {activeDayObj.full}
              </div>

              <div style={styles.addGrid}>
                <div style={{ gridColumn: "1 / -1" }}>
                  <input
                    type="text"
                    className="input"
                    value={exerciseSearch}
                    onChange={(e) => setExerciseSearch(e.target.value)}
                    placeholder="Filtruj listę ćwiczeń po nazwie..."
                    style={{ marginBottom: "8px" }}
                  />
                  <select
                    className="select"
                    value={
                      filteredCatalog.some((e) => e.id === selectedExerciseId)
                        ? selectedExerciseId
                        : (filteredCatalog[0]?.id ?? "")
                    }
                    onChange={(e) => setSelectedExerciseId(e.target.value)}
                  >
                    {filteredCatalog.length === 0 ? (
                      <option value="">Brak pasujących ćwiczeń</option>
                    ) : (
                      filteredCatalog.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name} ({CATEGORY_LABELS[ex.category]})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="label">Serie</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    className="input"
                    value={newSets}
                    onChange={(e) => setNewSets(Number(e.target.value))}
                  />
                </div>

                <div>
                  <label className="label">Powtórzenia / czas</label>
                  <input
                    type="text"
                    className="input"
                    value={newReps}
                    onChange={(e) => setNewReps(e.target.value)}
                    placeholder="np. 8-12 lub 45s"
                  />
                </div>

                <div>
                  <label className="label">Przerwa (sek.)</label>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    step={15}
                    className="input"
                    value={newRest}
                    onChange={(e) => setNewRest(Number(e.target.value))}
                  />
                </div>

                <div style={{ alignSelf: "end" }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ width: "100%" }}
                    onClick={handleAddExerciseToDay}
                    disabled={filteredCatalog.length === 0}
                  >
                    + Dodaj do dnia
                  </button>
                </div>
              </div>
            </div>

            {activeDayItems.length === 0 ? (
              <div style={styles.emptyDay}>
                Brak ćwiczeń dla dnia: <strong>{activeDayObj.full}</strong>{" "}
                (dzień regeneracyjny).
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                {activeDayItems.map((item, idx) => {
                  const ex = exerciseMap.get(item.exercise_id);
                  return (
                    <div key={item.localId} style={styles.itemRow}>
                      <div style={{ flex: "1 1 200px" }}>
                        <div style={{ fontWeight: 600, fontSize: "14px" }}>
                          {idx + 1}. {ex?.name ?? "Nieznane ćwiczenie"}
                        </div>
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#64748b",
                            marginTop: "2px",
                          }}
                        >
                          {(ex?.muscle_group ?? [])
                            .map((m) => MUSCLE_LABELS[m])
                            .join(", ")}
                        </div>
                      </div>

                      <div style={styles.itemControls}>
                        <div style={{ width: "68px" }}>
                          <span style={styles.miniLabel}>Serie</span>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            className="input"
                            style={{ padding: "5px 8px" }}
                            value={item.target_sets}
                            onChange={(e) =>
                              handleUpdateItem(item.localId, {
                                target_sets: Number(e.target.value),
                              })
                            }
                          />
                        </div>

                        <div style={{ width: "92px" }}>
                          <span style={styles.miniLabel}>Powt. / czas</span>
                          <input
                            type="text"
                            className="input"
                            style={{ padding: "5px 8px" }}
                            value={item.target_reps}
                            onChange={(e) =>
                              handleUpdateItem(item.localId, {
                                target_reps: e.target.value,
                              })
                            }
                          />
                        </div>

                        <div style={{ width: "76px" }}>
                          <span style={styles.miniLabel}>Przerwa (s)</span>
                          <input
                            type="number"
                            min={0}
                            max={600}
                            step={15}
                            className="input"
                            style={{ padding: "5px 8px" }}
                            value={item.rest_time}
                            onChange={(e) =>
                              handleUpdateItem(item.localId, {
                                rest_time: Number(e.target.value),
                              })
                            }
                          />
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: "4px",
                            alignSelf: "end",
                          }}
                        >
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={idx === 0}
                            onClick={() => handleMoveItem(item.localId, "up")}
                            title="Przesuń w górę"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={idx === activeDayItems.length - 1}
                            onClick={() => handleMoveItem(item.localId, "down")}
                            title="Przesuń w dół"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleRemoveItem(item.localId)}
                            title="Usuń z dnia"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {formError && (
              <div className="alert-error" style={{ marginTop: "16px" }}>
                {formError}
              </div>
            )}

            <div style={styles.actions}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving
                  ? "Zapisywanie..."
                  : isEditMode
                    ? "Zaktualizuj szablon"
                    : "Zapisz szablon planu"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => navigate("/plans")}
                disabled={saving}
              >
                Anuluj
              </button>
            </div>
          </div>
        </div>

        <div className="card" style={styles.svgPanel}>
          <h3 style={{ margin: "0 0 6px 0", fontSize: "16px" }}>
            Mapa cieplna obciążenia (SVG)
          </h3>
          <p
            style={{ margin: "0 0 14px 0", fontSize: "13px", color: "#64748b" }}
          >
            Podsumowanie tygodniowe:{" "}
            <strong>{Object.keys(dayCounts).length} dni</strong> •{" "}
            <strong>{items.length} ćwiczeń</strong> •{" "}
            <strong>{totalWeeklySets} serii</strong>
          </p>

          <MuscleMapSvg intensityMap={intensityMap} />

          <div style={styles.legend}>
            <span>
              <i style={{ ...styles.dot, backgroundColor: "#fbbf24" }} />
              Niskie
            </span>
            <span>
              <i style={{ ...styles.dot, backgroundColor: "#f97316" }} />
              Średnie
            </span>
            <span>
              <i style={{ ...styles.dot, backgroundColor: "#dc2626" }} />
              Wysokie
            </span>
          </div>

          {Object.keys(intensityMap).length > 0 && (
            <div style={styles.breakdown}>
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#64748b",
                  textTransform: "uppercase",
                  marginBottom: "6px",
                }}
              >
                Rozkład serii na partie
              </div>
              {Object.entries(intensityMap)
                .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
                .map(([muscle, sets]) => (
                  <div key={muscle} style={styles.breakdownRow}>
                    <span>{MUSCLE_LABELS[muscle as MuscleGroup]}</span>
                    <strong>{sets} serii / tydz.</strong>
                  </div>
                ))}
            </div>
          )}
        </div>
      </form>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  layout: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.35fr) minmax(330px, 0.85fr)",
    gap: "20px",
    alignItems: "start",
  },
  daysBar: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    marginBottom: "16px",
  },
  addBox: {
    backgroundColor: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    padding: "14px",
    marginBottom: "16px",
  },
  addGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
    gap: "10px",
  },
  emptyDay: {
    padding: "24px",
    textAlign: "center",
    fontSize: "14px",
    color: "#64748b",
    backgroundColor: "#f8fafc",
    borderRadius: "8px",
    border: "1px dashed #cbd5e1",
  },
  itemRow: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    padding: "12px",
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    backgroundColor: "#ffffff",
  },
  itemControls: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    alignItems: "flex-end",
  },
  miniLabel: {
    display: "block",
    fontSize: "11px",
    color: "#64748b",
    marginBottom: "3px",
    fontWeight: 600,
  },
  actions: {
    display: "flex",
    gap: "10px",
    marginTop: "20px",
    paddingTop: "14px",
    borderTop: "1px solid #e2e8f0",
  },
  svgPanel: {
    position: "sticky",
    top: "24px",
  },
  legend: {
    display: "flex",
    justifyContent: "center",
    gap: "14px",
    fontSize: "12px",
    color: "#475569",
    marginTop: "8px",
  },
  dot: {
    display: "inline-block",
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    marginRight: "5px",
  },
  breakdown: {
    marginTop: "14px",
    paddingTop: "12px",
    borderTop: "1px solid #e2e8f0",
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    fontSize: "13px",
  },
  breakdownRow: {
    display: "flex",
    justifyContent: "space-between",
  },
};
