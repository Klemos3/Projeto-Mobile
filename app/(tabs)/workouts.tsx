import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { WORKOUTS_CATALOG, type WorkoutItem } from "../../data/workoutsCatalog";
import { useLocale } from "../../contexts/LocaleContext";
import { theme } from "../../constants/theme";

const DIFF_EN: Record<string, string> = {
  Iniciante: "Beginner",
  Intermediário: "Intermediate",
  Avançado: "Advanced",
};

export default function Workouts() {
  const { t, locale } = useLocale();
  const { category: categoryParam } = useLocalSearchParams<{ category?: string }>();
  const [selectedCategory, setSelectedCategory] = useState("todos");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const valid = ["todos", "peito", "costas", "pernas", "ombros"];
    const raw = categoryParam;
    const c = Array.isArray(raw) ? raw[0] : raw;
    if (typeof c === "string" && valid.includes(c)) {
      setSelectedCategory(c);
    }
  }, [categoryParam]);

  const filteredWorkouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list: WorkoutItem[] =
      selectedCategory === "todos"
        ? WORKOUTS_CATALOG
        : WORKOUTS_CATALOG.filter((w) => w.category === selectedCategory);
    if (q) {
      list = list.filter((w) => w.name.toLowerCase().includes(q));
    }
    return list;
  }, [selectedCategory, searchQuery]);

  const categories = useMemo(
    () => [
      { id: "todos", labelKey: "workouts.catAll" as const, icon: "grid" as const },
      { id: "peito", labelKey: "workouts.catChest" as const, icon: "body" as const },
      { id: "costas", labelKey: "workouts.catBack" as const, icon: "body" as const },
      { id: "pernas", labelKey: "workouts.catLegs" as const, icon: "walk" as const },
      { id: "ombros", labelKey: "workouts.catShoulders" as const, icon: "body" as const },
    ],
    []
  );

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "Iniciante":
        return theme.primary;
      case "Intermediário":
        return "#f59e0b";
      case "Avançado":
        return "#ef4444";
      default:
        return theme.textMuted;
    }
  };

  const formatDifficulty = (d: string) => (locale === "en" ? DIFF_EN[d] ?? d : d);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <LinearGradient colors={[theme.bgSoft, theme.bg]} style={styles.backgroundGradient}>
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={20} color={theme.textMuted} />
            <TextInput
              placeholder={t("workouts.searchPh")}
              placeholderTextColor={theme.textMuted}
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>

        <View style={styles.categoriesContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScrollContent}
          >
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                activeOpacity={0.7}
                style={[
                  styles.categoryItem,
                  selectedCategory === cat.id ? styles.categoryItemActive : styles.categoryItemInactive,
                ]}
              >
                <Ionicons
                  name={cat.icon}
                  size={18}
                  color={selectedCategory === cat.id ? "#fff" : theme.textMuted}
                />
                <Text
                  style={[
                    styles.categoryText,
                    selectedCategory === cat.id ? styles.categoryTextActive : styles.categoryTextInactive,
                  ]}
                >
                  {t(cat.labelKey)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <ScrollView
          style={styles.workoutsScrollView}
          contentContainerStyle={styles.workoutsScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {filteredWorkouts.map((workout) => (
            <View key={workout.name} style={styles.workoutCard}>
              <View style={styles.workoutCardHeader}>
                <View style={styles.workoutInfoMain}>
                  <Text style={styles.workoutName}>{workout.name}</Text>
                  <View style={styles.workoutBadgesRow}>
                    <View
                      style={[
                        styles.difficultyBadge,
                        {
                          backgroundColor: `${getDifficultyColor(workout.difficulty)}20`,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.difficultyText, { color: getDifficultyColor(workout.difficulty) }]}
                      >
                        {formatDifficulty(workout.difficulty)}
                      </Text>
                    </View>
                    <View style={styles.setsBadge}>
                      <Text style={styles.setsText}>{workout.sets}</Text>
                    </View>
                  </View>
                </View>
                <View style={styles.workoutIconBadge}>
                  <Ionicons name={workout.icon as "barbell" | "fitness" | "body" | "walk"} size={24} color={theme.primary} />
                </View>
              </View>

              <View style={styles.workoutCardFooter}>
                <View style={styles.caloriesRow}>
                  <Ionicons name="flame" size={16} color="#f59e0b" />
                  <Text style={styles.caloriesText}>{workout.calories} cal</Text>
                </View>
                <TouchableOpacity
                  style={styles.startButton}
                  activeOpacity={0.7}
                  onPress={() =>
                    router.push({
                      pathname: "/(tabs)/form-check",
                      params: { exercise: workout.name },
                    })
                  }
                >
                  <Text style={styles.startButtonText}>{t("workouts.start")}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {filteredWorkouts.length === 0 ? (
            <Text style={styles.emptyListText}>{t("workouts.empty")}</Text>
          ) : null}

          <LinearGradient
            colors={["#ede9fe", "#fce7f3"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.aiSuggestionCard}
          >
            <View style={styles.aiHeader}>
              <Ionicons name="sparkles" size={24} color="#7c3aed" />
              <Text style={styles.aiTitle}>{t("workouts.aiTitle")}</Text>
            </View>
            <Text style={styles.aiDescription}>{t("workouts.aiBody")}</Text>
            <TouchableOpacity
              style={styles.aiButton}
              activeOpacity={0.8}
              onPress={() => {
                setSearchQuery("");
                setSelectedCategory("pernas");
              }}
            >
              <Text style={styles.aiButtonText}>{t("workouts.aiBtn")}</Text>
            </TouchableOpacity>
          </LinearGradient>
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  backgroundGradient: {
    flex: 1,
  },
  searchContainer: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  searchBar: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: theme.border,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    color: theme.text,
    fontSize: 16,
  },
  categoriesContainer: {
    marginBottom: 16,
  },
  categoriesScrollContent: {
    paddingHorizontal: 24,
    gap: 12,
  },
  categoryItem: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  categoryItemActive: {
    backgroundColor: theme.primary,
  },
  categoryItemInactive: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
  },
  categoryText: {
    marginLeft: 8,
    fontWeight: "600",
  },
  categoryTextActive: {
    color: "#fff",
  },
  categoryTextInactive: {
    color: theme.textMuted,
  },
  workoutsScrollView: {
    flex: 1,
  },
  workoutsScrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  emptyListText: {
    color: theme.textMuted,
    textAlign: "center",
    paddingVertical: 24,
    fontSize: 15,
  },
  workoutCard: {
    backgroundColor: theme.surface,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.border,
  },
  workoutCardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  workoutInfoMain: {
    flex: 1,
  },
  workoutName: {
    color: theme.text,
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 12,
  },
  workoutBadgesRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  difficultyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    marginRight: 8,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: "600",
  },
  setsBadge: {
    backgroundColor: theme.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  setsText: {
    color: theme.textMuted,
    fontSize: 12,
  },
  workoutIconBadge: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderRadius: 20,
    padding: 12,
  },
  workoutCardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  caloriesRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  caloriesText: {
    color: theme.textMuted,
    fontSize: 14,
    marginLeft: 6,
  },
  startButton: {
    backgroundColor: theme.primary,
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 8,
  },
  startButtonText: {
    color: "#fff",
    fontWeight: "bold",
  },
  aiSuggestionCard: {
    borderRadius: 20,
    padding: 24,
    marginTop: 8,
    borderWidth: 1,
    borderColor: theme.border,
  },
  aiHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  aiTitle: {
    color: theme.text,
    fontSize: 18,
    fontWeight: "bold",
    marginLeft: 10,
  },
  aiDescription: {
    color: theme.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 20,
  },
  aiButton: {
    backgroundColor: "#7c3aed",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  aiButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 15,
  },
});
