import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Vibration,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useWorkoutStore } from "../store/workoutStore";
import { useThemeStore } from "../store/themeStore";
import { colors } from "../theme/colors";
import { useSettingsStore } from "../store/settingsStore";

const formatSeconds = (totalSeconds: number) => {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

export const RestTimerBar = () => {
  const { activeTimerEndTime, stopTimer, addTimeToTimer } = useWorkoutStore();
  const { isDarkMode } = useThemeStore();
  const theme = isDarkMode ? colors.dark : colors.light;

  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  const slideAnim = useRef(new Animated.Value(140)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const hasTriggeredFinishRef = useRef(false);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { vibrationEnabled } = useSettingsStore();

  const triggerFinishEffect = () => {
    setIsFinished(true);

    if (vibrationEnabled) {
      Vibration.vibrate([0, 250, 120, 250]);
    }

    Animated.sequence([
      Animated.timing(shakeAnim, {
        toValue: -8,
        duration: 55,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: 8,
        duration: 55,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: -6,
        duration: 55,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: 6,
        duration: 55,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: -3,
        duration: 50,
        useNativeDriver: true,
      }),
      Animated.timing(shakeAnim, {
        toValue: 0,
        duration: 50,
        useNativeDriver: true,
      }),
    ]).start();

    hideTimeoutRef.current = setTimeout(() => {
      stopTimer();
    }, 2000);
  };

  useEffect(() => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }

    if (activeTimerEndTime) {
      hasTriggeredFinishRef.current = false;
      setIsFinished(false);
      setIsVisible(true);

      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }).start();
    } else if (isVisible) {
      Animated.timing(slideAnim, {
        toValue: 140,
        duration: 240,
        useNativeDriver: true,
      }).start(() => {
        setIsVisible(false);
        setIsFinished(false);
      });
    }
  }, [activeTimerEndTime]);

  useEffect(() => {
    if (!activeTimerEndTime) return;

    const updateRemaining = () => {
      const diff = Math.ceil((activeTimerEndTime - Date.now()) / 1000);
      if (diff <= 0) {
        setRemainingSeconds(0);
        if (!hasTriggeredFinishRef.current) {
          hasTriggeredFinishRef.current = true;
          triggerFinishEffect();
        }
      } else {
        setRemainingSeconds(diff);
      }
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 250);
    return () => clearInterval(interval);
  }, [activeTimerEndTime]);

  if (!isVisible) return null;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          transform: [{ translateY: slideAnim }, { translateX: shakeAnim }],
        },
      ]}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: isFinished ? "#16a34a" : theme.surface,
            borderColor: isFinished ? "#22c55e" : theme.border,
          },
        ]}
      >
        <View style={styles.leftSection}>
          <Ionicons
            name={isFinished ? "checkmark-circle" : "timer-outline"}
            size={22}
            color={isFinished ? "#ffffff" : theme.primary}
            style={{ marginRight: 8 }}
          />
          <View>
            <Text
              style={[
                styles.label,
                { color: isFinished ? "#dcfce7" : theme.textMuted },
              ]}
            >
              {isFinished ? "Koniec przerwy!" : "Przerwa"}
            </Text>
            <Text
              style={[
                styles.timerText,
                { color: isFinished ? "#ffffff" : theme.text },
              ]}
            >
              {formatSeconds(remainingSeconds)}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          {!isFinished && (
            <>
              <TouchableOpacity
                style={[
                  styles.timeBtn,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => addTimeToTimer(-15)}
              >
                <Text style={[styles.timeBtnText, { color: theme.text }]}>
                  -15s
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.timeBtn,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => addTimeToTimer(15)}
              >
                <Text style={[styles.timeBtnText, { color: theme.text }]}>
                  +15s
                </Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            style={[
              styles.closeBtn,
              {
                backgroundColor: isFinished
                  ? "rgba(255,255,255,0.2)"
                  : theme.background,
              },
            ]}
            onPress={stopTimer}
          >
            <Ionicons
              name="close"
              size={18}
              color={isFinished ? "#ffffff" : theme.textMuted}
            />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 20,
    zIndex: 100,
    elevation: 10,
  },
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  timerText: {
    fontSize: 20,
    fontWeight: "bold",
    fontVariant: ["tabular-nums"],
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  timeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  timeBtnText: {
    fontSize: 12,
    fontWeight: "bold",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 2,
  },
});
