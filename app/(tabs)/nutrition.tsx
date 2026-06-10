import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useLocale } from "../../contexts/LocaleContext";
import { theme } from "../../constants/theme";

const STORAGE_KEY = "@ai_trainer_nutrition_day";

type FoodItem = {
  id: string;
  name: string;
  cal: number;
  protein: number;
  carbs: number;
  fat: number;
};

type Meal = {
  id: string;
  nameKey: "nutrition.mealBreakfast" | "nutrition.mealLunch" | "nutrition.mealSnack" | "nutrition.mealDinner";
  time: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  foods: FoodItem[];
};

type MacroTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

type NutritionDay = {
  date: string;
  meals: Meal[];
  waterLiters: number;
};

const MACRO_GOALS = { calories: 2400, protein: 180, carbs: 240, fat: 70 };
const WATER_GOAL_L = 3;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function newId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createDefaultMeals(): Meal[] {
  return [
    {
      id: "breakfast",
      nameKey: "nutrition.mealBreakfast",
      time: "07:00",
      icon: "sunny",
      color: "#f59e0b",
      foods: [
        { id: newId(), name: "Ovos Mexidos (3 unidades)", cal: 240, protein: 18, carbs: 2, fat: 16 },
        { id: newId(), name: "Aveia (60g)", cal: 220, protein: 8, carbs: 38, fat: 4 },
        { id: newId(), name: "Banana", cal: 105, protein: 1, carbs: 27, fat: 0 },
      ],
    },
    {
      id: "lunch",
      nameKey: "nutrition.mealLunch",
      time: "12:30",
      icon: "restaurant",
      color: "#10b981",
      foods: [
        { id: newId(), name: "Frango Grelhado (200g)", cal: 330, protein: 62, carbs: 0, fat: 7 },
        { id: newId(), name: "Arroz Integral (100g)", cal: 350, protein: 8, carbs: 74, fat: 3 },
        { id: newId(), name: "Brócolis (150g)", cal: 50, protein: 5, carbs: 8, fat: 1 },
      ],
    },
    {
      id: "snack",
      nameKey: "nutrition.mealSnack",
      time: "16:00",
      icon: "fast-food",
      color: "#06b6d4",
      foods: [
        { id: newId(), name: "Whey Protein (30g)", cal: 120, protein: 24, carbs: 3, fat: 1 },
        { id: newId(), name: "Pasta de Amendoim (20g)", cal: 120, protein: 5, carbs: 4, fat: 10 },
      ],
    },
    {
      id: "dinner",
      nameKey: "nutrition.mealDinner",
      time: "19:30",
      icon: "moon",
      color: "#8b5cf6",
      foods: [
        { id: newId(), name: "Salmão (180g)", cal: 315, protein: 39, carbs: 0, fat: 18 },
        { id: newId(), name: "Batata Doce (150g)", cal: 130, protein: 2, carbs: 30, fat: 0 },
        { id: newId(), name: "Salada Verde", cal: 30, protein: 2, carbs: 5, fat: 0 },
      ],
    },
  ];
}

