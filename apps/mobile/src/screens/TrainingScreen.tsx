import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  SafeAreaView,
  StatusBar,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useWorkoutStore } from "../store/workoutStore";
import { SetRow } from "../components/SetRow";
import { ExerciseSelectorModal } from "../components/ExerciseSelectorModal";
import { useAuth } from "../contexts/AuthContext";
import {
  saveWorkoutSession,
  fetchLastExerciseSets,
} from "../services/workoutService";
import {
  fetchUserDashboardData,
  fetchCustomUserPlans,
  fetchCustomWorkoutItems,
} from "../services/planService";
import { supabase } from "../lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import YoutubePlayer from "react-native-youtube-iframe";
import { useSettingsStore } from "../store/settingsStore";
import { RestTimerBar } from "../components/RestTimerBar";
import { useThemeStore } from "../store/themeStore";
import { colors } from "../theme/colors";
import { AppStackParamList } from "../types/navigation.types";

const DAY_NAMES: Record<number, string> = {
  1: "Poniedziałek",
  2: "Wtorek",
  3: "Środa",
  4: "Czwartek",
  5: "Piątek",
  6: "Sobota",
  7: "Niedziela",
};

const formatExerciseCount = (count: number): string => {
  if (count === 1) return "1 ćwiczenie";
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} ćwiczenia`;
  }
  return `${count} ćwiczeń`;
};

const formatStopwatch = (totalSeconds: number): string => {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
};

const formatSummaryDuration = (totalSeconds: number): string => {
  const minutes = Math.max(1, Math.round(totalSeconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
};

const getYoutubeVideoId = (url?: string) => {
  if (!url) return null;
  const regExp =
    /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|shorts\/)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
};

interface DashboardPlan {
  planId: string;
  planName: string;
  day: number;
  exercises: any[];
  isCustom: boolean;
}

interface WorkoutSummary {
  durationText: string;
  totalVolumeKg: number;
  completedSets: number;
  exercisesCount: number;
  avgRpe: number | null;
}

export const TrainingScreen = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();

  const { isDarkMode } = useThemeStore();
  const theme = isDarkMode ? colors.dark : colors.light;

  const {
    isActive,
    startTime,
    startWorkout,
    startWorkoutFromPlan,
    endWorkout,
    exercises,
    addSet,
    toggleExerciseMode,
  } = useWorkoutStore();

  const [isModalVisible, setModalVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(true);

  const [todayPlans, setTodayPlans] = useState<DashboardPlan[]>([]);
  const [otherPlans, setOtherPlans] = useState<DashboardPlan[]>([]);

  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [activeVideoTitle, setActiveVideoTitle] = useState<string>("");

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [summaryData, setSummaryData] = useState<WorkoutSummary | null>(null);

  const currentJsDay = new Date().getDay();
  const currentDayOfWeek = currentJsDay === 0 ? 7 : currentJsDay;

  const { weightUnit } = useSettingsStore();

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      if (!isActive && user) {
        loadDashboardData();
      }
    });
    return unsubscribe;
  }, [navigation, isActive, user]);

  useEffect(() => {
    if (!isActive || !startTime) {
      setElapsedSeconds(0);
      return;
    }

    const startMs = new Date(startTime).getTime();
    const updateTimer = () => {
      setElapsedSeconds(Math.floor((Date.now() - startMs) / 1000));
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [isActive, startTime]);

  useEffect(() => {
    if (isActive && exercises.length > 0) {
      loadVideoUrlsForExercises();
    }
  }, [isActive, exercises.length]);

  const loadVideoUrlsForExercises = async () => {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const validIds = exercises
      .map((ex) => (ex as any).exerciseId || ex.id)
      .filter((id) => id && uuidRegex.test(id));

    if (validIds.length === 0) return;

    try {
      const { data, error } = await supabase
        .from("exercises")
        .select("id, video_url")
        .in("id", validIds)
        .not("video_url", "is", null);

      if (error) throw error;

      const urlsMapping: Record<string, string> = {};
      data?.forEach((row) => {
        if (row.video_url) urlsMapping[row.id] = row.video_url;
      });
      setVideoUrls(urlsMapping);
    } catch (error) {
      console.error("Błąd pobierania linków wideo:", error);
    }
  };

  const loadDashboardData = async () => {
    if (!user) return;
    setIsLoadingDashboard(true);
    try {
      const standardData = await fetchUserDashboardData(user.id);
      const customPlans = await fetchCustomUserPlans(user.id);

      const todayTemp: DashboardPlan[] = [];
      const otherTemp: DashboardPlan[] = [];

      standardData?.forEach((plan) => {
        const days = [
          ...new Set(plan.plan_exercises.map((pe: any) => pe.day_of_week)),
        ];

        if (days.includes(currentDayOfWeek)) {
          todayTemp.push({
            planId: plan.id,
            planName: plan.name,
            day: currentDayOfWeek,
            exercises: plan.plan_exercises.filter(
              (pe: any) => pe.day_of_week === currentDayOfWeek,
            ),
            isCustom: false,
          });
        }

        days.forEach((day) => {
          if (day !== currentDayOfWeek) {
            otherTemp.push({
              planId: plan.id,
              planName: plan.name,
              day: day as number,
              exercises: plan.plan_exercises.filter(
                (pe: any) => pe.day_of_week === day,
              ),
              isCustom: false,
            });
          }
        });
      });

      for (const customPlan of customPlans) {
        const items = await fetchCustomWorkoutItems(customPlan.id);

        if (items && items.length > 0) {
          const days = [...new Set(items.map((pe: any) => pe.day_of_week))];

          if (days.includes(currentDayOfWeek)) {
            todayTemp.push({
              planId: customPlan.id,
              planName: customPlan.name,
              day: currentDayOfWeek,
              exercises: items.filter(
                (pe: any) => pe.day_of_week === currentDayOfWeek,
              ),
              isCustom: true,
            });
          }

          days.forEach((day) => {
            if (day !== currentDayOfWeek) {
              otherTemp.push({
                planId: customPlan.id,
                planName: customPlan.name,
                day: day as number,
                exercises: items.filter((pe: any) => pe.day_of_week === day),
                isCustom: true,
              });
            }
          });
        }
      }

      setTodayPlans(todayTemp);
      setOtherPlans(otherTemp);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoadingDashboard(false);
    }
  };

  const handleStartFromDashboard = async (
    planExercises: any[],
    isCustom: boolean,
  ) => {
    if (!user) return;

    setIsLoadingDashboard(true);

    try {
      const mapped = await Promise.all(
        planExercises.map(async (item) => {
          const exerciseId = isCustom ? item.id : item.exercise_id;
          const name = isCustom
            ? item.exercise_name
            : item.exercise?.name || "Nieznane ćwiczenie";
          const targetSets = isCustom
            ? parseInt(item.sets) || 3
            : item.target_sets || 3;
          const videoUrl = isCustom ? item.video_url : item.exercise?.video_url;

          const restTime = parseInt(item.rest_time) || 90;

          const history = await fetchLastExerciseSets(user.id, exerciseId);

          return {
            exerciseId,
            name,
            targetSets,
            videoUrl,
            restTime,
            historicalSets: history || undefined,
          };
        }),
      );

      startWorkoutFromPlan(mapped);
    } catch (error) {
      console.error("Błąd podczas ładowania historii ćwiczeń:", error);
      Alert.alert("Błąd", "Nie udało się załadować planu.");
    } finally {
      setIsLoadingDashboard(false);
    }
  };

  const handleFinishWorkout = async () => {
    if (!user?.id) {
      Alert.alert("Błąd", "Nie znaleziono użytkownika.");
      return;
    }
    if (!startTime || exercises.length === 0) {
      Alert.alert("Uwaga", "Trening jest pusty lub wystąpił błąd czasu.");
      return;
    }

    const endDate = new Date();
    const startDate = new Date(startTime);
    const totalDurationSec = Math.max(
      1,
      Math.floor((endDate.getTime() - startDate.getTime()) / 1000),
    );

    let totalVolumeKg = 0;
    let completedSets = 0;
    let rpeSum = 0;
    let rpeCount = 0;
    let activeExercisesCount = 0;

    exercises.forEach((ex) => {
      let hasCompletedInEx = false;
      ex.sets.forEach((set: any) => {
        if (set.completed) {
          hasCompletedInEx = true;
          completedSets += 1;
          if (!ex.isTimeBased) {
            totalVolumeKg +=
              (Number(set.weight) || 0) * (Number(set.reps) || 0);
          }
          const numericRpe = Number(set.rpe);
          if (numericRpe > 0) {
            rpeSum += numericRpe;
            rpeCount += 1;
          }
        }
      });
      if (hasCompletedInEx) activeExercisesCount += 1;
    });

    setIsSaving(true);
    try {
      await saveWorkoutSession(
        user.id,
        startDate.toISOString(),
        endDate.toISOString(),
        exercises,
      );

      setIsSaving(false);
      setSummaryData({
        durationText: formatSummaryDuration(totalDurationSec),
        totalVolumeKg,
        completedSets,
        exercisesCount: activeExercisesCount || exercises.length,
        avgRpe: rpeCount > 0 ? rpeSum / rpeCount : null,
      });
    } catch (error: any) {
      setIsSaving(false);
      Alert.alert("Błąd", error.message);
    }
  };

  const handleCloseSummary = () => {
    setSummaryData(null);
    endWorkout();
    loadDashboardData();
  };

  const formatVolumeDisplay = (kgValue: number) => {
    if (weightUnit === "lbs") {
      return `${Math.round(kgValue * 2.20462)} lbs`;
    }
    return `${Number(kgValue.toFixed(1))} kg`;
  };

  if (!isActive) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.primary }}>
        <StatusBar barStyle="light-content" />

        <View style={{ flex: 1, backgroundColor: theme.background }}>
          <View style={[styles.topBanner, { backgroundColor: theme.primary }]}>
            <Text style={styles.topBannerTitle}>Trening</Text>
            <TouchableOpacity
              style={styles.historyBtn}
              onPress={() => navigation.navigate("WorkoutHistory")}
            >
              <Ionicons name="time-outline" size={22} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {isLoadingDashboard ? (
            <View
              style={[
                styles.centerContainer,
                { backgroundColor: theme.background },
              ]}
            >
              <ActivityIndicator size="large" color={theme.primary} />
            </View>
          ) : (
            <ScrollView
              style={[
                styles.dashboardContainer,
                { backgroundColor: theme.background },
              ]}
              contentContainerStyle={{ paddingBottom: 110 }}
            >
              <Text style={[styles.dashboardTitle, { color: theme.text }]}>
                Gotowy na trening?
              </Text>
              <View style={styles.section}>
                <Text
                  style={[styles.sectionHeader, { color: theme.textMuted }]}
                >
                  Dzisiejszy plan ({DAY_NAMES[currentDayOfWeek]})
                </Text>
                {todayPlans.length > 0 ? (
                  todayPlans.map((tp) => (
                    <View
                      key={`${tp.planId}-${tp.day}`}
                      style={[
                        styles.todayCard,
                        {
                          backgroundColor: theme.surface,
                          borderLeftColor: theme.primary,
                        },
                        tp.isCustom && {
                          borderLeftColor: theme.customCardBorder,
                        },
                      ]}
                    >
                      <View style={styles.cardHeaderRow}>
                        <Text
                          style={[styles.todayCardTitle, { color: theme.text }]}
                        >
                          {tp.planName}
                        </Text>
                        {tp.isCustom && (
                          <View
                            style={[
                              styles.privateBadgeClean,
                              {
                                backgroundColor: theme.badgeBg,
                                borderColor: theme.badgeBorder,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.privateBadgeCleanText,
                                { color: theme.badgeText },
                              ]}
                            >
                              Własny
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.todayCardDesc,
                          { color: theme.textMuted },
                        ]}
                      >
                        {formatExerciseCount(tp.exercises.length)} zaplanowane
                        na dzisiaj.
                      </Text>
                      <TouchableOpacity
                        style={[
                          styles.startTodayButton,
                          { backgroundColor: theme.primary },
                          tp.isCustom && {
                            backgroundColor: theme.customCardBorder,
                          },
                        ]}
                        onPress={() =>
                          handleStartFromDashboard(tp.exercises, tp.isCustom)
                        }
                      >
                        <Text
                          style={[
                            styles.startTodayText,
                            { color: theme.primaryText },
                          ]}
                        >
                          Rozpocznij {DAY_NAMES[currentDayOfWeek]}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ))
                ) : (
                  <View
                    style={[
                      styles.restDayCard,
                      { backgroundColor: theme.surface },
                    ]}
                  >
                    <Ionicons
                      name="cafe-outline"
                      size={36}
                      color={theme.primary}
                      style={{ marginBottom: 10 }}
                    />
                    <Text style={[styles.restDayTitle, { color: theme.text }]}>
                      Dzień wolny!
                    </Text>
                    <Text
                      style={[styles.restDayDesc, { color: theme.textMuted }]}
                    >
                      Nie masz dzisiaj w harmonogramie żadnego planu. Odpoczywaj
                      lub wybierz inny dzień z listy poniżej.
                    </Text>
                    <TouchableOpacity
                      style={[
                        styles.restDayActionBtn,
                        { borderColor: theme.primary },
                      ]}
                      onPress={startWorkout}
                    >
                      <Text
                        style={[
                          styles.restDayActionText,
                          { color: theme.primary },
                        ]}
                      >
                        + Rozpocznij pusty trening
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {otherPlans.length > 0 && (
                <View style={styles.section}>
                  <Text
                    style={[styles.sectionHeader, { color: theme.textMuted }]}
                  >
                    Wybierz inny dzień (Alternatywa)
                  </Text>
                  {otherPlans.map((op, index) => (
                    <TouchableOpacity
                      key={`${op.planId}-${op.day}-${index}`}
                      style={[
                        styles.otherCard,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                        },
                        op.isCustom && {
                          borderLeftWidth: 3,
                          borderLeftColor: theme.customCardBorder,
                        },
                      ]}
                      onPress={() =>
                        handleStartFromDashboard(op.exercises, op.isCustom)
                      }
                    >
                      <View style={{ flex: 1 }}>
                        <View style={styles.cardHeaderRow}>
                          <Text
                            style={[
                              styles.otherCardTitle,
                              { color: theme.text },
                            ]}
                          >
                            {op.planName}
                          </Text>
                          {op.isCustom && (
                            <View
                              style={[
                                styles.privateBadgeCleanSmall,
                                {
                                  backgroundColor: theme.badgeBg,
                                  borderColor: theme.badgeBorder,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.privateBadgeCleanTextSmall,
                                  { color: theme.badgeText },
                                ]}
                              >
                                Własny
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text
                          style={[
                            styles.otherCardDesc,
                            { color: theme.textMuted },
                          ]}
                        >
                          - {DAY_NAMES[op.day]} (
                          {formatExerciseCount(op.exercises.length)})
                        </Text>
                      </View>
                      <Text
                        style={[styles.arrowIcon, { color: theme.textMuted }]}
                      >
                        ➔
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <View
                style={[styles.divider, { backgroundColor: theme.border }]}
              />
              <TouchableOpacity
                style={[
                  styles.freeWorkoutButton,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderWidth: 1,
                  },
                ]}
                onPress={startWorkout}
              >
                <Text style={[styles.freeWorkoutText, { color: theme.text }]}>
                  Rozpocznij pusty trening (bez planu)
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.surface }}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      <View
        style={[
          styles.container,
          { backgroundColor: theme.background, paddingTop: 10 },
        ]}
      >
        <View
          style={[
            styles.header,
            {
              backgroundColor: theme.surface,
              borderBottomColor: theme.border,
              borderBottomWidth: 1,
              paddingBottom: 14,
            },
          ]}
        >
          <View>
            <Text style={[styles.title, { color: theme.text }]}>
              Trening w toku
            </Text>
            <View style={styles.liveTimerRow}>
              <Ionicons
                name="time-outline"
                size={15}
                color={theme.primary}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.liveTimerText, { color: theme.primary }]}>
                {formatStopwatch(elapsedSeconds)}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.dangerButton,
              { backgroundColor: theme.danger },
              isSaving && styles.disabledButton,
            ]}
            onPress={handleFinishWorkout}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={theme.primaryText} />
            ) : (
              <Text style={[styles.buttonText, { color: theme.primaryText }]}>
                Zakończ i zapisz
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.workoutArea}>
          {exercises.length === 0 ? (
            <Text style={[styles.emptyText, { color: theme.textMuted }]}>
              Brak ćwiczeń. Dodaj pierwsze ćwiczenie!
            </Text>
          ) : (
            exercises.map((ex) => {
              const realDbId = (ex as any).exerciseId || ex.id;
              const directVideoUrl = (ex as any).videoUrl;
              const hasVideo = !!videoUrls[realDbId] || !!directVideoUrl;

              return (
                <View
                  key={ex.id}
                  style={[
                    styles.exerciseCard,
                    { backgroundColor: theme.surface },
                  ]}
                >
                  <View style={styles.exerciseHeader}>
                    <Text style={[styles.exerciseName, { color: theme.text }]}>
                      {ex.name}
                    </Text>

                    <TouchableOpacity
                      style={[
                        styles.modeBadge,
                        {
                          backgroundColor: theme.background,
                          borderColor: theme.border,
                        },
                      ]}
                      onPress={() => toggleExerciseMode(ex.id)}
                    >
                      <Ionicons
                        name={
                          ex.isTimeBased ? "timer-outline" : "repeat-outline"
                        }
                        size={14}
                        color={theme.primary}
                        style={{ marginRight: 4 }}
                      />
                      <Text
                        style={[styles.modeBadgeText, { color: theme.text }]}
                      >
                        {ex.isTimeBased ? "Czas (s)" : "Powt."}
                      </Text>
                    </TouchableOpacity>

                    {hasVideo && (
                      <TouchableOpacity
                        onPress={() => {
                          const urlToPlay =
                            directVideoUrl || videoUrls[realDbId];
                          const vId = getYoutubeVideoId(urlToPlay);
                          if (vId) {
                            setActiveVideoTitle(ex.name);
                            setActiveVideoId(vId);
                          } else {
                            Alert.alert(
                              "Błąd",
                              "Nie udało się rozpoznać linku YouTube.",
                            );
                          }
                        }}
                      >
                        <Ionicons
                          name="play-circle"
                          size={32}
                          color={theme.primary}
                        />
                      </TouchableOpacity>
                    )}
                  </View>

                  <View style={styles.columnHeaders}>
                    <Text
                      style={[styles.headerText, { color: theme.textMuted }]}
                    >
                      Seria
                    </Text>
                    <Text
                      style={[styles.headerText, { color: theme.textMuted }]}
                    >
                      {weightUnit === "kg" ? "Kg" : "Lbs"}
                    </Text>
                    <Text
                      style={[styles.headerText, { color: theme.textMuted }]}
                    >
                      {ex.isTimeBased ? "Czas(s)" : "Powt."}
                    </Text>
                    {!ex.isTimeBased && (
                      <Text
                        style={[styles.headerText, { color: theme.textMuted }]}
                      >
                        RPE
                      </Text>
                    )}
                    <Text
                      style={[styles.headerText, { color: theme.textMuted }]}
                    >
                      ⏱
                    </Text>
                    <Text
                      style={[styles.headerText, { color: theme.textMuted }]}
                    >
                      ✔
                    </Text>
                  </View>

                  {ex.sets.map((set, index) => (
                    <SetRow
                      key={set.id}
                      exerciseId={ex.id}
                      item={set}
                      index={index}
                      isTimeBased={ex.isTimeBased}
                    />
                  ))}

                  <TouchableOpacity
                    style={[
                      styles.addSetButton,
                      { backgroundColor: theme.background },
                    ]}
                    onPress={() => addSet(ex.id)}
                  >
                    <Text style={[styles.addSetText, { color: theme.primary }]}>
                      + Dodaj serię
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}

          <TouchableOpacity
            style={[
              styles.secondaryButton,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderWidth: 1,
              },
            ]}
            onPress={() => setModalVisible(true)}
          >
            <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
              + Dodaj dodatkowe ćwiczenie
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <ExerciseSelectorModal
        visible={isModalVisible}
        onClose={() => setModalVisible(false)}
      />

      <Modal visible={activeVideoId !== null} animationType="fade" transparent>
        <View style={styles.videoOverlay}>
          <View
            style={[styles.videoContent, { backgroundColor: theme.surface }]}
          >
            <View
              style={[styles.videoHeader, { borderBottomColor: theme.border }]}
            >
              <Text
                style={[styles.videoTitle, { color: theme.text }]}
                numberOfLines={1}
              >
                {activeVideoTitle}
              </Text>
              <TouchableOpacity onPress={() => setActiveVideoId(null)}>
                <Ionicons name="close" size={28} color={theme.text} />
              </TouchableOpacity>
            </View>

            {activeVideoId && (
              <View style={styles.videoWrapper}>
                <YoutubePlayer
                  height={220}
                  play={true}
                  videoId={activeVideoId}
                />
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={summaryData !== null}
        animationType="fade"
        transparent={true}
      >
        <View style={styles.summaryOverlay}>
          <View
            style={[
              styles.summaryCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
              },
            ]}
          >
            <View
              style={[
                styles.summaryIconCircle,
                { backgroundColor: theme.badgeBg },
              ]}
            >
              <Ionicons name="trophy" size={34} color={theme.primary} />
            </View>

            <Text style={[styles.summaryTitle, { color: theme.text }]}>
              Trening ukończony!
            </Text>
            <Text style={[styles.summarySubtitle, { color: theme.textMuted }]}>
              Sesja została zapisana w Twojej historii treningów.
            </Text>

            {summaryData && (
              <View style={styles.summaryGrid}>
                <View
                  style={[
                    styles.summaryStatBox,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="time-outline"
                    size={20}
                    color={theme.primary}
                    style={{ marginBottom: 4 }}
                  />
                  <Text
                    style={[styles.summaryStatValue, { color: theme.text }]}
                  >
                    {summaryData.durationText}
                  </Text>
                  <Text
                    style={[
                      styles.summaryStatLabel,
                      { color: theme.textMuted },
                    ]}
                  >
                    Czas trwania
                  </Text>
                </View>

                <View
                  style={[
                    styles.summaryStatBox,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="barbell-outline"
                    size={20}
                    color={theme.primary}
                    style={{ marginBottom: 4 }}
                  />
                  <Text
                    style={[styles.summaryStatValue, { color: theme.text }]}
                  >
                    {formatVolumeDisplay(summaryData.totalVolumeKg)}
                  </Text>
                  <Text
                    style={[
                      styles.summaryStatLabel,
                      { color: theme.textMuted },
                    ]}
                  >
                    Łączny tonaż
                  </Text>
                </View>

                <View
                  style={[
                    styles.summaryStatBox,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="layers-outline"
                    size={20}
                    color={theme.primary}
                    style={{ marginBottom: 4 }}
                  />
                  <Text
                    style={[styles.summaryStatValue, { color: theme.text }]}
                  >
                    {summaryData.completedSets}
                  </Text>
                  <Text
                    style={[
                      styles.summaryStatLabel,
                      { color: theme.textMuted },
                    ]}
                  >
                    Wykonane serie
                  </Text>
                </View>

                <View
                  style={[
                    styles.summaryStatBox,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="speedometer-outline"
                    size={20}
                    color={theme.primary}
                    style={{ marginBottom: 4 }}
                  />
                  <Text
                    style={[styles.summaryStatValue, { color: theme.text }]}
                  >
                    {summaryData.avgRpe ? summaryData.avgRpe.toFixed(1) : "—"}
                  </Text>
                  <Text
                    style={[
                      styles.summaryStatLabel,
                      { color: theme.textMuted },
                    ]}
                  >
                    Średnie RPE
                  </Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.summaryDoneButton,
                { backgroundColor: theme.primary },
              ]}
              onPress={handleCloseSummary}
            >
              <Text
                style={[
                  styles.summaryDoneButtonText,
                  { color: theme.primaryText },
                ]}
              >
                Gotowe
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <RestTimerBar />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  centerContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: { flex: 1 },
  topBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    minHeight: 56,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  topBannerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#ffffff",
  },
  historyBtn: {
    backgroundColor: "rgba(255, 255, 255, 0.22)",
    padding: 7,
    borderRadius: 8,
  },
  dashboardContainer: { flex: 1, padding: 20 },
  dashboardTitle: { fontSize: 26, fontWeight: "bold", marginBottom: 20 },
  section: { marginBottom: 25 },
  sectionHeader: {
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 12,
    textTransform: "uppercase",
  },
  todayCard: {
    borderRadius: 12,
    padding: 20,
    borderLeftWidth: 5,
    elevation: 3,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  privateBadgeClean: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
  },
  privateBadgeCleanText: {
    fontSize: 11,
    fontWeight: "bold",
  },
  privateBadgeCleanSmall: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
    borderWidth: 1,
    marginLeft: 6,
  },
  privateBadgeCleanTextSmall: {
    fontSize: 10,
    fontWeight: "bold",
  },
  todayCardTitle: { fontSize: 20, fontWeight: "bold" },
  todayCardDesc: { fontSize: 14, marginTop: 5, marginBottom: 15 },
  startTodayButton: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  startTodayText: { fontWeight: "bold", fontSize: 16 },
  restDayCard: {
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
  },
  restDayTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 5 },
  restDayDesc: { fontSize: 14, textAlign: "center", marginBottom: 15 },
  restDayActionBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: "transparent",
  },
  restDayActionText: {
    fontWeight: "bold",
    fontSize: 14,
  },
  otherCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
  },
  otherCardTitle: { fontSize: 16, fontWeight: "bold" },
  otherCardDesc: { fontSize: 13, marginTop: 3 },
  arrowIcon: { fontSize: 20 },
  divider: { height: 1, marginVertical: 15 },
  freeWorkoutButton: {
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  freeWorkoutText: { fontWeight: "bold", fontSize: 15 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    alignItems: "center",
  },
  title: { fontSize: 22, fontWeight: "bold" },
  liveTimerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 3,
  },
  liveTimerText: {
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  dangerButton: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
    minWidth: 100,
    alignItems: "center",
  },
  disabledButton: { opacity: 0.7 },
  buttonText: { fontWeight: "bold", fontSize: 15 },
  secondaryButton: {
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    margin: 20,
  },
  secondaryButtonText: { fontWeight: "bold", fontSize: 16 },
  workoutArea: { flex: 1 },
  emptyText: { textAlign: "center", marginTop: 50 },
  exerciseCard: {
    padding: 15,
    marginHorizontal: 20,
    marginBottom: 15,
    borderRadius: 10,
    elevation: 2,
    shadowOpacity: 0.1,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  exerciseHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },
  exerciseName: { fontSize: 18, fontWeight: "bold", flex: 1 },
  modeBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    marginHorizontal: 8,
  },
  modeBadgeText: {
    fontSize: 11,
    fontWeight: "bold",
  },
  columnHeaders: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 15,
    marginBottom: 5,
    paddingHorizontal: 5,
  },
  headerText: {
    fontSize: 12,
    fontWeight: "bold",
    minWidth: 42,
    textAlign: "center",
  },
  addSetButton: {
    marginTop: 15,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 8,
  },
  addSetText: { fontWeight: "bold" },
  videoOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
    alignItems: "center",
  },
  videoContent: { width: "90%", borderRadius: 12, overflow: "hidden" },
  videoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 15,
    borderBottomWidth: 1,
  },
  videoTitle: { fontSize: 18, fontWeight: "bold", flex: 1, paddingRight: 10 },
  videoWrapper: { width: "100%", backgroundColor: "#000" },
  summaryOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  summaryCard: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    elevation: 6,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  summaryIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  summaryTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 6,
    textAlign: "center",
  },
  summarySubtitle: {
    fontSize: 14,
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 20,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    width: "100%",
    gap: 10,
    marginBottom: 22,
  },
  summaryStatBox: {
    width: "48%",
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
  },
  summaryStatValue: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 2,
  },
  summaryStatLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  summaryDoneButton: {
    width: "100%",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  summaryDoneButtonText: {
    fontSize: 16,
    fontWeight: "bold",
  },
});
