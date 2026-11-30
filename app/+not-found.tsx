import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Compass } from "lucide-react-native";

import { EXPERIENCE_THEME } from "@/constants/experience-theme";

/**
 * Any link the app does not know (an old or mistyped saifamily:// link). Replaces Expo Router's
 * developer "Unmatched Route" page, whose Sitemap button crashed the app (BUG-013).
 */
export default function NotFoundScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const goHome = () => router.replace("/(tabs)/experiences" as never);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 48 }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.icon}>
        <Compass color="#C2410C" size={32} strokeWidth={2.2} />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        This page is not available
      </Text>
      <Text style={styles.message}>
        The link may be old, or the post, event or listing may have been removed. Sai Ram 🙏
      </Text>
      <Pressable accessibilityRole="button" onPress={goHome} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <LinearGradient colors={["#F97316", "#C2410C"]} end={{ x: 1, y: 1 }} start={{ x: 0, y: 0 }} style={styles.buttonFill}>
          <Text style={styles.buttonText}>Go to Home</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 14, marginTop: 28, overflow: "hidden" },
  buttonFill: { alignItems: "center", paddingVertical: 15 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  icon: {
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: "#FFEDD5",
    borderRadius: 36,
    height: 72,
    justifyContent: "center",
    width: 72,
  },
  message: { color: EXPERIENCE_THEME.paragraph, fontSize: 15, fontWeight: "600", lineHeight: 22, marginTop: 10, textAlign: "center" },
  pressed: { opacity: 0.8 },
  root: { backgroundColor: EXPERIENCE_THEME.background, flex: 1, paddingHorizontal: 24 },
  title: { color: EXPERIENCE_THEME.heading, fontSize: 22, fontWeight: "900", marginTop: 18, textAlign: "center" },
});
