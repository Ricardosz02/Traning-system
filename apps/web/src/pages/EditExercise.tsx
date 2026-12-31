import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  getExerciseById,
  updateExercise,
  type ExercisePayload,
} from "../services/exerciseService";
import type { Exercise } from "../types/database.types";
import { ExerciseForm } from "../components/ExerciseForm";

export const EditExercise: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadExercise = async () => {
      if (!id) {
        setError("Brak identyfikatora ćwiczenia.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const data = await getExerciseById(id);
        setExercise(data);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : "Nie udało się pobrać danych ćwiczenia.",
        );
      } finally {
        setLoading(false);
      }
    };

    loadExercise();
  }, [id]);

  const handleUpdate = async (payload: ExercisePayload) => {
    if (!id) return;
    setSaving(true);
    try {
      await updateExercise(id, payload);
      navigate("/exercises");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="card">Ładowanie danych ćwiczenia...</div>;
  }

  if (error || !exercise) {
    return (
      <div
        className="card"
        style={{ display: "flex", flexDirection: "column", gap: "12px" }}
      >
        <div className="alert-error">
          {error ?? "Nie znaleziono ćwiczenia."}
        </div>
        <div>
          <button
            className="btn btn-secondary"
            onClick={() => navigate("/exercises")}
          >
            Powrót do katalogu
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Edycja ćwiczenia</h2>
          <p className="page-subtitle">{exercise.name}</p>
        </div>
      </div>

      <ExerciseForm
        initialData={{
          name: exercise.name,
          category: exercise.category,
          muscle_group: exercise.muscle_group ?? [],
          description: exercise.description ?? "",
          video_url: exercise.video_url ?? "",
        }}
        submitLabel="Zaktualizuj ćwiczenie"
        submitting={saving}
        onSubmit={handleUpdate}
        onCancel={() => navigate("/exercises")}
      />
    </div>
  );
};
