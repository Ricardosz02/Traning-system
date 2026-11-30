import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useAuth } from "../contexts/AuthContext";
import { createPlanWithExercises } from "../services/planService";
import { ExerciseSelectorModal } from "../components/ExerciseSelectorModal";
import { Exercise } from "../services/exerciseService";
import { useThemeStore } from "../store/themeStore";
import { colors } from "../theme/colors";

interface DraftExercise {
  exercise_id: string;
  name: string;
  day_of_week: number;
  target_sets: number;
  target_reps: string;
  rest_time: number;
}

const DAYS = [
  { id: 1, name: "Pon" },
  { id: 2, name: "Wto" },
  { id: 3, name: "Śro" },
  { id: 4, name: "Czw" },
  { id: 5, name: "Pią" },
  { id: 6, name: "Sob" },
  { id: 7, name: "Nie" },
];

export const CreatePlanScreen = () => {
  const navigation = useNavigation();
  const route = useRoute<any>();
  const { user } = useAuth();

  const { isDarkMode } = useThemeStore();
  const theme = isDarkMode ? colors.dark : colors.light;

  const [planName, setPlanName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedDay, setSelectedDay] = useState(1);
  const [draftExercises, setDraftExercises] = useState<DraftExercise[]>([]);

  const [isModalVisible, setModalVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editSets, setEditSets] = useState("3");
  const [editReps, setEditReps] = useState("8-12");
  const [editRestTime, setEditRestTime] = useState("90");

  useEffect(() => {
    if (route.params?.generatedPlan && route.params?.isFromAI) {
      const aiExercises: DraftExercise[] = route.params.generatedPlan.map(
        (ex: any) => {
          const parsedDay = Number(ex.day_of_week);
          const validDay =
            parsedDay >= 1 && parsedDay <= 7 ? parsedDay : selectedDay;

          return {
            exercise_id: ex.exercise_id,
            name: ex.name,
            day_of_week: validDay,
            target_sets: Number(ex.target_sets) || 3,
            target_reps: String(ex.target_reps || "8-12"),
            rest_time: Number(ex.rest_time) || 90,
          };
        },
      );

      setDraftExercises(aiExercises);

      if (aiExercises.length > 0) {
        const firstDay = Math.min(...aiExercises.map((e) => e.day_of_week));
        setSelectedDay(firstDay);
      }

      (navigation as any).setParams({
        generatedPlan: undefined,
        isFromAI: undefined,
      });
    }
  }, [route.params?.generatedPlan, route.params?.isFromAI, navigation]);

  const handleAddExercise = (exercise: Exercise) => {
    setDraftExercises((prev) => [
      ...prev,
      {
        exercise_id: exercise.id,
        name: exercise.name,
        day_of_week: selectedDay,
        target_sets: 3,
        target_reps: "8-12",
        rest_time: 90,
      },
    ]);
  };

  const handleRemoveExercise = (indexToRemove: number) => {
    setDraftExercises((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const openEditModal = (index: number) => {
    const ex = draftExercises[index];
    setEditSets(ex.target_sets.toString());
    setEditReps(ex.target_reps);
    setEditRestTime(ex.rest_time ? ex.rest_time.toString() : "90");
    setEditingIndex(index);
  };

  const saveExerciseEdit = () => {
    if (editingIndex === null) return;

    const parsedSets = parseInt(editSets);
    const parsedRest = parseInt(editRestTime) || 90;

    if (isNaN(parsedSets) || parsedSets <= 0) {
      Alert.alert("Błąd", "Liczba serii musi być większa od 0.");
      return;
    }
    if (!editReps.trim()) {
      Alert.alert("Błąd", "Podaj zakres powtórzeń (np. 8-12).");
      return;
    }

    setDraftExercises((prev) => {
      const updated = [...prev];
      updated[editingIndex] = {
        ...updated[editingIndex],
        target_sets: parsedSets,
        target_reps: editReps.trim(),
        rest_time: parsedRest,
      };
      return updated;
    });
    setEditingIndex(null);
  };

  const handleSavePlan = async () => {
    if (!user?.id) return;
    if (!planName.trim()) {
      Alert.alert("Błąd", "Podaj nazwę planu treningowego.");
      return;
    }
    if (draftExercises.length === 0) {
      Alert.alert("Błąd", "Dodaj przynajmniej jedno ćwiczenie do planu.");
      return;
    }

    setIsSaving(true);
    try {
      const exercisesByDay = draftExercises.reduce(
        (acc, curr) => {
          const day = curr.day_of_week;
          if (!acc[day]) acc[day] = [];
          acc[day].push(curr);
          return acc;
        },
        {} as Record<number, DraftExercise[]>,
      );

      const finalExercises: Array<{
        exercise_id: string;
        day_of_week: number;
        target_sets: number;
        target_reps: string;
        rest_time: number;
        order_in_day: number;
      }> = [];

      Object.values(exercisesByDay).forEach((dayExercises) => {
        dayExercises.forEach((ex, index) => {
          finalExercises.push({
            exercise_id: ex.exercise_id,
            day_of_week: ex.day_of_week,
            target_sets: ex.target_sets,
            target_reps: ex.target_reps,
            rest_time: ex.rest_time,
            order_in_day: index + 1,
          });
        });
      });

      await createPlanWithExercises(
        user.id,
        planName,
        description,
        finalExercises,
      );
      Alert.alert("Sukces", "Plan został zapisany!");
      navigation.goBack();
    } catch (error: any) {
      Alert.alert("Błąd zapisu", error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const visibleExercises = draftExercises
    .map((ex, idx) => ({ ...ex, originalIndex: idx }))
    .filter((ex) => ex.day_of_week === selectedDay);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.surface }}>
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View
          style={[
            styles.header,
            { backgroundColor: theme.surface, borderBottomColor: theme.border },
          ]}
        >
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={[styles.cancelText, { color: theme.textMuted }]}>
              Anuluj
            </Text>
          </TouchableOpacity>
          <Text style={[styles.title, { color: theme.text }]}>
            Kreator Planu
          </Text>
          <TouchableOpacity onPress={handleSavePlan} disabled={isSaving}>
            {isSaving ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <Text style={[styles.saveText, { color: theme.primary }]}>
                Zapisz
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content}>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.text }]}>
              Nazwa planu *
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              value={planName}
              onChangeText={setPlanName}
              placeholder="np. FBW 3-dniowy"
              placeholderTextColor={theme.textMuted}
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.text }]}>
              Krótki opis
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              value={description}
              onChangeText={setDescription}
              placeholder="Opcjonalnie..."
              placeholderTextColor={theme.textMuted}
            />
          </View>

          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Harmonogram tygodniowy
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.daysScroll}
          >
            {DAYS.map((day) => {
              const countForDay = draftExercises.filter(
                (ex) => ex.day_of_week === day.id,
              ).length;

              return (
                <TouchableOpacity
                  key={day.id}
                  style={[
                    styles.dayBadge,
                    {
                      backgroundColor: theme.surface,
                      borderColor:
                        countForDay > 0 ? theme.primary : theme.border,
                      borderWidth: 1,
                    },
                    selectedDay === day.id && {
                      backgroundColor: theme.primary,
                      borderColor: theme.primary,
                    },
                  ]}
                  onPress={() => setSelectedDay(day.id)}
                >
                  <Text
                    style={[
                      styles.dayText,
                      { color: theme.text },
                      selectedDay === day.id && { color: theme.primaryText },
                    ]}
                  >
                    {day.name}
                    {countForDay > 0 ? ` (${countForDay})` : ""}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View
            style={[styles.dayContainer, { backgroundColor: theme.surface }]}
          >
            <Text style={[styles.dayTitle, { color: theme.text }]}>
              Ćwiczenia - {DAYS.find((d) => d.id === selectedDay)?.name}
            </Text>

            {visibleExercises.length === 0 ? (
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                Dzień wolny. Brak zaplanowanych ćwiczeń.
              </Text>
            ) : (
              visibleExercises.map((ex) => (
                <View
                  key={ex.originalIndex}
                  style={[
                    styles.exerciseCardWrapper,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <TouchableOpacity
                    style={{ flex: 1 }}
                    onPress={() => openEditModal(ex.originalIndex)}
                  >
                    <Text style={[styles.exName, { color: theme.text }]}>
                      {ex.name}
                    </Text>
                    <Text
                      style={[styles.exDetails, { color: theme.textMuted }]}
                    >
                      Serie: {ex.target_sets} | Powtórzenia: {ex.target_reps} |
                      Przerwa: {ex.rest_time}s
                    </Text>
                    <Text
                      style={[
                        styles.editHint,
                        { color: theme.textMuted, opacity: 0.7 },
                      ]}
                    >
                      Kliknij, aby edytować
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleRemoveExercise(ex.originalIndex)}
                    style={styles.removeBtn}
                  >
                    <Text style={[styles.removeText, { color: theme.danger }]}>
                      X
                    </Text>
                  </TouchableOpacity>
                </View>
              ))
            )}

            <TouchableOpacity
              style={[styles.addButton, { backgroundColor: theme.badgeBg }]}
              onPress={() => setModalVisible(true)}
            >
              <Text style={[styles.addButtonText, { color: theme.badgeText }]}>
                + Dodaj ćwiczenie do{" "}
                {DAYS.find((d) => d.id === selectedDay)?.name}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.customPlanButton,
              { backgroundColor: theme.secondary },
            ]}
            onPress={() => (navigation as any).navigate("WorkoutCreator")}
          >
            <Text
              style={[
                styles.customPlanButtonText,
                { color: theme.primaryText },
              ]}
            >
              + Stwórz własny plan
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.aiButton, { backgroundColor: "#2845eb" }]}
            onPress={() => (navigation as any).navigate("AiGeneratorScreen")}
          >
            <Text style={[styles.aiButtonText, { color: theme.primaryText }]}>
              Wygeneruj plan z AI
            </Text>
          </TouchableOpacity>
        </ScrollView>

        <ExerciseSelectorModal
          visible={isModalVisible}
          onClose={() => setModalVisible(false)}
          onSelect={handleAddExercise}
        />

        <Modal visible={editingIndex !== null} animationType="fade" transparent>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.modalOverlay}
          >
            <View
              style={[styles.modalContent, { backgroundColor: theme.surface }]}
            >
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                Edytuj parametry
              </Text>
              <Text style={[styles.modalSubtitle, { color: theme.textMuted }]}>
                {editingIndex !== null
                  ? draftExercises[editingIndex]?.name
                  : ""}
              </Text>

              <Text style={[styles.label, { color: theme.text }]}>
                Liczba serii
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                value={editSets}
                onChangeText={setEditSets}
                keyboardType="numeric"
                placeholderTextColor={theme.textMuted}
              />

              <Text style={[styles.label, { color: theme.text }]}>
                Zakres powtórzeń (np. 8-12)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                value={editReps}
                onChangeText={setEditReps}
                placeholderTextColor={theme.textMuted}
              />

              <Text style={[styles.label, { color: theme.text }]}>
                Przerwa (sekundy)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                value={editRestTime}
                onChangeText={setEditRestTime}
                keyboardType="numeric"
                placeholder="np. 90"
                placeholderTextColor={theme.textMuted}
              />

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  onPress={() => setEditingIndex(null)}
                  style={styles.modalCancelBtn}
                >
                  <Text
                    style={[styles.modalCancelText, { color: theme.textMuted }]}
                  >
                    Anuluj
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={saveExerciseEdit}
                  style={[
                    styles.modalSaveBtn,
                    { backgroundColor: theme.primary },
                  ]}
                >
                  <Text
                    style={[styles.modalSaveText, { color: theme.primaryText }]}
                  >
                    Zapisz
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 20,
    paddingTop: 10,
    borderBottomWidth: 1,
    alignItems: "center",
  },
  cancelText: { fontSize: 16 },
  title: { fontSize: 18, fontWeight: "bold" },
  saveText: { fontSize: 16, fontWeight: "bold" },
  content: { padding: 20 },
  inputGroup: { marginBottom: 15 },
  label: { fontSize: 14, fontWeight: "bold", marginBottom: 5 },
  input: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    fontSize: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 10,
    marginBottom: 10,
  },
  daysScroll: { flexDirection: "row", marginBottom: 20 },
  dayBadge: {
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
    marginRight: 10,
  },
  dayText: { fontWeight: "bold" },
  dayContainer: {
    padding: 15,
    borderRadius: 10,
    minHeight: 200,
  },
  dayTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 15,
  },
  emptyText: {
    fontStyle: "italic",
    marginBottom: 20,
    textAlign: "center",
  },
  exerciseCardWrapper: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
  },
  exName: { fontSize: 15, fontWeight: "bold" },
  exDetails: { fontSize: 13, marginTop: 4, fontWeight: "500" },
  editHint: { fontSize: 11, marginTop: 4 },
  removeBtn: { padding: 10, paddingRight: 0 },
  removeText: { fontWeight: "bold", fontSize: 18 },
  addButton: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  addButtonText: { fontWeight: "bold" },
  customPlanButton: {
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 30,
    marginBottom: 15,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  customPlanButtonText: {
    fontWeight: "bold",
    fontSize: 15,
  },
  aiButton: {
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 40,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  aiButtonText: {
    fontWeight: "bold",
    fontSize: 15,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    padding: 20,
    borderRadius: 12,
    width: "85%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 5,
  },
  modalSubtitle: { fontSize: 14, marginBottom: 20 },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 10,
  },
  modalCancelBtn: { padding: 10, marginRight: 10 },
  modalCancelText: { fontWeight: "bold", fontSize: 16 },
  modalSaveBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  modalSaveText: { fontWeight: "bold", fontSize: 16 },
});