function sumMacros(meals: Meal[]): MacroTotals {
  return meals.reduce(
    (acc, meal) => {
      for (const food of meal.foods) {
        acc.calories += food.cal;
        acc.protein += food.protein;
        acc.carbs += food.carbs;
        acc.fat += food.fat;
      }
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

function getMacroPercentage(consumed: number, goal: number): number {
  if (goal <= 0) return 0;
  return Math.min((consumed / goal) * 100, 100);
}

function parseOptionalNumber(value: string): number {
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export default function Nutrition() {
  const { t } = useLocale();
  const [meals, setMeals] = useState<Meal[]>(createDefaultMeals);
  const [waterLiters, setWaterLiters] = useState(2.1);
  const [selectedMealId, setSelectedMealId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [targetMealId, setTargetMealId] = useState<string | null>(null);
  const [foodName, setFoodName] = useState("");
  const [foodCal, setFoodCal] = useState("");
  const [foodProtein, setFoodProtein] = useState("");
  const [foodCarbs, setFoodCarbs] = useState("");
  const [foodFat, setFoodFat] = useState("");
  const [ready, setReady] = useState(false);

  const persistDay = useCallback(async (nextMeals: Meal[], nextWater: number) => {
    try {
      const payload: NutritionDay = {
        date: todayKey(),
        meals: nextMeals,
        waterLiters: nextWater,
      };
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!alive) return;
        if (raw) {
          const saved = JSON.parse(raw) as NutritionDay;
          if (saved.date === todayKey() && Array.isArray(saved.meals) && saved.meals.length > 0) {
            setMeals(saved.meals);
            setWaterLiters(typeof saved.waterLiters === "number" ? saved.waterLiters : 2.1);
            setReady(true);
            return;
          }
        }
      } catch {
        /* ignore */
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const consumed = useMemo(() => sumMacros(meals), [meals]);
  const targetMeal = meals.find((m) => m.id === targetMealId) ?? null;

  const resetAddForm = () => {
    setFoodName("");
    setFoodCal("");
    setFoodProtein("");
    setFoodCarbs("");
    setFoodFat("");
  };

  const openAddModal = (mealId: string) => {
    setTargetMealId(mealId);
    resetAddForm();
    setAddModalOpen(true);
  };

  const closeAddModal = () => {
    setAddModalOpen(false);
    setTargetMealId(null);
    resetAddForm();
  };

  const handleAddFood = () => {
    const name = foodName.trim();
    const cal = parseOptionalNumber(foodCal);
    const protein = foodProtein.trim() ? parseOptionalNumber(foodProtein) : 0;
    const carbs = foodCarbs.trim() ? parseOptionalNumber(foodCarbs) : 0;
    const fat = foodFat.trim() ? parseOptionalNumber(foodFat) : 0;

    if (!name || cal <= 0 || !foodCal.trim()) {
      Alert.alert(t("nutrition.addErrorTitle"), t("nutrition.addErrorBody"));
      return;
    }

    if (!targetMealId) return;

    const item: FoodItem = {
      id: newId(),
      name,
      cal: Math.round(cal),
      protein: Math.round(protein * 10) / 10,
      carbs: Math.round(carbs * 10) / 10,
      fat: Math.round(fat * 10) / 10,
    };

    const mealLabel = t(meals.find((m) => m.id === targetMealId)!.nameKey);
    const nextMeals = meals.map((meal) =>
      meal.id === targetMealId ? { ...meal, foods: [...meal.foods, item] } : meal
    );

    setMeals(nextMeals);
    setSelectedMealId(targetMealId);
    void persistDay(nextMeals, waterLiters);
    closeAddModal();
    Alert.alert(t("nutrition.addSuccessTitle"), t("nutrition.addSuccessBody", { name, meal: mealLabel }));
  };

  const handleRemoveFood = (mealId: string, food: FoodItem) => {
    Alert.alert(t("nutrition.removeItemTitle"), t("nutrition.removeItemAsk", { name: food.name }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.remove"),
        style: "destructive",
        onPress: () => {
          const nextMeals = meals.map((meal) =>
            meal.id === mealId
              ? { ...meal, foods: meal.foods.filter((f) => f.id !== food.id) }
              : meal
          );
          setMeals(nextMeals);
          void persistDay(nextMeals, waterLiters);
        },
      },
    ]);
  };

  const handleWaterTap = () => {
    const step = 0.25;
    const next = waterLiters + step > WATER_GOAL_L ? step : Math.round((waterLiters + step) * 100) / 100;
    setWaterLiters(next);
    void persistDay(meals, next);
  };

  const modalInputStyle = {
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#fff",
    fontSize: 16,
    marginBottom: 12,
  };

  if (!ready) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>{t("form.loading")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={["#0f172a", "#1e293b"]} style={styles.backgroundGradient}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{t("nutrition.title")}</Text>
            <Text style={styles.headerSubtitle}>{t("nutrition.subtitle")}</Text>

            <View style={styles.caloriesCard}>
              <View style={styles.caloriesInfo}>
                <Text style={styles.caloriesLabel}>{t("nutrition.caloriesConsumed")}</Text>
                <Text style={styles.caloriesValue}>{Math.round(consumed.calories)}</Text>
                <Text style={styles.caloriesGoal}>
                  {t("nutrition.caloriesOf", { n: MACRO_GOALS.calories })}
                </Text>
              </View>
              <View style={styles.progressBarBackground}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${getMacroPercentage(consumed.calories, MACRO_GOALS.calories)}%`,
                      backgroundColor: "#10b981",
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.macrosGrid}>
              <View style={styles.macroSmallCard}>
                <View style={styles.macroHeader}>
                  <Ionicons name="fitness" size={18} color="#10b981" />
                  <Text style={styles.macroLabel}>{t("nutrition.protein")}</Text>
                </View>
                <Text style={styles.macroValue}>{Math.round(consumed.protein)}g</Text>
                <Text style={styles.macroGoal}>
                  {t("nutrition.gramsOf", { n: MACRO_GOALS.protein })}
                </Text>
                <View style={styles.miniProgressBarBackground}>
                  <View
                    style={[
                      styles.miniProgressBarFill,
                      {
                        width: `${getMacroPercentage(consumed.protein, MACRO_GOALS.protein)}%`,
                        backgroundColor: "#10b981",
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.macroSmallCard}>
                <View style={styles.macroHeader}>
                  <Ionicons name="leaf" size={18} color="#06b6d4" />
                  <Text style={styles.macroLabel}>{t("nutrition.carbs")}</Text>
                </View>
                <Text style={styles.macroValue}>{Math.round(consumed.carbs)}g</Text>
                <Text style={styles.macroGoal}>
                  {t("nutrition.gramsOf", { n: MACRO_GOALS.carbs })}
                </Text>
                <View style={styles.miniProgressBarBackground}>
                  <View
                    style={[
                      styles.miniProgressBarFill,
                      {
                        width: `${getMacroPercentage(consumed.carbs, MACRO_GOALS.carbs)}%`,
                        backgroundColor: "#06b6d4",
                      },
                    ]}
                  />
                </View>
              </View>
            </View>

            <View style={styles.macroWideCard}>
              <View style={styles.macroWideHeader}>
                <View style={styles.macroHeader}>
                  <Ionicons name="water" size={18} color="#f59e0b" />
                  <Text style={styles.macroLabel}>{t("nutrition.fat")}</Text>
                </View>
                <View style={styles.macroWideValues}>
                  <Text style={styles.macroValueSmall}>{Math.round(consumed.fat)}g</Text>
                  <Text style={styles.macroGoalSmall}>
                    {t("nutrition.gramsSlash", { n: MACRO_GOALS.fat })}
                  </Text>
                </View>
              </View>
              <View style={styles.miniProgressBarBackground}>
                <View
                  style={[
                    styles.miniProgressBarFill,
                    {
                      width: `${getMacroPercentage(consumed.fat, MACRO_GOALS.fat)}%`,
                      backgroundColor: "#f59e0b",
                    },
                  ]}
                />
              </View>
            </View>
          </View>

          <View style={styles.mealsSection}>
            <Text style={styles.sectionTitle}>{t("nutrition.mealsToday")}</Text>

            {meals.map((meal) => {
              const mealName = t(meal.nameKey);
              const expanded = selectedMealId === meal.id;
              return (
                <View key={meal.id} style={styles.mealCardContainer}>
                  <View style={styles.mealCard}>
                    <TouchableOpacity
                      onPress={() => setSelectedMealId(expanded ? null : meal.id)}
                      style={styles.mealCardHeader}
                      activeOpacity={0.7}
                    >
                      <View style={styles.mealIconAndInfo}>
                        <View
                          style={[styles.mealIconContainer, { backgroundColor: `${meal.color}20` }]}
                        >
                          <Ionicons name={meal.icon} size={24} color={meal.color} />
                        </View>
                        <View style={styles.mealInfo}>
                          <Text style={styles.mealName}>{mealName}</Text>
                          <Text style={styles.mealMeta}>
                            {meal.time} • {t("nutrition.itemsCount", { n: meal.foods.length })}
                          </Text>
                        </View>
                      </View>
                      <Ionicons
                        name={expanded ? "chevron-up" : "chevron-down"}
                        size={20}
                        color="#64748b"
                      />
                    </TouchableOpacity>

                    {expanded && (
                      <View style={styles.mealDetails}>
                        {meal.foods.map((food) => (
                          <View key={food.id} style={styles.foodRow}>
                            <View style={styles.foodInfo}>
                              <Text style={styles.foodName}>{food.name}</Text>
                              <Text style={styles.foodMeta}>
                                {t("nutrition.proteinShort", { n: food.protein })}
                                {food.carbs > 0 || food.fat > 0
                                  ? ` • ${t("nutrition.macroDetail", { carbs: food.carbs, fat: food.fat })}`
                                  : ""}
                              </Text>
                            </View>
                            <View style={styles.foodRowRight}>
                              <Text style={styles.foodCalories}>{food.cal} cal</Text>
                              <TouchableOpacity
                                onPress={() => handleRemoveFood(meal.id, food)}
                                style={styles.removeFoodBtn}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <Ionicons name="trash-outline" size={18} color="#94a3b8" />
                              </TouchableOpacity>
                            </View>
                          </View>
                        ))}

                        <TouchableOpacity
                          style={styles.addItemButton}
                          activeOpacity={0.7}
                          onPress={() => openAddModal(meal.id)}
                        >
                          <Text style={styles.addItemButtonText}>{t("nutrition.addItem")}</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>

          <View style={styles.waterSection}>
            <TouchableOpacity activeOpacity={0.85} onPress={handleWaterTap}>
              <LinearGradient
                colors={["rgba(30, 58, 138, 0.4)", "rgba(8, 145, 178, 0.4)"]}
                style={styles.waterCard}
              >
                <View style={styles.waterHeader}>
                  <View style={styles.waterTitleRow}>
                    <Ionicons name="water" size={24} color="#06b6d4" />
                    <Text style={styles.waterTitle}>{t("nutrition.hydration")}</Text>
                  </View>
                  <Text style={styles.waterValue}>
                    {t("nutrition.hydrationValue", {
                      current: waterLiters.toFixed(1),
                      goal: WATER_GOAL_L.toFixed(1),
                    })}
                  </Text>
                </View>
                <View style={styles.waterGrid}>
                  {[...Array(8)].map((_, i) => {
                    const filled = waterLiters / WATER_GOAL_L >= (i + 1) / 8;
                    return (
                      <View
                        key={i}
                        style={[styles.waterBar, { backgroundColor: filled ? "#06b6d4" : "#334155" }]}
                      />
                    );
                  })}
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </LinearGradient>

      <Modal visible={addModalOpen} animationType="fade" transparent onRequestClose={closeAddModal}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable style={styles.modalBackdrop} onPress={closeAddModal} />
          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>{t("nutrition.addItemTitle")}</Text>
              {targetMeal ? (
                <Text style={styles.modalSub}>
                  {t("nutrition.addItemSub", { meal: t(targetMeal.nameKey) })}
                </Text>
              ) : null}

              <Text style={styles.modalLabel}>{t("nutrition.foodName")}</Text>
              <TextInput
                style={modalInputStyle}
                value={foodName}
                onChangeText={setFoodName}
                placeholder={t("nutrition.foodNamePh")}
                placeholderTextColor="#64748b"
              />

              <Text style={styles.modalLabel}>{t("nutrition.calories")}</Text>
              <TextInput
                style={modalInputStyle}
                value={foodCal}
                onChangeText={setFoodCal}
                placeholder="250"
                placeholderTextColor="#64748b"
                keyboardType="decimal-pad"
              />

              <Text style={styles.modalLabel}>{t("nutrition.proteinG")}</Text>
              <TextInput
                style={modalInputStyle}
                value={foodProtein}
                onChangeText={setFoodProtein}
                placeholder="20"
                placeholderTextColor="#64748b"
                keyboardType="decimal-pad"
              />

              <Text style={styles.modalLabel}>{t("nutrition.carbsG")}</Text>
              <TextInput
                style={modalInputStyle}
                value={foodCarbs}
                onChangeText={setFoodCarbs}
                placeholder={t("nutrition.optionalZero")}
                placeholderTextColor="#64748b"
                keyboardType="decimal-pad"
              />

              <Text style={styles.modalLabel}>{t("nutrition.fatG")}</Text>
              <TextInput
                style={modalInputStyle}
                value={foodFat}
                onChangeText={setFoodFat}
                placeholder={t("nutrition.optionalZero")}
                placeholderTextColor="#64748b"
                keyboardType="decimal-pad"
              />

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.modalBtnGhost} onPress={closeAddModal}>
                  <Text style={styles.modalBtnGhostText}>{t("common.cancel")}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.modalBtnPrimary} onPress={handleAddFood}>
                  <Text style={styles.modalBtnPrimaryText}>{t("nutrition.addConfirm")}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#020617",
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: "#94a3b8",
    fontSize: 16,
  },
  backgroundGradient: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 12,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 8,
  },
  headerSubtitle: {
    color: "#94a3b8",
    fontSize: 16,
    marginBottom: 24,
  },
  caloriesCard: {
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    borderRadius: 24,
    padding: 24,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#1e293b",
    alignItems: "center",
  },
  caloriesInfo: {
    alignItems: "center",
    marginBottom: 20,
  },
  caloriesLabel: {
    color: "#94a3b8",
    fontSize: 16,
    marginBottom: 8,
  },
  caloriesValue: {
    color: "#fff",
    fontSize: 48,
    fontWeight: "bold",
  },
  caloriesGoal: {
    color: "#94a3b8",
    fontSize: 18,
  },
  progressBarBackground: {
    width: "100%",
    backgroundColor: "#1e293b",
    borderRadius: 10,
    height: 12,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 10,
  },
  macrosGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  macroSmallCard: {
    flex: 0.48,
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  macroHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  macroLabel: {
    color: "#94a3b8",
    fontSize: 14,
    marginLeft: 8,
  },
  macroValue: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 4,
  },
  macroGoal: {
    color: "#64748b",
    fontSize: 12,
    marginBottom: 12,
  },
  miniProgressBarBackground: {
    width: "100%",
    backgroundColor: "#1e293b",
    borderRadius: 6,
    height: 6,
    overflow: "hidden",
  },
  miniProgressBarFill: {
    height: "100%",
    borderRadius: 6,
  },
  macroWideCard: {
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    borderRadius: 20,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  macroWideHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  macroWideValues: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  macroValueSmall: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
  },
  macroGoalSmall: {
    color: "#64748b",
    fontSize: 14,
    marginLeft: 4,
  },
  mealsSection: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  sectionTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 16,
  },
  mealCardContainer: {
    marginBottom: 16,
  },
  mealCard: {
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  mealCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  mealIconAndInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  mealIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  mealInfo: {
    flex: 1,
  },
  mealName: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 2,
  },
  mealMeta: {
    color: "#94a3b8",
    fontSize: 14,
  },
  mealDetails: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#1e293b",
  },
  foodRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  foodInfo: {
    flex: 1,
    paddingRight: 8,
  },
  foodName: {
    color: "#fff",
    fontSize: 16,
    marginBottom: 2,
  },
  foodMeta: {
    color: "#64748b",
    fontSize: 13,
  },
  foodRowRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  foodCalories: {
    color: "#cbd5e1",
    fontSize: 15,
    fontWeight: "500",
  },
  removeFoodBtn: {
    padding: 4,
  },
  addItemButton: {
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.2)",
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 12,
    alignItems: "center",
  },
  addItemButtonText: {
    color: "#10b981",
    fontWeight: "600",
    fontSize: 15,
  },
  waterSection: {
    paddingHorizontal: 24,
  },
  waterCard: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(59, 130, 246, 0.2)",
  },
  waterHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  waterTitleRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  waterTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
    marginLeft: 10,
  },
  waterValue: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
  },
  waterGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  waterBar: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 2,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.overlay,
  },
  modalScroll: {
    flex: 1,
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  modalSheet: {
    backgroundColor: "#1e293b",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#334155",
  },
  modalTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 6,
    textAlign: "center",
  },
  modalSub: {
    color: "#94a3b8",
    fontSize: 14,
    marginBottom: 16,
    textAlign: "center",
  },
  modalLabel: {
    color: "#94a3b8",
    fontSize: 13,
    marginBottom: 6,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
    gap: 12,
  },
  modalBtnGhost: {
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  modalBtnGhostText: {
    color: "#94a3b8",
    fontSize: 16,
    fontWeight: "600",
  },
  modalBtnPrimary: {
    backgroundColor: theme.primary,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 12,
  },
  modalBtnPrimaryText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});
