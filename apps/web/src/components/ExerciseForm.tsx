import React, { useState } from "react";
import type { ExerciseCategory, MuscleGroup } from "../types/database.types";
import type { ExercisePayload } from "../services/exerciseService";
import {
  CATEGORY_OPTIONS,
  MUSCLE_OPTIONS,
  extractYouTubeId,
} from "../constants/muscles";
import { MuscleMapSvg } from "./MuscleMapSvg";

interface ExerciseFormProps {
  initialData?: Partial<ExercisePayload>;
  submitLabel: string;
  submitting: boolean;
  onSubmit: (payload: ExercisePayload) => Promise<void>;
  onCancel: () => void;
}

const REGIONS: Array<"Góra" | "Środek" | "Dół"> = ["Góra", "Środek", "Dół"];

export const ExerciseForm: React.FC<ExerciseFormProps> = ({
  initialData,
  submitLabel,
  submitting,
  onSubmit,
  onCancel,
}) => {
  const [name, setName] = useState(initialData?.name ?? "");
  const [category, setCategory] = useState<ExerciseCategory>(
    initialData?.category ?? "STRENGTH",
  );
  const [muscleGroups, setMuscleGroups] = useState<MuscleGroup[]>(
    initialData?.muscle_group ?? [],
  );
  const [description, setDescription] = useState(
    initialData?.description ?? "",
  );
  const [videoUrl, setVideoUrl] = useState(initialData?.video_url ?? "");
  const [error, setError] = useState<string | null>(null);

  const trimmedVideoUrl = videoUrl.trim();
  const youtubeId = trimmedVideoUrl ? extractYouTubeId(trimmedVideoUrl) : null;
  const isVideoInvalid = Boolean(trimmedVideoUrl && !youtubeId);

  const handleMuscleToggle = (muscle: MuscleGroup) => {
    setMuscleGroups((prev) =>
      prev.includes(muscle)
        ? prev.filter((item) => item !== muscle)
        : [...prev, muscle],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Nazwa ćwiczenia jest wymagana.");
      return;
    }

    if (muscleGroups.length === 0) {
      setError("Zaznacz co najmniej jedną grupę mięśniową.");
      return;
    }

    if (isVideoInvalid) {
      setError(
        "Nieprawidłowy adres wideo YouTube. Obsługiwane formaty to m.in. youtube.com/watch?v=..., youtu.be/... oraz youtube.com/shorts/...",
      );
      return;
    }

    try {
      await onSubmit({
        name: name.trim(),
        category,
        muscle_group: muscleGroups,
        description: description.trim() || null,
        video_url: trimmedVideoUrl || null,
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Wystąpił nieoczekiwany błąd podczas zapisu.",
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} style={styles.layout}>
      <div className="card" style={styles.column}>
        <div>
          <label htmlFor="ex-name" className="label">
            Nazwa ćwiczenia *
          </label>
          <input
            id="ex-name"
            type="text"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="np. Wyciskanie sztangi na ławce płaskiej"
            required
          />
        </div>

        <div>
          <label htmlFor="ex-category" className="label">
            Kategoria *
          </label>
          <select
            id="ex-category"
            className="select"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExerciseCategory)}
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="ex-desc" className="label">
            Opis techniczny / instrukcja
          </label>
          <textarea
            id="ex-desc"
            className="textarea"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Wskazówki dotyczące pozycji wyjściowej, toru ruchu i oddychania..."
          />
        </div>

        <div>
          <label htmlFor="ex-video" className="label">
            Odnośnik wideo instruktażowego (YouTube)
          </label>
          <input
            id="ex-video"
            type="text"
            className="input"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
          />
          {isVideoInvalid && (
            <div style={styles.fieldHintError}>
              Nierozpoznany adres YouTube – popraw link lub zostaw pole puste.
            </div>
          )}
          {youtubeId && (
            <div style={styles.videoWrapper}>
              <iframe
                src={`https://www.youtube.com/embed/${youtubeId}`}
                title="Podgląd instruktażu wideo"
                style={styles.iframe}
                allowFullScreen
              />
            </div>
          )}
        </div>

        <div>
          <div style={styles.musclesHeader}>
            <span className="label" style={{ marginBottom: 0 }}>
              Grupy mięśniowe (zaznaczono: {muscleGroups.length}) *
            </span>
            {muscleGroups.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setMuscleGroups([])}
              >
                Wyczyść zaznaczenie
              </button>
            )}
          </div>

          {REGIONS.map((region) => (
            <div key={region} style={{ marginTop: "12px" }}>
              <div style={styles.regionTitle}>{region} ciała</div>
              <div style={styles.checkboxGrid}>
                {MUSCLE_OPTIONS.filter((opt) => opt.region === region).map(
                  (opt) => (
                    <label key={opt.value} style={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={muscleGroups.includes(opt.value)}
                        onChange={() => handleMuscleToggle(opt.value)}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ),
                )}
              </div>
            </div>
          ))}
        </div>

        {error && <div className="alert-error">{error}</div>}

        <div style={styles.actions}>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
          >
            {submitting ? "Zapisywanie..." : submitLabel}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={submitting}
          >
            Anuluj
          </button>
        </div>
      </div>

      <div className="card" style={styles.svgPanel}>
        <h3 style={{ margin: "0 0 6px 0", fontSize: "16px" }}>
          Interaktywna mapa mięśniowa (SVG)
        </h3>
        <p style={{ margin: "0 0 16px 0", fontSize: "13px", color: "#64748b" }}>
          Kliknij wybrane partie mięśniowe na sylwetce, aby przypisać je do
          ćwiczenia.
        </p>
        <MuscleMapSvg
          selectedMuscles={muscleGroups}
          onToggle={handleMuscleToggle}
        />
      </div>
    </form>
  );
};

const styles: Record<string, React.CSSProperties> = {
  layout: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.3fr) minmax(320px, 0.9fr)",
    gap: "20px",
    alignItems: "start",
  },
  column: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  svgPanel: {
    position: "sticky",
    top: "24px",
  },
  musclesHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottom: "1px solid #e2e8f0",
    paddingBottom: "8px",
  },
  regionTitle: {
    fontSize: "12px",
    fontWeight: 700,
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: "8px",
  },
  checkboxGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
    gap: "8px",
  },
  checkboxLabel: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "13px",
    cursor: "pointer",
  },
  fieldHintError: {
    marginTop: "6px",
    fontSize: "12px",
    color: "#b91c1c",
  },
  videoWrapper: {
    marginTop: "10px",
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
  actions: {
    display: "flex",
    gap: "10px",
    paddingTop: "6px",
  },
};
