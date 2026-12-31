import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addExercise, type ExercisePayload } from "../services/exerciseService";
import { ExerciseForm } from "../components/ExerciseForm";

export const AddExercise: React.FC = () => {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const handleCreate = async (payload: ExercisePayload) => {
    setSaving(true);
    try {
      await addExercise(payload);
      navigate("/exercises");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Dodaj nowe ćwiczenie</h2>
          <p className="page-subtitle">
            Nowa pozycja zostanie od razu udostępniona aplikacji mobilnej oraz
            generatorowi planów AI.
          </p>
        </div>
      </div>

      <ExerciseForm
        submitLabel="Zapisz ćwiczenie"
        submitting={saving}
        onSubmit={handleCreate}
        onCancel={() => navigate("/exercises")}
      />
    </div>
  );
};
