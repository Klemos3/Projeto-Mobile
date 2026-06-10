import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  Pressable,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { analyzeCapture, type FormAnalysisOutput } from "../../utils/formAnalysisFromCapture";
import { FORM_CHECK_EXERCISES } from "../../data/workoutsCatalog";
import { useLocale } from "../../contexts/LocaleContext";
import { theme } from "../../constants/theme";

const HISTORY_KEY = "@ai_form_analysis_history";

const MIN_MS = 1600;

export default function FormCheck() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useLocale();
  const { exercise: exerciseParam } = useLocalSearchParams<{ exercise?: string }>();
  const cameraRef = useRef<CameraView | null>(null);
  const [facing, setFacing] = useState<CameraType>("front");
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraReady, setCameraReady] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordStartedAt, setRecordStartedAt] = useState<number | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [analysis, setAnalysis] = useState<FormAnalysisOutput | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [exercise, setExercise] = useState<string>(FORM_CHECK_EXERCISES[0] ?? "Supino reto");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [elapsedDisplay, setElapsedDisplay] = useState(0);

  useEffect(() => {
    const raw = exerciseParam;
    const e = Array.isArray(raw) ? raw[0] : raw;
    if (typeof e !== "string" || !e.trim()) return;
    try {
      const decoded = decodeURIComponent(e);
      if (decoded) setExercise(decoded);
    } catch {
      setExercise(e);
    }
  }, [exerciseParam]);

  React.useEffect(() => {
    if (!isRecording || recordStartedAt == null) {
      setElapsedDisplay(0);
      return;
    }
    const tick = () => setElapsedDisplay(Date.now() - recordStartedAt);
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [isRecording, recordStartedAt]);

  const elapsedMs = isRecording ? Math.max(0, elapsedDisplay) : 0;

  const persistHistory = useCallback(async (out: FormAnalysisOutput) => {
    try {
      const raw = await AsyncStorage.getItem(HISTORY_KEY);
      const list = raw ? (JSON.parse(raw) as FormAnalysisOutput[]) : [];
      list.unshift(out);
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 25)));
    } catch {
      /* ignore */
    }
  }, []);

  const finalizeAnalysis = useCallback(async (holdMs: number) => {
    if (!cameraRef.current) {
      Alert.alert(t("form.camTitle"), t("form.camWaitInit"));
      setIsRecording(false);
      setRecordStartedAt(null);
      return;
    }
    setAnalyzing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.38,
        skipProcessing: false,
      });
      if (!photo?.base64) {
        throw new Error("no_base64");
      }
      const w = photo.width ?? 720;
      const h = photo.height ?? 1280;
      const out = analyzeCapture({
        base64: photo.base64,
        width: w,
        height: h,
        exerciseName: exercise,
        locale,
        captureDurationMs: holdMs,
      });
      setAnalysis(out);
      setPreviewUri(photo.uri ?? null);
      await persistHistory(out);
      setShowResults(true);
    } catch {
      Alert.alert(t("form.captureFailTitle"), t("form.captureFailBody"));
    } finally {
      setAnalyzing(false);
      setIsRecording(false);
      setRecordStartedAt(null);
    }
  }, [exercise, persistHistory, locale, t]);

  const handleStartRecording = () => {
    if (!cameraReady) {
      Alert.alert(t("form.camTitle"), t("form.camWaitPreview"));
      return;
    }
    setRecordStartedAt(Date.now());
    setIsRecording(true);
  };

  const handleStopRecording = () => {
    if (!isRecording || recordStartedAt == null) return;
    const elapsed = Date.now() - recordStartedAt;
    if (elapsed < MIN_MS) {
      Alert.alert(
        t("form.recordShortTitle"),
        t("form.recordShortBody", { n: Math.ceil(MIN_MS / 1000) })
      );
      return;
    }
    void finalizeAnalysis(elapsed);
  };

  const toggleCameraFacing = () => {
    setFacing((current) => (current === "back" ? "front" : "back"));
  };

  if (!permission) {
    return (
      <View style={styles.centered}>
        <Text style={styles.loadingText}>{t("form.loading")}</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionContainer}>
        <StatusBar barStyle="dark-content" />
        <Ionicons name="camera-outline" size={80} color={theme.textMuted} />
        <Text style={styles.permissionTitle}>{t("form.camTitle")}</Text>
        <Text style={styles.permissionSubtitle}>{t("form.camBody")}</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.permissionButton} activeOpacity={0.8}>
          <Text style={styles.permissionButtonText}>{t("form.allow")}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (showResults && analysis) {
    const dateLocale = locale === "en" ? "en-US" : "pt-BR";
    return (
      <SafeAreaView style={styles.resultsContainer}>
        <StatusBar barStyle="dark-content" />
        <LinearGradient colors={[theme.bgSoft, theme.bg]} style={styles.resultsGradient}>
          <TouchableOpacity
            onPress={() => {
              setShowResults(false);
              setAnalysis(null);
              setPreviewUri(null);
            }}
            style={styles.backButton}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={28} color={theme.text} />
          </TouchableOpacity>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.resultsTitle}>{t("form.resultTitle")}</Text>
            <Text style={styles.resultsSubtitle}>{analysis.exerciseName}</Text>

            {previewUri ? (
              <View style={styles.previewWrap}>
                <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="cover" />
              </View>
            ) : null}

            <Text style={styles.disclaimer}>{t("form.disclaimer")}</Text>

            <LinearGradient
              colors={[theme.primary, theme.primaryDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.scoreCard}
            >
              <Text style={styles.scoreLabel}>{t("form.overall")}</Text>
              <Text style={styles.scoreValue}>{analysis.overallNote.toFixed(1)}</Text>
              <Text style={styles.scoreSlash}>{t("form.outOf10")}</Text>
              <Text style={styles.scoreStatus}>{analysis.overallLabel}</Text>
            </LinearGradient>

            <View style={styles.analysisCard}>
              <Text style={styles.blockTitle}>{t("form.criteriaTitle")}</Text>
              {analysis.criteria.map((c, idx) => (
                <View
                  key={c.title}
                  style={[styles.analysisRow, idx === analysis.criteria.length - 1 && { marginBottom: 0 }]}
                >
                  <View
                    style={[
                      styles.iconBadge,
                      {
                        backgroundColor:
                          c.tone === "good"
                            ? "rgba(16, 185, 129, 0.2)"
                            : c.tone === "warn"
                              ? "rgba(245, 158, 11, 0.2)"
                              : "rgba(148, 163, 184, 0.2)",
                      },
                    ]}
                  >
                    <Ionicons
                      name={c.tone === "good" ? "checkmark-circle" : c.tone === "warn" ? "warning" : "remove-circle"}
                      size={24}
                      color={c.tone === "good" ? theme.primary : c.tone === "warn" ? "#f59e0b" : theme.textMuted}
                    />
                  </View>
                  <View style={styles.analysisTextContent}>
                    <View style={styles.criterionHeader}>
                      <Text style={styles.analysisItemTitle}>{c.title}</Text>
                      <Text style={styles.notaBadge}>{c.nota.toFixed(1)}/10</Text>
                    </View>
                    <Text style={styles.analysisItemDesc}>{c.evaluation}</Text>
                  </View>
                </View>
              ))}
            </View>

            <LinearGradient colors={["#ede9fe", "#e0f2fe"]} style={styles.recommendationCard}>
              <View style={styles.recommendationHeader}>
                <Ionicons name="bulb" size={24} color="#7c3aed" />
                <Text style={styles.recommendationTitle}>{t("form.recTitle")}</Text>
              </View>
              {analysis.recommendations.map((line, i) => (
                <Text key={i} style={styles.recommendationText}>
                  • {line}
                </Text>
              ))}
            </LinearGradient>

            <Text style={styles.metaTime}>
              {t("form.captured")} {new Date(analysis.capturedAtIso).toLocaleString(dateLocale)}
            </Text>

            <TouchableOpacity
              onPress={() => {
                setShowResults(false);
                setAnalysis(null);
                setPreviewUri(null);
              }}
              style={styles.newAnalysisButton}
              activeOpacity={0.8}
            >
              <Text style={styles.newAnalysisButtonText}>{t("form.newAnalysis")}</Text>
            </TouchableOpacity>
          </ScrollView>
        </LinearGradient>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.cameraRoot}>
      <StatusBar hidden />
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        mode="picture"
        onCameraReady={() => setCameraReady(true)}
      >
        <LinearGradient
          colors={["rgba(0,0,0,0.85)", "transparent"]}
          style={[styles.cameraTopOverlay, { paddingTop: insets.top + 12 }]}
        >
          <Text style={styles.cameraTitle}>
            {isRecording ? t("form.capturing") : t("form.correctionTitle")}
          </Text>
          <Text style={styles.cameraSubtitle}>
            {isRecording
              ? t("form.subRec", { t: (elapsedMs / 1000).toFixed(1) })
              : t("form.subIdle", { exercise })}
          </Text>
          {!cameraReady ? (
            <Text style={styles.cameraHint}>{t("form.initCam")}</Text>
          ) : null}
        </LinearGradient>

        <View style={styles.cameraGuideContainer}>
          {!isRecording ? (
            <View style={styles.guideFrame} />
          ) : (
            <View style={styles.activeGuideFrame}>
              <Ionicons name="scan" size={60} color="#10b981" />
            </View>
          )}
        </View>

        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.88)"]}
          style={[styles.cameraBottomOverlay, { paddingBottom: insets.bottom + 16 }]}
        >
          <View style={styles.controlsRow}>
            <TouchableOpacity
              onPress={toggleCameraFacing}
              style={styles.iconButton}
              disabled={isRecording || analyzing}
              activeOpacity={0.7}
            >
              <Ionicons name="camera-reverse" size={28} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={isRecording ? handleStopRecording : handleStartRecording}
              style={[
                styles.recordButton,
                { backgroundColor: isRecording ? "#ef4444" : "#10b981" },
              ]}
              disabled={analyzing || !cameraReady}
              activeOpacity={0.8}
            >
              <Ionicons name={isRecording ? "stop" : "videocam"} size={34} color="#fff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              activeOpacity={0.7}
              onPress={() => setSettingsOpen(true)}
              disabled={isRecording || analyzing}
            >
              <Ionicons name="settings" size={28} color="#fff" />
            </TouchableOpacity>
          </View>

          <Text style={styles.controlHint}>
            {analyzing
              ? t("form.analyzing")
              : isRecording
                ? t("form.hintRec")
                : t("form.hintIdle")}
          </Text>
        </LinearGradient>
      </CameraView>

      {analyzing ? (
        <View style={styles.analyzingOverlay}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={styles.analyzingText}>{t("form.overlayAnalyzing")}</Text>
        </View>
      ) : null}

      <Modal visible={settingsOpen} animationType="fade" transparent onRequestClose={() => setSettingsOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setSettingsOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>{t("form.exerciseTitle")}</Text>
            <Text style={styles.modalSub}>{t("form.exerciseSub")}</Text>
            <ScrollView
              style={styles.exercisePickerScroll}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
            >
              {FORM_CHECK_EXERCISES.map((name) => (
                <TouchableOpacity
                  key={name}
                  style={[styles.exerciseRow, exercise === name && styles.exerciseRowActive]}
                  onPress={() => {
                    setExercise(name);
                    setSettingsOpen(false);
                  }}
                >
                  <Ionicons
                    name={exercise === name ? "radio-button-on" : "radio-button-off"}
                    size={22}
                    color={exercise === name ? theme.primary : theme.textMuted}
                  />
                  <Text style={styles.exerciseLabel}>{name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.modalClose} onPress={() => setSettingsOpen(false)}>
              <Text style={styles.modalCloseText}>{t("common.close")}</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    backgroundColor: theme.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: theme.textSecondary,
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: theme.bg,
    paddingHorizontal: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  permissionTitle: {
    color: theme.text,
    fontSize: 24,
    fontWeight: "bold",
    marginTop: 24,
    marginBottom: 12,
    textAlign: "center",
  },
  permissionSubtitle: {
    color: theme.textMuted,
    textAlign: "center",
    marginBottom: 32,
    fontSize: 16,
  },
  permissionButton: {
    backgroundColor: theme.primary,
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  permissionButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 18,
  },
  resultsContainer: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  resultsGradient: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backButton: {
    marginBottom: 16,
    width: 44,
    minHeight: 44,
    justifyContent: "center",
  },
  resultsTitle: {
    color: theme.text,
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 6,
  },
  resultsSubtitle: {
    color: theme.textMuted,
    fontSize: 16,
    marginBottom: 16,
  },
  previewWrap: {
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.border,
    height: 200,
    backgroundColor: theme.surfaceMuted,
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  disclaimer: {
    color: theme.textMuted,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 16,
  },
  scoreCard: {
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    marginBottom: 20,
  },
  scoreLabel: {
    color: "rgba(255, 255, 255, 0.9)",
    fontSize: 15,
    marginBottom: 6,
  },
  scoreValue: {
    color: "#fff",
    fontSize: 56,
    fontWeight: "bold",
  },
  scoreSlash: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 18,
    marginTop: -4,
    marginBottom: 6,
  },
  scoreStatus: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
  },
  analysisCard: {
    backgroundColor: theme.surface,
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.border,
  },
  blockTitle: {
    color: theme.textMuted,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 14,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  analysisRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 18,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  analysisTextContent: {
    flex: 1,
  },
  criterionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  analysisItemTitle: {
    color: theme.text,
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
  },
  notaBadge: {
    color: theme.primaryDark,
    fontSize: 15,
    fontWeight: "800",
  },
  analysisItemDesc: {
    color: theme.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  recommendationCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 12,
  },
  recommendationHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  recommendationTitle: {
    color: theme.text,
    fontSize: 17,
    fontWeight: "bold",
    marginLeft: 10,
  },
  recommendationText: {
    color: theme.textSecondary,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 6,
  },
  metaTime: {
    color: theme.textMuted,
    fontSize: 12,
    textAlign: "center",
    marginBottom: 8,
  },
  newAnalysisButton: {
    backgroundColor: theme.primary,
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: 8,
    marginBottom: 28,
    alignItems: "center",
  },
  newAnalysisButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 17,
  },
  cameraRoot: {
    flex: 1,
    backgroundColor: "#000",
  },
  camera: {
    flex: 1,
  },
  cameraTopOverlay: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  cameraTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
  },
  cameraSubtitle: {
    color: "#e2e8f0",
    textAlign: "center",
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
  },
  cameraHint: {
    color: "#fbbf24",
    textAlign: "center",
    marginTop: 10,
    fontSize: 13,
  },
  cameraGuideContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  guideFrame: {
    borderWidth: 4,
    borderColor: "rgba(16, 185, 129, 0.5)",
    borderRadius: 30,
    width: 280,
    height: 400,
  },
  activeGuideFrame: {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderWidth: 4,
    borderColor: theme.primary,
    borderRadius: 30,
    width: 280,
    height: 400,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraBottomOverlay: {
    paddingHorizontal: 20,
    paddingTop: 28,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  iconButton: {
    backgroundColor: "rgba(30, 41, 59, 0.85)",
    borderRadius: 30,
    padding: 16,
  },
  recordButton: {
    borderRadius: 40,
    padding: 22,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  controlHint: {
    color: "#cbd5e1",
    textAlign: "center",
    marginTop: 18,
    fontSize: 13,
  },
  analyzingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    alignItems: "center",
    justifyContent: "center",
  },
  analyzingText: {
    color: "#f1f5f9",
    marginTop: 16,
    fontSize: 16,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: theme.overlay,
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    backgroundColor: theme.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.border,
    maxHeight: "90%",
  },
  modalTitle: {
    color: theme.text,
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 6,
  },
  modalSub: {
    color: theme.textMuted,
    fontSize: 14,
    marginBottom: 12,
  },
  exercisePickerScroll: {
    maxHeight: 360,
    marginBottom: 4,
  },
  exerciseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
  },
  exerciseRowActive: {
    backgroundColor: "rgba(16, 185, 129, 0.12)",
  },
  exerciseLabel: {
    color: theme.text,
    fontSize: 16,
    flex: 1,
  },
  modalClose: {
    marginTop: 12,
    alignItems: "center",
    paddingVertical: 12,
  },
  modalCloseText: {
    color: theme.primaryDark,
    fontWeight: "700",
    fontSize: 16,
  },
});
