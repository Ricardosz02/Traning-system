import React, { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet } from "react-native";
import { useThemeStore } from "../store/themeStore";
import { colors } from "../theme/colors";

export const ThemeTransitionOverlay = () => {
  const { isDarkMode } = useThemeStore();
  const opacity = useRef(new Animated.Value(0)).current;
  const isFirstRender = useRef(true);
  const [overlayColor, setOverlayColor] = useState(colors.light.background);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const previousBg = isDarkMode
      ? colors.light.background
      : colors.dark.background;

    setOverlayColor(previousBg);
    setIsVisible(true);
    opacity.setValue(0.92);

    Animated.timing(opacity, {
      toValue: 0,
      duration: 320,
      useNativeDriver: true,
    }).start(() => {
      setIsVisible(false);
    });
  }, [isDarkMode]);

  if (!isVisible) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          backgroundColor: overlayColor,
          opacity,
        },
      ]}
    />
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    elevation: 9999,
  },
});
