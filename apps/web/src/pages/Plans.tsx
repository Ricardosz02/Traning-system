import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  deleteTemplatePlan,
  getTemplatePlans,
  type TemplatePlanWithExercises,
} from "../services/planService";
import { getExercises } from "../services/exerciseService";
import type { Exercise, MuscleGroup } from "../types/database.types";
import { MUSCLE_LABELS, normalizeSearch } from "../constants/muscles";
import { MuscleMapSvg } from "../components/MuscleMapSvg";

const DAY_NAMES: Record<number, string> = {
  1: "Poniedziałek",
  2: "Wtorek",
  3: "Środa",
  4: "Czwartek",
  5: "Piątek",
  6: "Sobota",
  7: "Niedziela",
};

const computePlanIntensity = (
  plan: TemplatePlanWithExercises,
  exerciseMap: Map<string, Exercise>,
): Partial<Record<MuscleGroup, number>> => {
  const intensity: Partial<Record<MuscleGroup, number>> = {};

  for (const item of plan.plan_exercises) {
    const ex = exerciseMap.get(item.exercise_id);
    if (!ex) continue;
    const sets = Math.max(1, item.target_sets ?? 1);
    for (const muscle of ex.muscle_group ?? []) {
      intensity[muscle] = (intensity[muscle] ?? 0) + sets;
    }
  }

  return intensity;
};

