import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Linking,
  Pressable,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAuth } from "../../contexts/AuthContext";
import { useLocale } from "../../contexts/LocaleContext";
import { theme } from "../../constants/theme";
import { STRINGS } from "../../locales/strings";

const PREF_BODY_STATS = "@ai_trainer_body_stats";

type BodyStats = {
  weightKg: number;
  heightCm: number;
  goalKg: number;
};

type StatField = "weight" | "height" | "goal";

const DEFAULT_BODY_STATS: BodyStats = {
  weightKg: 78,
  heightCm: 175,
  goalKg: 75,
};

function calcBmi(weightKg: number, heightCm: number): number | null {
  if (weightKg <= 0 || heightCm <= 0) return null;
  const h = heightCm / 100;
  return Math.round((weightKg / (h * h)) * 10) / 10;
}

function parseStatNumber(value: string): number {
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const first = parts[0][0] ?? "";
  const last = parts[parts.length - 1][0] ?? "";
  return `${first}${last}`.toUpperCase() || "?";
}

type MenuAction =
  | "personal"
  | "security"
  | "language"
  | "help"
  | "support"
  | "rate";

export default function Profile() {
  const router = useRouter();
  const { user, logout, updateProfile, changePassword } = useAuth();
  const { t, locale, setLocale } = useLocale();
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [pwdCurrent, setPwdCurrent] = useState("");
  const [pwdNew, setPwdNew] = useState("");
  const [pwdConfirm, setPwdConfirm] = useState("");
  const [bodyStats, setBodyStats] = useState<BodyStats>(DEFAULT_BODY_STATS);
  const [statModalOpen, setStatModalOpen] = useState(false);
  const [editingStat, setEditingStat] = useState<StatField | null>(null);
  const [statEditValue, setStatEditValue] = useState("");

  const persistBodyStats = useCallback(async (next: BodyStats) => {
    try {
      await AsyncStorage.setItem(PREF_BODY_STATS, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const statsRaw = await AsyncStorage.getItem(PREF_BODY_STATS);
        if (!alive) return;
        if (statsRaw) {
          const saved = JSON.parse(statsRaw) as Partial<BodyStats>;
          setBodyStats({
            weightKg:
              typeof saved.weightKg === "number" && saved.weightKg > 0
                ? saved.weightKg
                : DEFAULT_BODY_STATS.weightKg,
            heightCm:
              typeof saved.heightCm === "number" && saved.heightCm > 0
                ? saved.heightCm
                : DEFAULT_BODY_STATS.heightCm,
            goalKg:
              typeof saved.goalKg === "number" && saved.goalKg > 0
                ? saved.goalKg
                : DEFAULT_BODY_STATS.goalKg,
          });
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (profileModalOpen && user) setEditName(user.name);
  }, [profileModalOpen, user]);

  const menuSections = useMemo(
    () => [
      {
        title: t("profile.sectionAccount"),
        items: [
          { key: "personal", icon: "person" as const, label: t("profile.personal"), color: "#10b981", action: "personal" as const },
          { key: "security", icon: "lock-closed" as const, label: t("profile.security"), color: "#06b6d4", action: "security" as const },
        ],
      },
      {
        title: t("profile.sectionPrefs"),
        items: [
          { key: "lang", icon: "language" as const, label: t("profile.language"), color: "#ec4899", action: "language" as const },
        ],
      },
      {
        title: t("profile.sectionSupport"),
        items: [
          { key: "help", icon: "help-circle" as const, label: t("profile.help"), color: "#10b981", action: "help" as const },
          { key: "support", icon: "chatbubble" as const, label: t("profile.support"), color: "#06b6d4", action: "support" as const },
          { key: "rate", icon: "star" as const, label: t("profile.rate"), color: "#f59e0b", action: "rate" as const },
        ],
      },
    ],
    [t]
  );

  const openProfileEditor = () => {
    setEditName(user?.name ?? "");
    setProfileModalOpen(true);
  };

  const handleMenuAction = async (action: MenuAction) => {
    switch (action) {
      case "personal":
        openProfileEditor();
        break;
      case "security":
        setPwdCurrent("");
        setPwdNew("");
        setPwdConfirm("");
        setPasswordModalOpen(true);
        break;
      case "language":
        setLanguageModalOpen(true);
        break;
      case "help":
        try {
          await Linking.openURL("https://docs.expo.dev/");
        } catch {
          Alert.alert(t("profile.help"), t("profile.helpFail"));
        }
        break;
      case "support": {
        const subject = encodeURIComponent("Suporte — AI Trainer");
        const body = encodeURIComponent(`Olá,\n\nE-mail da conta: ${user?.email ?? ""}\n\n`);
        const url = `mailto:suporte@aitrainer.app?subject=${subject}&body=${body}`;
        const ok = await Linking.canOpenURL(url);
        if (ok) await Linking.openURL(url);
        else Alert.alert(t("profile.support"), t("profile.supportFallback"));
        break;
      }
      case "rate":
        Alert.alert(t("profile.rateTitle"), t("profile.rateBody"));
        break;
      default:
        break;
    }
  };

  const handleSaveProfile = async () => {
    const r = await updateProfile(editName);
    if (r.ok) {
      setProfileModalOpen(false);
      Alert.alert(t("profile.savedProfile"), t("profile.savedProfileOk"));
    } else Alert.alert(t("profile.savedProfile"), r.message);
  };

  const handleSavePassword = async () => {
    if (pwdNew !== pwdConfirm) {
      Alert.alert(t("auth.pwdMismatchTitle"), t("auth.pwdMismatchBody"));
      return;
    }
    const r = await changePassword(pwdCurrent, pwdNew);
    if (r.ok) {
      setPasswordModalOpen(false);
      setPwdCurrent("");
      setPwdNew("");
      setPwdConfirm("");
      Alert.alert(t("profile.savedPwd"), t("profile.savedPwdOk"));
    } else Alert.alert(t("profile.savedPwd"), r.message);
  };

  const handleLogout = () => {
    Alert.alert(t("profile.logoutTitle"), t("profile.logoutAsk"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("profile.logoutAction"),
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  const bmi = useMemo(
    () => calcBmi(bodyStats.weightKg, bodyStats.heightCm),
    [bodyStats.weightKg, bodyStats.heightCm]
  );

  const stats = useMemo(
    () => [
      {
        key: "weight" as const,
        labelKey: "profile.statWeight" as const,
        value: `${bodyStats.weightKg}kg`,
        icon: "barbell" as const,
        editable: true as const,
      },
      {
        key: "height" as const,
        labelKey: "profile.statHeight" as const,
        value: `${bodyStats.heightCm}cm`,
        icon: "resize" as const,
        editable: true as const,
      },
      {
        key: "bmi" as const,
        labelKey: "profile.statBmi" as const,
        value: bmi != null ? String(bmi) : "—",
        icon: "analytics" as const,
        editable: false as const,
      },
      {
        key: "goal" as const,
        labelKey: "profile.statGoal" as const,
        value: `${bodyStats.goalKg}kg`,
        icon: "flag" as const,
        editable: true as const,
      },
    ],
    [bodyStats, bmi]
  );

  const openStatEditor = (field: StatField) => {
    const current =
      field === "weight"
        ? bodyStats.weightKg
        : field === "height"
          ? bodyStats.heightCm
          : bodyStats.goalKg;
    setEditingStat(field);
    setStatEditValue(String(current));
    setStatModalOpen(true);
  };

  const closeStatEditor = () => {
    setStatModalOpen(false);
    setEditingStat(null);
    setStatEditValue("");
  };

  const handleSaveStat = () => {
    if (!editingStat) return;
    const n = parseStatNumber(statEditValue);
    if (!Number.isFinite(n) || n <= 0) {
      Alert.alert(statModalTitle, t("profile.statInvalid"));
      return;
    }

    const rounded = Math.round(n * 10) / 10;
    const next: BodyStats = { ...bodyStats };

    if (editingStat === "weight") next.weightKg = rounded;
    else if (editingStat === "height") next.heightCm = rounded;
    else next.goalKg = rounded;

    setBodyStats(next);
    void persistBodyStats(next);
    closeStatEditor();
    Alert.alert(statModalTitle, t("profile.statSaved"));
  };

  const statModalTitle =
    editingStat === "weight"
      ? t("profile.statEditWeight")
      : editingStat === "height"
        ? t("profile.statEditHeight")
        : editingStat === "goal"
          ? t("profile.statEditGoal")
          : "";

  const statModalPlaceholder =
    editingStat === "weight"
      ? t("profile.statWeightPh")
      : editingStat === "height"
        ? t("profile.statHeightPh")
        : editingStat === "goal"
          ? t("profile.statGoalPh")
          : "";

  const displayName = user?.name ?? t("profile.userDefault");
  const displayEmail = user?.email ?? "";
  const avatarLetters = initialsFromName(displayName);

  const modalInputStyle = {
    backgroundColor: theme.surfaceMuted,
    borderWidth: 1,
    borderColor: theme.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.text,
    fontSize: 16,
    marginBottom: 14,
  };

  const pickLangStrings = (next: "pt" | "en") => STRINGS[next];

  const applyLocale = async (next: "pt" | "en") => {
    await setLocale(next);
    setLanguageModalOpen(false);
    const S = pickLangStrings(next);
    Alert.alert(S["profile.langSavedTitle"], next === "pt" ? S["profile.langSavedPt"] : S["profile.langSavedEn"]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <LinearGradient colors={[theme.bgSoft, theme.bg]} style={styles.backgroundGradient}>
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          <View style={styles.profileHeader}>
            <LinearGradient
              colors={["#10b981", "#06b6d4"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatarContainer}
            >
              <Text style={styles.avatarText}>{avatarLetters}</Text>
            </LinearGradient>
            <Text style={styles.profileName}>{displayName}</Text>
            <Text style={styles.profileEmail}>{displayEmail}</Text>
            <TouchableOpacity style={styles.editProfileButton} activeOpacity={0.7} onPress={openProfileEditor}>
              <Text style={styles.editProfileText}>{t("profile.edit")}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.statsContainer}>
            <View style={styles.statsGrid}>
              {stats.map((stat) => {
                const cardContent = (
                  <>
                    <Ionicons name={stat.icon} size={20} color={theme.primary} />
                    <Text style={styles.statValue}>{stat.value}</Text>
                    <Text style={styles.statLabel}>{t(stat.labelKey)}</Text>
                  </>
                );

                if (!stat.editable) {
                  return (
                    <Pressable
                      key={stat.key}
                      style={styles.statCard}
                      onPress={() => Alert.alert(t("profile.statBmi"), t("profile.statBmiAuto"))}
                    >
                      {cardContent}
                    </Pressable>
                  );
                }

                return (
                  <TouchableOpacity
                    key={stat.key}
                    style={styles.statCard}
                    activeOpacity={0.75}
                    onPress={() => openStatEditor(stat.key)}
                  >
                    {cardContent}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.menuContainer}>
            {menuSections.map((section, sIndex) => (
              <View key={section.title} style={styles.menuSection}>
                <Text style={styles.menuSectionTitle}>{section.title.toUpperCase()}</Text>
                <View style={styles.menuList}>
                  {section.items.map((item) => (
                    <Pressable
                      key={item.key}
                      android_ripple={{ color: "rgba(16, 185, 129, 0.12)" }}
                      style={({ pressed }) => [
                        styles.menuItemCard,
                        pressed && styles.menuRowPressed,
                      ]}
                      onPress={() => void handleMenuAction(item.action)}
                    >
                      <View style={styles.menuRow}>
                        <View style={styles.menuItemLeft}>
                          <View style={[styles.menuIconBadge, { backgroundColor: `${item.color}33` }]}>
                            <Ionicons name={item.icon} size={20} color={item.color} />
                          </View>
                          <Text style={styles.menuItemLabel}>{item.label}</Text>
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </View>

          <View style={styles.logoutContainer}>
            <TouchableOpacity onPress={handleLogout} style={styles.logoutButton} activeOpacity={0.8}>
              <View style={styles.logoutContent}>
                <Ionicons name="log-out" size={20} color="#ef4444" />
                <Text style={styles.logoutText}>{t("profile.logout")}</Text>
              </View>
            </TouchableOpacity>
          </View>

          <View style={styles.versionContainer}>
            <Text style={styles.versionText}>{t("profile.version")}</Text>
          </View>
        </ScrollView>
      </LinearGradient>

      <Modal visible={profileModalOpen} animationType="fade" transparent onRequestClose={() => setProfileModalOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setProfileModalOpen(false)} />
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{t("profile.modalEdit")}</Text>
            <Text style={styles.modalLabel}>{t("auth.name")}</Text>
            <TextInput
              style={modalInputStyle as any}
              value={editName}
              onChangeText={setEditName}
              placeholder={t("auth.namePh")}
              placeholderTextColor={theme.textMuted}
            />
            <Text style={styles.modalLabel}>{t("auth.email")}</Text>
            <TextInput
              style={[modalInputStyle as any, styles.modalInputDisabled]}
              value={displayEmail}
              editable={false}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnGhost} onPress={() => setProfileModalOpen(false)}>
                <Text style={styles.modalBtnGhostText}>{t("common.cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnPrimary} onPress={() => void handleSaveProfile()}>
                <Text style={styles.modalBtnPrimaryText}>{t("common.save")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={passwordModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setPasswordModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setPasswordModalOpen(false)} />
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{t("profile.modalPwd")}</Text>
            <Text style={styles.modalLabel}>{t("profile.currentPwd")}</Text>
            <TextInput
              style={modalInputStyle as any}
              value={pwdCurrent}
              onChangeText={setPwdCurrent}
              placeholder="••••••••"
              placeholderTextColor={theme.textMuted}
              secureTextEntry
            />
            <Text style={styles.modalLabel}>{t("profile.newPwd")}</Text>
            <TextInput
              style={modalInputStyle as any}
              value={pwdNew}
              onChangeText={setPwdNew}
              placeholder={t("auth.passwordMin")}
              placeholderTextColor={theme.textMuted}
              secureTextEntry
            />
            <Text style={styles.modalLabel}>{t("profile.confirmPwd")}</Text>
            <TextInput
              style={modalInputStyle as any}
              value={pwdConfirm}
              onChangeText={setPwdConfirm}
              placeholder={t("profile.pwdPh")}
              placeholderTextColor={theme.textMuted}
              secureTextEntry
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnGhost} onPress={() => setPasswordModalOpen(false)}>
                <Text style={styles.modalBtnGhostText}>{t("common.cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnPrimary} onPress={() => void handleSavePassword()}>
                <Text style={styles.modalBtnPrimaryText}>{t("common.save")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={statModalOpen}
        animationType="fade"
        transparent
        onRequestClose={closeStatEditor}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable style={styles.modalBackdrop} onPress={closeStatEditor} />
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>{statModalTitle}</Text>
            <TextInput
              style={modalInputStyle as object}
              value={statEditValue}
              onChangeText={setStatEditValue}
              placeholder={statModalPlaceholder}
              placeholderTextColor={theme.textMuted}
              keyboardType="decimal-pad"
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnGhost} onPress={closeStatEditor}>
                <Text style={styles.modalBtnGhostText}>{t("common.cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnPrimary} onPress={handleSaveStat}>
                <Text style={styles.modalBtnPrimaryText}>{t("common.save")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={languageModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setLanguageModalOpen(false)}
      >
        <Pressable style={styles.langOverlay} onPress={() => setLanguageModalOpen(false)}>
          <Pressable style={styles.langCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.langTitle}>{t("profile.langSheetTitle")}</Text>
            <Text style={styles.langSub}>{t("profile.langSheetSub")}</Text>
            <TouchableOpacity
              style={[styles.langRow, locale === "pt" && styles.langRowActive]}
              onPress={() => void applyLocale("pt")}
            >
              <Text style={styles.langRowText}>{t("profile.langPt")}</Text>
              {locale === "pt" ? <Ionicons name="checkmark" size={22} color={theme.primary} /> : null}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.langRow, locale === "en" && styles.langRowActive]}
              onPress={() => void applyLocale("en")}
            >
              <Text style={styles.langRowText}>{t("profile.langEn")}</Text>
              {locale === "en" ? <Ionicons name="checkmark" size={22} color={theme.primary} /> : null}
            </TouchableOpacity>
            <TouchableOpacity style={styles.langCloseBtn} onPress={() => setLanguageModalOpen(false)}>
              <Text style={styles.langCloseBtnText}>{t("common.close")}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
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
  scrollView: {
    flex: 1,
  },
  profileHeader: {
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: "center",
  },
  avatarContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  avatarText: {
    color: "#fff",
    fontSize: 30,
    fontWeight: "bold",
  },
  profileName: {
    color: theme.text,
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 4,
  },
  profileEmail: {
    color: theme.textMuted,
    fontSize: 16,
    marginBottom: 16,
  },
  editProfileButton: {
    backgroundColor: theme.surface,
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  editProfileText: {
    color: theme.primaryDark,
    fontWeight: "600",
  },
  statsContainer: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  statCard: {
    width: "48%",
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  statValue: {
    color: theme.text,
    fontSize: 22,
    fontWeight: "bold",
    marginTop: 8,
    marginBottom: 4,
  },
  statLabel: {
    color: theme.textMuted,
    fontSize: 14,
  },
  menuContainer: {
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  menuSection: {
    marginBottom: 24,
  },
  menuSectionTitle: {
    color: theme.textMuted,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 12,
    marginLeft: 4,
  },
  menuList: {
    gap: 10,
  },
  menuItemCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: theme.border,
    alignSelf: "stretch",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    minHeight: 54,
    width: "100%",
  },
  menuRowPressed: {
    backgroundColor: theme.surfaceMuted,
  },
  menuItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  menuIconBadge: {
    borderRadius: 12,
    padding: 8,
    marginRight: 12,
  },
  menuItemLabel: {
    color: theme.text,
    fontSize: 16,
    flex: 1,
  },
  logoutContainer: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  logoutButton: {
    backgroundColor: "rgba(239, 68, 68, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.25)",
    paddingVertical: 18,
    borderRadius: 16,
  },
  logoutContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutText: {
    color: "#ef4444",
    fontWeight: "bold",
    fontSize: 16,
    marginLeft: 10,
  },
  versionContainer: {
    alignItems: "center",
    paddingBottom: 40,
  },
  versionText: {
    color: theme.textSecondary,
    fontSize: 14,
  },
  langOverlay: {
    flex: 1,
    backgroundColor: theme.overlay,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  langCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.border,
  },
  langTitle: {
    color: theme.text,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6,
  },
  langSub: {
    color: theme.textMuted,
    fontSize: 14,
    marginBottom: 16,
  },
  langRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 10,
    backgroundColor: theme.surfaceMuted,
  },
  langRowActive: {
    borderColor: theme.primary,
    backgroundColor: "rgba(16, 185, 129, 0.08)",
  },
  langRowText: {
    color: theme.text,
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
    marginRight: 8,
  },
  langCloseBtn: {
    marginTop: 8,
    alignSelf: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  langCloseBtnText: {
    color: theme.textMuted,
    fontSize: 15,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.overlay,
  },
  modalSheet: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: theme.border,
  },
  modalTitle: {
    color: theme.text,
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 20,
    textAlign: "center",
  },
  modalLabel: {
    color: theme.textSecondary,
    fontSize: 13,
    marginBottom: 6,
  },
  modalInputDisabled: {
    opacity: 0.65,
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
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnGhostText: {
    color: theme.textMuted,
    fontSize: 16,
    fontWeight: "600",
  },
  modalBtnPrimary: {
    backgroundColor: theme.primary,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnPrimaryText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});
