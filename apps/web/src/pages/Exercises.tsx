import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { deleteExercise, getExercises } from "../services/exerciseService";
import type {
  Exercise,
  ExerciseCategory,
  MuscleGroup,
} from "../types/database.types";
import {
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  MUSCLE_LABELS,
  MUSCLE_OPTIONS,
  extractYouTubeId,
  normalizeSearch,
} from "../constants/muscles";
import { MuscleMapSvg } from "../components/MuscleMapSvg";

export const Exercises: React.FC = () => {
  const navigate = useNavigate();

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ExerciseCategory | "">(
    "",
  );
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | "">("");
  const [previewExercise, setPreviewExercise] = useState<Exercise | null>(null);

  useEffect(() => {
    let cancelled = false;

    getExercises()
      .then((data) => {
        if (!cancelled) {
          setExercises(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Nie udało się pobrać katalogu ćwiczeń.",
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

  const filteredExercises = useMemo(() => {
    const query = normalizeSearch(search.trim());

    return exercises.filter((ex) => {
      if (categoryFilter && ex.category !== categoryFilter) {
        return false;
      }
      if (muscleFilter && !(ex.muscle_group ?? []).includes(muscleFilter)) {
        return false;
      }
      if (query) {
        const hayName = normalizeSearch(ex.name);
        const hayDesc = normalizeSearch(ex.description ?? "");
        if (!hayName.includes(query) && !hayDesc.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [exercises, search, categoryFilter, muscleFilter]);

  const hasActiveFilters = Boolean(
    search.trim() || categoryFilter || muscleFilter,
  );

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("");
    setMuscleFilter("");
  };

  const handleDelete = async (exercise: Exercise) => {
    setActionError(null);
    const confirmed = window.confirm(
      `Czy na pewno chcesz usunąć ćwiczenie „${exercise.name}”?\n\nOperacja jest nieodwracalna.`,
    );
    if (!confirmed) return;

    try {
      await deleteExercise(exercise.id);
      setExercises((prev) => prev.filter((item) => item.id !== exercise.id));
      if (previewExercise?.id === exercise.id) {
        setPreviewExercise(null);
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Nie udało się usunąć ćwiczenia.",
      );
    }
  };

  const getCategoryBadgeClass = (category: ExerciseCategory) => {
    if (category === "STRENGTH") return "badge badge-blue";
    if (category === "CALISTHENICS") return "badge badge-green";
    return "badge badge-amber";
  };

  const previewVideoId = previewExercise?.video_url
    ? extractYouTubeId(previewExercise.video_url)
    : null;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Globalna baza ćwiczeń</h2>
          <p className="page-subtitle">
            Katalog współdzielony z aplikacją mobilną oraz generatorem planów AI
            ({exercises.length} pozycji).
          </p>
        </div>

        <button
          className="btn btn-primary"
          onClick={() => navigate("/add-exercise")}
        >
          + Dodaj ćwiczenie
        </button>
      </div>

      <div className="card" style={styles.filtersBar}>
        <div style={{ flex: "2 1 240px" }}>
          <label htmlFor="search-ex" className="label">
            Szukaj po nazwie lub opisie
          </label>
          <input
            id="search-ex"
            type="text"
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="np. wyciskanie, podciąganie, przysiady..."
          />
        </div>

        <div style={{ flex: "1 1 180px" }}>
          <label htmlFor="filter-cat" className="label">
            Kategoria
          </label>
          <select
            id="filter-cat"
            className="select"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as ExerciseCategory | "")
            }
          >
            <option value="">Wszystkie kategorie</option>
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div style={{ flex: "1 1 200px" }}>
          <label htmlFor="filter-muscle" className="label">
            Grupa mięśniowa
          </label>
          <select
            id="filter-muscle"
            className="select"
            value={muscleFilter}
            onChange={(e) =>
              setMuscleFilter(e.target.value as MuscleGroup | "")
            }
          >
            <option value="">Wszystkie partie</option>
            {MUSCLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <div style={{ alignSelf: "flex-end" }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={clearFilters}
            >
              Wyczyść filtry
            </button>
          </div>
        )}
      </div>

      {actionError && (
        <div className="alert-error" style={{ marginBottom: "16px" }}>
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="card">Ładowanie katalogu ćwiczeń...</div>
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
      ) : filteredExercises.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "32px" }}>
          <p style={{ margin: "0 0 12px 0", color: "#475569" }}>
            {hasActiveFilters
              ? "Żadne ćwiczenie nie spełnia wybranych kryteriów filtrowania."
              : "Brak ćwiczeń w bazie danych."}
          </p>
          {hasActiveFilters && (
            <button className="btn btn-secondary" onClick={clearFilters}>
              Wyczyść filtry
            </button>
          )}
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Nazwa ćwiczenia</th>
                <th>Kategoria</th>
                <th>Partie mięśniowe</th>
                <th>Wideo</th>
                <th style={{ textAlign: "right" }}>Akcje</th>
              </tr>
            </thead>
            <tbody>
              {filteredExercises.map((ex) => {
                const muscles = ex.muscle_group ?? [];
                const hasVideo = Boolean(ex.video_url?.trim());

                return (
                  <tr key={ex.id}>
                    <td>
                      <strong>{ex.name}</strong>
                      {ex.description && (
                        <div style={styles.descPreview}>{ex.description}</div>
                      )}
                    </td>
                    <td>
                      <span className={getCategoryBadgeClass(ex.category)}>
                        {CATEGORY_LABELS[ex.category] ?? ex.category}
                      </span>
                    </td>
                    <td>
                      <div style={styles.muscleTags}>
                        {muscles.map((m) => (
                          <span key={m} className="badge badge-slate">
                            {MUSCLE_LABELS[m] ?? m}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      {hasVideo ? (
                        <span className="badge badge-green">Tak</span>
                      ) : (
                        <span className="badge badge-slate">Brak</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ marginRight: "6px" }}
                        onClick={() => setPreviewExercise(ex)}
                      >
                        Podgląd
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ marginRight: "6px" }}
                        onClick={() => navigate(`/edit-exercise/${ex.id}`)}
                      >
                        Edytuj
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(ex)}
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

      {previewExercise && (
        <div
          style={styles.modalBackdrop}
          onClick={() => setPreviewExercise(null)}
        >
          <div
            className="card"
            style={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={styles.modalHeader}>
              <div>
                <h3 style={{ margin: 0 }}>{previewExercise.name}</h3>
                <span
                  className={getCategoryBadgeClass(previewExercise.category)}
                  style={{ marginTop: "6px" }}
                >
                  {CATEGORY_LABELS[previewExercise.category]}
                </span>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => setPreviewExercise(null)}
              >
                Zamknij
              </button>
            </div>

            <div style={styles.modalBody}>
              <div>
                <h4 style={styles.sectionLabel}>Opis techniczny</h4>
                <p style={{ margin: "0 0 16px 0", fontSize: "14px" }}>
                  {previewExercise.description || "Brak opisu technicznego."}
                </p>

                <h4 style={styles.sectionLabel}>Zaangażowane partie</h4>
                <div style={{ ...styles.muscleTags, marginBottom: "16px" }}>
                  {(previewExercise.muscle_group ?? []).map((m) => (
                    <span key={m} className="badge badge-blue">
                      {MUSCLE_LABELS[m] ?? m}
                    </span>
                  ))}
                </div>

                {previewVideoId ? (
                  <div>
                    <h4 style={styles.sectionLabel}>Materiał wideo</h4>
                    <div style={styles.videoWrapper}>
                      <iframe
                        src={`https://www.youtube.com/embed/${previewVideoId}`}
                        title={previewExercise.name}
                        style={styles.iframe}
                        allowFullScreen
                      />
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: "13px", color: "#64748b" }}>
                    Brak przypisanego materiału wideo.
                  </p>
                )}
              </div>

              <div style={{ textAlign: "center" }}>
                <h4 style={styles.sectionLabel}>Sylwetka anatomiczna (SVG)</h4>
                <MuscleMapSvg
                  selectedMuscles={previewExercise.muscle_group ?? []}
                  compact
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  filtersBar: {
    display: "flex",
    flexWrap: "wrap",
    gap: "14px",
    marginBottom: "18px",
  },
  descPreview: {
    fontSize: "12px",
    color: "#64748b",
    marginTop: "3px",
    maxWidth: "360px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  muscleTags: {
    display: "flex",
    flexWrap: "wrap",
    gap: "4px",
    maxWidth: "320px",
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
    maxWidth: "820px",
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
  },
  modalBody: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.1fr) minmax(260px, 0.9fr)",
    gap: "20px",
    alignItems: "start",
  },
  sectionLabel: {
    margin: "0 0 6px 0",
    fontSize: "12px",
    textTransform: "uppercase",
    color: "#64748b",
  },
  videoWrapper: {
    borderRadius: "8px",
    overflow: "hidden",
    border: "1px solid #cbd5e1",
    aspectRatio: "16 / 9",
  },
  iframe: {
    width: "100%",
    height: "100%",
    border: "none",
  },
};