export const Plans: React.FC = () => {
  const navigate = useNavigate();

  const [plans, setPlans] = useState<TemplatePlanWithExercises[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [previewPlan, setPreviewPlan] =
    useState<TemplatePlanWithExercises | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getTemplatePlans(), getExercises()])
      .then(([plansData, exercisesData]) => {
        if (!cancelled) {
          setPlans(plansData);
          setExercises(exercisesData);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Nie udało się pobrać szablonów planów.",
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
  }, [reloadKey]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    setReloadKey((prev) => prev + 1);
  };

  const exerciseMap = useMemo(
    () => new Map(exercises.map((ex) => [ex.id, ex])),
    [exercises],
  );

  const filteredPlans = useMemo(() => {
    const query = normalizeSearch(search.trim());
    if (!query) return plans;
    return plans.filter((p) => {
      const hayName = normalizeSearch(p.name);
      const hayDesc = normalizeSearch(p.description ?? "");
      return hayName.includes(query) || hayDesc.includes(query);
    });
  }, [plans, search]);

  const handleDelete = async (plan: TemplatePlanWithExercises) => {
    setActionError(null);
    const confirmed = window.confirm(
      `Czy na pewno chcesz usunąć szablon planu „${plan.name}”?\n\nOperacja jest nieodwracalna.`,
    );
    if (!confirmed) return;

    try {
      await deleteTemplatePlan(plan.id);
      setPlans((prev) => prev.filter((item) => item.id !== plan.id));
      if (previewPlan?.id === plan.id) {
        setPreviewPlan(null);
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Nie udało się usunąć szablonu planu.",
      );
    }
  };

  const previewIntensity = useMemo(
    () =>
      previewPlan ? computePlanIntensity(previewPlan, exerciseMap) : undefined,
    [previewPlan, exerciseMap],
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Szablony planów treningowych</h2>
          <p className="page-subtitle">
            Wzorcowe plany tygodniowe z analizą obciążenia partii mięśniowych (
            {plans.length} szablonów).
          </p>
        </div>

        <button
          className="btn btn-primary"
          onClick={() => navigate("/plans/new")}
        >
          + Nowy szablon planu
        </button>
      </div>

      <div className="card" style={{ marginBottom: "18px" }}>
        <label htmlFor="search-plans" className="label">
          Szukaj szablonu po nazwie lub opisie
        </label>
        <input
          id="search-plans"
          type="text"
          className="input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="np. Push Pull Legs, FBW 3 dni, Kalistenika..."
        />
      </div>

      {actionError && (
        <div className="alert-error" style={{ marginBottom: "16px" }}>
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="card">Ładowanie szablonów planów treningowych...</div>
      ) : error ? (
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: "12px" }}
        >
          <div className="alert-error">{error}</div>
          <div>
            <button className="btn btn-primary" onClick={handleRetry}>
              Ponów pobieranie
            </button>
          </div>
        </div>
      ) : filteredPlans.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "36px" }}>
          <p style={{ margin: "0 0 14px 0", color: "#475569" }}>
            {search.trim()
              ? "Żaden szablon planu nie pasuje do wpisanego hasła."
              : "Brak utworzonych szablonów planów treningowych."}
          </p>
          {!search.trim() && (
            <button
              className="btn btn-primary"
              onClick={() => navigate("/plans/new")}
            >
              + Utwórz pierwszy szablon
            </button>
          )}
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Nazwa szablonu</th>
                <th>Dni treningowe</th>
                <th>Ćwiczenia</th>
                <th>Serie / tydz.</th>
                <th>Data utworzenia</th>
                <th style={{ textAlign: "right" }}>Akcje</th>
              </tr>
            </thead>
            <tbody>
              {filteredPlans.map((plan) => {
                const activeDays = new Set(
                  plan.plan_exercises.map((item) => item.day_of_week),
                ).size;
                const totalSets = plan.plan_exercises.reduce(
                  (sum, item) => sum + (item.target_sets ?? 0),
                  0,
                );

                return (
                  <tr key={plan.id}>
                    <td>
                      <strong>{plan.name}</strong>
                      {plan.description && (
                        <div style={styles.descPreview}>{plan.description}</div>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-blue">
                        {activeDays} / 7 dni
                      </span>
                    </td>
                    <td>{plan.plan_exercises.length}</td>
                    <td>
                      <strong>{totalSets}</strong>
                    </td>
                    <td>
                      {new Date(plan.created_at).toLocaleDateString("pl-PL")}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ marginRight: "6px" }}
                        onClick={() => setPreviewPlan(plan)}
                      >
                        Podgląd SVG
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ marginRight: "6px" }}
                        onClick={() => navigate(`/plans/edit/${plan.id}`)}
                      >
                        Edytuj
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(plan)}
                      >
                        Usuń
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {previewPlan && (
        <div style={styles.modalBackdrop} onClick={() => setPreviewPlan(null)}>
          <div
            className="card"
            style={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={styles.modalHeader}>
              <div>
                <h3 style={{ margin: 0 }}>{previewPlan.name}</h3>
                {previewPlan.description && (
                  <p
                    style={{
                      margin: "6px 0 0 0",
                      fontSize: "13px",
                      color: "#64748b",
                    }}
                  >
                    {previewPlan.description}
                  </p>
                )}
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setPreviewPlan(null)}
              >
                Zamknij
              </button>
            </div>

            <div style={styles.modalBody}>
              {/* Harmonogram dniowy */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                  const dayItems = previewPlan.plan_exercises.filter(
                    (i) => i.day_of_week === day,
                  );
                  if (dayItems.length === 0) return null;

                  return (
                    <div key={day} style={styles.dayBox}>
                      <div style={styles.dayBoxTitle}>{DAY_NAMES[day]}</div>
                      <ul style={styles.dayList}>
                        {dayItems.map((item) => {
                          const ex = exerciseMap.get(item.exercise_id);
                          return (
                            <li key={item.id} style={styles.dayListItem}>
                              <strong>
                                {ex?.name ?? "Usunięte ćwiczenie"}
                              </strong>
                              <span
                                style={{ color: "#475569", fontSize: "13px" }}
                              >
                                {item.target_sets ?? "–"} serii ×{" "}
                                {item.target_reps ?? "–"} powt.
                                {item.rest_time
                                  ? ` • przerwa ${item.rest_time}s`
                                  : ""}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>

              <div>
                <h4 style={styles.sectionLabel}>
                  Mapa cieplna obciążenia (serie / tydz.)
                </h4>
                <MuscleMapSvg intensityMap={previewIntensity} compact />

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

                {previewIntensity && (
                  <div style={styles.breakdown}>
                    {Object.entries(previewIntensity)
                      .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
                      .map(([muscle, count]) => (
                        <div key={muscle} style={styles.breakdownRow}>
                          <span>{MUSCLE_LABELS[muscle as MuscleGroup]}</span>
                          <strong>{count} serii</strong>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  descPreview: {
    fontSize: "12px",
    color: "#64748b",
    marginTop: "3px",
    maxWidth: "360px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    zIndex: 1000,
  },
  modalContent: {
    width: "100%",
    maxWidth: "920px",
    maxHeight: "90vh",
    overflowY: "auto",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottom: "1px solid #e2e8f0",
    paddingBottom: "12px",
    marginBottom: "16px",
    gap: "12px",
  },
  modalBody: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.15fr) minmax(290px, 0.85fr)",
    gap: "24px",
    alignItems: "start",
  },
  dayBox: {
    border: "1px solid #e2e8f0",
    borderRadius: "8px",
    padding: "12px 14px",
    backgroundColor: "#f8fafc",
  },
  dayBoxTitle: {
    fontSize: "13px",
    fontWeight: 700,
    color: "#1e3a8a",
    marginBottom: "8px",
    textTransform: "uppercase",
  },
  dayList: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  dayListItem: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    fontSize: "14px",
  },
  sectionLabel: {
    margin: "0 0 10px 0",
    fontSize: "12px",
    textTransform: "uppercase",
    color: "#64748b",
    textAlign: "center",
  },
  legend: {
    display: "flex",
    justifyContent: "center",
    gap: "14px",
    fontSize: "12px",
    color: "#475569",
    marginTop: "6px",
    marginBottom: "12px",
  },
  dot: {
    display: "inline-block",
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    marginRight: "5px",
  },
  breakdown: {
    borderTop: "1px solid #e2e8f0",
    paddingTop: "10px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    fontSize: "13px",
  },
  breakdownRow: {
    display: "flex",
    justifyContent: "space-between",
  },
};
