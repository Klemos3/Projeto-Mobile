import React, { useMemo } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { theme } from "../../constants/theme";
import { useLocale } from "../../contexts/LocaleContext";

export default function Dashboard() {
  const { t } = useLocale();

  const goToTodayWorkout = () => {
    router.push({
      pathname: "/(tabs)/workouts",
      params: { category: "ombros" },
    });
  };

  const goToWorkouts = (category?: "peito" | "costas" | "pernas" | "ombros") => {
    if (category) {
      router.push({ pathname: "/(tabs)/workouts", params: { category } });
    } else {
      router.push("/(tabs)/workouts");
    }
  };

  const stats = useMemo(
    () => [
      { label: t("dashboard.statWorkouts"), value: "12", icon: "barbell" as const, color: theme.primary },
      { label: t("dashboard.statCalories"), value: "2.4k", icon: "flame" as const, color: "#f59e0b" },
      { label: t("dashboard.statTime"), value: "8h", icon: "time" as const, color: "#06b6d4" },
      { label: t("dashboard.statStreak"), value: "7d", icon: "trophy" as const, color: "#8b5cf6" },
    ],
    [t]
  );

  const recentWorkouts = useMemo(
    () => [
      { nameKey: "dashboard.w1" as const, dateKey: "dashboard.dateToday" as const, cat: "peito" as const },
      { nameKey: "dashboard.w2" as const, dateKey: "dashboard.dateYesterday" as const, cat: "costas" as const },
      { nameKey: "dashboard.w3" as const, dateKey: "dashboard.date2d" as const, cat: "pernas" as const },
    ],
    []
  );

  return (
    <ScrollView style={styles.scrollView}>
      <LinearGradient colors={[theme.bgSoft, theme.bg]} style={styles.gradientContainer}>
        <View style={styles.welcomeContainer}>
          <Text style={styles.welcomeSubtitle}>{t("dashboard.welcome")}</Text>
          <Text style={styles.welcomeTitle}>{t("dashboard.title")}</Text>
        </View>

        <View style={styles.statsGrid}>
          {stats.map((stat, index) => (
            <View key={index} style={styles.statCard}>
              <View style={styles.statIconContainer}>
                <Ionicons name={stat.icon} size={24} color={stat.color} />
              </View>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.todayWorkoutContainer}>
          <Text style={styles.todayWorkoutTitle}>{t("dashboard.today")}</Text>
          <LinearGradient colors={[theme.primary, theme.primaryDark]} style={styles.gradientTodayWorkout}>
            <View style={styles.workoutHeader}>
              <Ionicons name="fitness" size={32} color="#fff" />
              <Text style={styles.workoutTitle}>{t("dashboard.todayName")}</Text>
            </View>

            <View style={styles.workoutExercises}>
              <Text style={styles.exerciseText}>{t("dashboard.ex1")}</Text>
              <Text style={styles.exerciseText}>{t("dashboard.ex2")}</Text>
              <Text style={styles.exerciseText}>{t("dashboard.ex3")}</Text>
              <Text style={[styles.exerciseText, { marginBottom: 0 }]}>{t("dashboard.ex4")}</Text>
            </View>

            <TouchableOpacity style={styles.startButton} activeOpacity={0.85} onPress={goToTodayWorkout}>
              <Text style={styles.startButtonText}>{t("dashboard.start")}</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>

        <View style={styles.recentWorkoutsContainer}>
          <Text style={styles.recentWorkoutsTitle}>{t("dashboard.recent")}</Text>
          {recentWorkouts.map((workout) => (
            <TouchableOpacity
              key={workout.cat}
              style={styles.workoutCard}
              activeOpacity={0.75}
              onPress={() => goToWorkouts(workout.cat)}
            >
              <View style={styles.workoutCardContent}>
                <View style={styles.workoutCardIcon}>
                  <Ionicons name="checkmark" size={20} color={theme.primary} />
                </View>
                <View style={styles.workoutCardTextContainer}>
                  <Text style={styles.workoutCardName}>{t(workout.nameKey)}</Text>
                  <Text style={styles.workoutCardDate}>{t(workout.dateKey)}</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.aiTipContainer}>
          <View style={styles.aiTipHeader}>
            <Ionicons name="bulb" size={24} color="#7c3aed" />
            <Text style={styles.aiTipTitle}>{t("dashboard.aiTitle")}</Text>
          </View>
          <Text style={styles.aiTipText}>{t("dashboard.aiBody")}</Text>
        </View>
      </LinearGradient>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  gradientContainer: {
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  gradientTodayWorkout: {
    borderRadius: 16,
    padding: 24,
  },
  welcomeContainer: {
    marginBottom: 32,
  },
  welcomeSubtitle: {
    color: theme.textMuted,
    fontSize: 16,
    marginBottom: 4,
  },
  welcomeTitle: {
    color: theme.text,
    fontSize: 30,
    fontWeight: "bold",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 32,
  },
  statCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 20,
    flex: 1,
    minWidth: 150,
    borderWidth: 1,
    borderColor: theme.border,
  },
  statIconContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  statValue: {
    color: theme.text,
    fontSize: 30,
    fontWeight: "bold",
    marginBottom: 4,
  },
  statLabel: {
    color: theme.textMuted,
    fontSize: 14,
  },
  todayWorkoutContainer: {
    marginBottom: 32,
  },
  todayWorkoutTitle: {
    color: theme.text,
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 16,
  },
  workoutHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  workoutTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
    marginLeft: 12,
  },
  workoutExercises: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  exerciseText: {
    color: "#fff",
    fontSize: 16,
    marginBottom: 8,
  },
  startButton: {
    backgroundColor: "#fff",
    paddingVertical: 16,
    borderRadius: 12,
  },
  startButtonText: {
    color: theme.primaryDark,
    textAlign: "center",
    fontWeight: "bold",
    fontSize: 18,
  },
  recentWorkoutsContainer: {
    marginBottom: 32,
  },
  recentWorkoutsTitle: {
    color: theme.text,
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 16,
  },
  workoutCard: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  workoutCardContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  workoutCardIcon: {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderRadius: 50,
    padding: 12,
    marginRight: 16,
  },
  workoutCardTextContainer: {
    flex: 1,
  },
  workoutCardName: {
    color: theme.text,
    fontWeight: "600",
    fontSize: 16,
  },
  workoutCardDate: {
    color: theme.textMuted,
    fontSize: 14,
  },
  aiTipContainer: {
    backgroundColor: "#ede9fe",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#ddd6fe",
  },
  aiTipHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  aiTipTitle: {
    color: theme.text,
    fontSize: 18,
    fontWeight: "bold",
    marginLeft: 8,
  },
  aiTipText: {
    color: theme.textSecondary,
    fontSize: 16,
    lineHeight: 24,
  },
});
