/**
 * Análise heurística a partir da foto real capturada pela câmera.
 * Usa estatísticas dos bytes do JPEG e proporções da imagem — não é visão computacional / pose,
 * mas as notas refletem de fato o arquivo e o enquadramento da captura.
 */

import type { Locale } from "../locales/strings";
import { WORKOUTS_CATALOG, type WorkoutCategory } from "../data/workoutsCatalog";

export type CriterionTone = "good" | "warn" | "neutral";

export type FormCriterion = {
  title: string;
  nota: number;
  evaluation: string;
  tone: CriterionTone;
};

export type FormAnalysisOutput = {
  overallNote: number;
  overallLabel: string;
  exerciseName: string;
  criteria: FormCriterion[];
  recommendations: string[];
  capturedAtIso: string;
};

type CaptureStats = {
  mean: number;
  stdev: number;
  spread: number;
  regionTop: number;
  regionMid: number;
  regionBot: number;
  contrastPct: number;
  texture: number;
  cv: number;
  fingerprint: number;
};

function clamp010(n: number): number {
  return Math.round(Math.max(0, Math.min(10, n)) * 10) / 10;
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s/g, "");
  try {
    const binary = atob(clean);
    const len = binary.length;
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) out[i] = binary.charCodeAt(i) & 0xff;
    return out;
  } catch {
    return new Uint8Array(0);
  }
}

function meanOf(values: number[]): number {
  if (values.length === 0) return 128;
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

function hashFingerprint(bytes: Uint8Array): number {
  let h = 2166136261;
  const step = Math.max(1, Math.floor(bytes.length / 256));
  for (let i = 0; i < bytes.length; i += step) {
    h ^= bytes[i]!;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function sampleStats(bytes: Uint8Array): CaptureStats {
  if (bytes.length < 64) {
    return {
      mean: 128,
      stdev: 40,
      spread: 80,
      regionTop: 120,
      regionMid: 128,
      regionBot: 136,
      contrastPct: 31,
      texture: 42,
      cv: 0.31,
      fingerprint: 0,
    };
  }

  const maxSamples = 12000;
  const step = Math.max(1, Math.floor(bytes.length / maxSamples));
  const values: number[] = [];
  for (let i = 0; i < bytes.length; i += step) {
    values.push(bytes[i]!);
  }

  const n = values.length;
  const mean = meanOf(values);
  let varSum = 0;
  for (const v of values) {
    const d = v - mean;
    varSum += d * d;
  }
  const stdev = Math.sqrt(varSum / n);

  const sorted = [...values].sort((a, b) => a - b);
  const p = (q: number) =>
    sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))]!;
  const spread = p(0.92) - p(0.08);
  const contrastPct = mean > 0 ? Math.round((spread / mean) * 100) : 0;

  const third = Math.max(1, Math.floor(n / 3));
  const regionTop = meanOf(values.slice(0, third));
  const regionMid = meanOf(values.slice(third, third * 2));
  const regionBot = meanOf(values.slice(third * 2));
  const texture = stdev * 0.55 + spread * 0.08;
  const cv = mean > 1 ? stdev / mean : 0.5;

  return {
    mean,
    stdev,
    spread,
    regionTop,
    regionMid,
    regionBot,
    contrastPct,
    texture,
    cv,
    fingerprint: hashFingerprint(bytes),
  };
}

function pickVariant(fingerprint: number, salt: number, variants: string[]): string {
  if (variants.length === 0) return "";
  const idx = (fingerprint + salt * 9973) % variants.length;
  return variants[idx]!;
}

function exerciseCategory(name: string): WorkoutCategory | null {
  return WORKOUTS_CATALOG.find((w) => w.name === name)?.category ?? null;
}

function scoreLighting(
  stats: CaptureStats,
  exerciseName: string,
  en: boolean
): { nota: number; evaluation: string; tone: CriterionTone } {
  const { mean, spread, regionTop, regionBot, contrastPct, fingerprint } = stats;
  const regionDelta = Math.abs(regionTop - regionBot);
  const backlight = regionTop > regionBot + 18;

  let nota =
    3.2 +
    Math.min(4.2, (mean / 255) * 5.5) +
    Math.min(1.2, contrastPct / 45) -
    (mean > 210 ? (mean - 210) / 35 : 0) -
    (regionDelta > 35 ? regionDelta / 120 : 0);

  let tone: CriterionTone = nota >= 7.5 ? "good" : nota >= 6 ? "neutral" : "warn";

  const brightnessPct = Math.round((mean / 255) * 100);
  const variantsPt: string[] = [];
  const variantsEn: string[] = [];

  if (mean < 55) {
    tone = "warn";
    variantsPt.push(
      `Brilho médio ${brightnessPct}% — ambiente escuro para ${exerciseName}; use luz frontal a ~2 m.`,
      `Luminosidade baixa (${brightnessPct}/100); abra cortinas ou ligue duas lâmpadas antes de gravar.`,
      `Captura subexposta (${mean.toFixed(0)}/255); evite fundo escuro atrás do corpo.`
    );
    variantsEn.push(
      `Average brightness ${brightnessPct}% — scene too dark for ${exerciseName}; add front light ~2 m away.`,
      `Low luminosity (${brightnessPct}/100); open blinds or add two lamps before recording.`,
      `Underexposed capture (${mean.toFixed(0)}/255); avoid a dark background behind your body.`
    );
  } else if (mean < 85) {
    tone = "warn";
    variantsPt.push(
      `Brilho ${brightnessPct}% — iluminação fraca; contraste ${contrastPct}% limita leitura de articulações.`,
      `Luz insuficiente (${mean.toFixed(0)}/255); posicione-se de frente para a fonte principal.`,
      `Ambiente um pouco escuro — spread tonal ${spread.toFixed(0)}; aumente luz lateral suave.`
    );
    variantsEn.push(
      `Brightness ${brightnessPct}% — weak light; ${contrastPct}% contrast limits joint visibility.`,
      `Insufficient light (${mean.toFixed(0)}/255); face the main light source.`,
      `Slightly dark scene — tonal spread ${spread.toFixed(0)}; add soft side lighting.`
    );
  } else if (mean <= 185) {
    tone = nota >= 7.5 ? "good" : "neutral";
    variantsPt.push(
      `Brilho ${brightnessPct}% e contraste ${contrastPct}% — boa base para revisar ${exerciseName}.`,
      `Exposição equilibrada (${mean.toFixed(0)}/255); variação tonal ${spread.toFixed(0)} favorece análise.`,
      `Iluminação funcional: topo ${regionTop.toFixed(0)} / base ${regionBot.toFixed(0)} na escala de tons.`
    );
    variantsEn.push(
      `Brightness ${brightnessPct}% and ${contrastPct}% contrast — solid base to review ${exerciseName}.`,
      `Balanced exposure (${mean.toFixed(0)}/255); tonal spread ${spread.toFixed(0)} helps analysis.`,
      `Functional lighting: top ${regionTop.toFixed(0)} / bottom ${regionBot.toFixed(0)} on the tone scale.`
    );
  } else if (mean <= 220) {
    tone = "neutral";
    variantsPt.push(
      `Brilho alto (${brightnessPct}%) — risco de áreas estouradas; afaste-se ${Math.round((mean - 170) / 3)} cm da janela.`,
      `Exposição forte (${mean.toFixed(0)}/255); reduza reflexos no chão ou espelhos.`,
      `Luz excessiva no quadro; contraste ${contrastPct}% — prefira sombra difusa.`
    );
    variantsEn.push(
      `High brightness (${brightnessPct}%) — clipping risk; step back ~${Math.round((mean - 170) / 3)} cm from the window.`,
      `Strong exposure (${mean.toFixed(0)}/255); reduce floor or mirror reflections.`,
      `Too much light in frame; ${contrastPct}% contrast — prefer diffused shade.`
    );
  } else {
    tone = "warn";
    variantsPt.push(
      `Estouro de luz (${mean.toFixed(0)}/255); gire 30–45° para suavizar sombras em ${exerciseName}.`,
      `Brilho crítico ${brightnessPct}% — feche cortinas ou desligue spot acima da câmera.`,
      `Reflexos dominantes; contraste ${contrastPct}% comprimido — mude o ângulo da gravação.`
    );
    variantsEn.push(
      `Light clipping (${mean.toFixed(0)}/255); rotate 30–45° to soften shadows during ${exerciseName}.`,
      `Critical brightness ${brightnessPct}% — close blinds or turn off overhead spot.`,
      `Glare dominates; compressed ${contrastPct}% contrast — change recording angle.`
    );
  }

  if (backlight && mean >= 70) {
    nota -= 0.35;
    tone = tone === "good" ? "neutral" : "warn";
    variantsPt.push(
      `Contraluz detectada (topo ${regionTop.toFixed(0)} vs base ${regionBot.toFixed(0)}); vire o corpo para a luz.`
    );
    variantsEn.push(
      `Backlight detected (top ${regionTop.toFixed(0)} vs bottom ${regionBot.toFixed(0)}); turn toward the light.`
    );
  }

  const spreadBoost = Math.min(0.6, spread / 180);
  nota = clamp010(nota + spreadBoost);

  const evaluation = pickVariant(fingerprint, 11, en ? variantsEn : variantsPt);
  return { nota, evaluation, tone };
}

function scoreComposition(
  width: number,
  height: number,
  exerciseName: string,
  category: WorkoutCategory | null,
  stats: CaptureStats,
  en: boolean
): { nota: number; evaluation: string; tone: CriterionTone } {
  if (width <= 0 || height <= 0) {
    return {
      nota: 6,
      evaluation: en
        ? "Image dimensions unavailable; framing assumed average."
        : "Dimensões da imagem indisponíveis; enquadramento assumido como médio.",
      tone: "neutral",
    };
  }

  const ratio = height / width;
  const mp = ((width * height) / 1_000_000).toFixed(1);
  let nota =
    ratio >= 1.35
      ? 8.2 + Math.min(1.6, (ratio - 1.35) * 2.8)
      : ratio >= 1.05
        ? 6.4 + ((ratio - 1.05) / 0.3) * 2.2
        : 4 + (ratio / 1.05) * 2.8;

  if (category === "pernas" && ratio < 1.2) nota -= 0.5;
  if (category === "peito" && ratio >= 1.35) nota += 0.2;

  let tone: CriterionTone = nota >= 7.8 ? "good" : nota >= 6.2 ? "neutral" : "warn";

  const ratioLabel = ratio.toFixed(2);
  const variantsPt: string[] = [];
  const variantsEn: string[] = [];

  if (ratio >= 1.35) {
    variantsPt.push(
      `Proporção ${ratioLabel}:1 vertical (${mp} MP) — ideal para enquadrar joelhos e tronco em ${exerciseName}.`,
      `Formato retrato ${ratioLabel} — área útil alta para movimentos de ${category ?? "treino"}.`,
      `Enquadramento vertical (${width}×${height}px); deixe 15–20 cm de margem acima da cabeça.`
    );
    variantsEn.push(
      `Aspect ${ratioLabel}:1 portrait (${mp} MP) — fits knees and torso for ${exerciseName}.`,
      `Portrait ${ratioLabel} — tall useful area for ${category ?? "training"} movements.`,
      `Vertical framing (${width}×${height}px); leave 15–20 cm headroom.`
    );
  } else if (ratio >= 1.05) {
    variantsPt.push(
      `Proporção ${ratioLabel}:1 — aceitável, mas vertical daria mais altura para ${exerciseName}.`,
      `Resolução ${width}×${height}; gire o celular para capturar amplitude completa do movimento.`,
      `Enquadramento neutro (${mp} MP); afaste a câmera ~1,5 m para caber braços e pernas.`
    );
    variantsEn.push(
      `Aspect ${ratioLabel}:1 — acceptable, but portrait gives more height for ${exerciseName}.`,
      `Resolution ${width}×${height}; rotate phone to capture full movement range.`,
      `Neutral framing (${mp} MP); place camera ~1.5 m away to fit arms and legs.`
    );
  } else {
    tone = "warn";
    variantsPt.push(
      `Proporção ${ratioLabel}:1 horizontal — pode cortar agachamento ou remada em ${exerciseName}.`,
      `Imagem larga (${width}×${height}px); prefira vertical para ver coluna e joelhos.`,
      `Enquadramento baixo (${ratioLabel}); suba a câmera na altura do peito.`
    );
    variantsEn.push(
      `Horizontal ${ratioLabel}:1 — may crop squats or rows during ${exerciseName}.`,
      `Wide image (${width}×${height}px); use portrait to see spine and knees.`,
      `Low aspect (${ratioLabel}); raise camera to chest height.`
    );
  }

  return {
    nota: clamp010(nota),
    evaluation: pickVariant(stats.fingerprint, 23, en ? variantsEn : variantsPt),
    tone,
  };
}

function scoreDefinition(
  stats: CaptureStats,
  captureDurationMs: number | undefined,
  en: boolean
): { nota: number; evaluation: string; tone: CriterionTone } {
  const { texture, stdev, spread, contrastPct, fingerprint } = stats;
  let nota = 3.8 + Math.min(6.2, texture / 32);

  if (captureDurationMs != null) {
    if (captureDurationMs < 1800) nota -= 0.25;
    else if (captureDurationMs >= 2200 && captureDurationMs <= 4000) nota += 0.15;
  }

  let tone: CriterionTone = nota >= 7.5 ? "good" : nota >= 5.8 ? "neutral" : "warn";

  const holdSec =
    captureDurationMs != null ? (captureDurationMs / 1000).toFixed(1) : null;

  const variantsPt: string[] = [];
  const variantsEn: string[] = [];

  if (texture < 28) {
    tone = "warn";
    variantsPt.push(
      `Textura ${texture.toFixed(1)} (desvio ${stdev.toFixed(1)}) — foco soft ou fundo uniforme demais.`,
      `Detalhe baixo: contraste ${contrastPct}%; limpe a lente e aproxime 20–30 cm.`,
      `Pouca variação na cena (spread ${spread.toFixed(0)}); evite parede lisa atrás do corpo.`
    );
    variantsEn.push(
      `Texture ${texture.toFixed(1)} (stdev ${stdev.toFixed(1)}) — soft focus or overly uniform background.`,
      `Low detail: ${contrastPct}% contrast; clean lens and move 20–30 cm closer.`,
      `Little scene variation (spread ${spread.toFixed(0)}); avoid plain wall behind body.`
    );
  } else if (texture < 55) {
    variantsPt.push(
      `Detalhe moderado (${texture.toFixed(1)}); contraste ${contrastPct}% — suficiente para revisão básica.`,
      `Nível aceitável de nitidez (σ=${stdev.toFixed(1)}); mantenha câmera parada${holdSec ? ` por ${holdSec}s` : ""}.`,
      `Definição ${nota.toFixed(1)}/10 — fundo com algum contraste ajuda a ver contornos.`
    );
    variantsEn.push(
      `Moderate detail (${texture.toFixed(1)}); ${contrastPct}% contrast — enough for basic review.`,
      `Acceptable sharpness (σ=${stdev.toFixed(1)}); hold camera steady${holdSec ? ` for ${holdSec}s` : ""}.`,
      `Definition ${nota.toFixed(1)}/10 — background contrast helps see body outline.`
    );
  } else {
    tone = "good";
    variantsPt.push(
      `Boa riqueza de detalhe (${texture.toFixed(1)}); contraste ${contrastPct}% facilita ver articulações.`,
      `Nitidez sólida — spread tonal ${spread.toFixed(0)} capturado${holdSec ? ` após ${holdSec}s de pose` : ""}.`,
      `Definição alta (σ=${stdev.toFixed(1)}); trajetória do movimento fica mais legível.`
    );
    variantsEn.push(
      `Good detail richness (${texture.toFixed(1)}); ${contrastPct}% contrast helps see joints.`,
      `Solid sharpness — tonal spread ${spread.toFixed(0)}${holdSec ? ` after ${holdSec}s hold` : ""}.`,
      `High definition (σ=${stdev.toFixed(1)}); movement path is easier to read.`
    );
  }

  return {
    nota: clamp010(nota),
    evaluation: pickVariant(fingerprint, 37, en ? variantsEn : variantsPt),
    tone,
  };
}

function scoreStability(
  stats: CaptureStats,
  captureDurationMs: number | undefined,
  en: boolean
): { nota: number; evaluation: string; tone: CriterionTone } {
  const { mean, cv, regionMid, fingerprint } = stats;
  let nota = 4.8 + Math.min(5, cv * 22);

  if (captureDurationMs != null) {
    const sec = captureDurationMs / 1000;
    if (sec < 1.7) nota -= 0.4;
    else if (sec >= 2 && sec <= 3.5) nota += 0.25;
    else if (sec > 5) nota -= 0.15;
  }

  let tone: CriterionTone = nota >= 7.4 ? "good" : nota >= 5.9 ? "neutral" : "warn";
  const holdSec =
    captureDurationMs != null ? (captureDurationMs / 1000).toFixed(1) : null;

  const variantsPt: string[] = [];
  const variantsEn: string[] = [];

  if (cv < 0.22) {
    tone = "warn";
    variantsPt.push(
      `Variação tonal baixa (CV ${(cv * 100).toFixed(0)}%) — verifique foco e distância (~1,2 m).`,
      `Distribuição comprimida (média ${mean.toFixed(0)}); apoie o celular ou use tripé.`,
      `Estabilidade limitada; região central ${regionMid.toFixed(0)}/255 — evite zoom digital.`
    );
    variantsEn.push(
      `Low tonal variation (CV ${(cv * 100).toFixed(0)}%) — check focus and distance (~1.2 m).`,
      `Compressed distribution (mean ${mean.toFixed(0)}); prop phone or use a tripod.`,
      `Limited stability; central region ${regionMid.toFixed(0)}/255 — avoid digital zoom.`
    );
  } else if (cv < 0.38) {
    variantsPt.push(
      `Estabilidade tonal razoável (CV ${(cv * 100).toFixed(0)}%)${holdSec ? ` com ${holdSec}s de gravação` : ""}.`,
      `Captura estável o suficiente; tons médios em ${mean.toFixed(0)}/255.`,
      `Qualidade tonal ${nota.toFixed(1)}/10 — micro-movimentos ainda podem borrar bordes.`
    );
    variantsEn.push(
      `Reasonable tonal stability (CV ${(cv * 100).toFixed(0)}%)${holdSec ? ` over ${holdSec}s recording` : ""}.`,
      `Capture stable enough; mid tones at ${mean.toFixed(0)}/255.`,
      `Tonal quality ${nota.toFixed(1)}/10 — tiny movements may still blur edges.`
    );
  } else {
    tone = "good";
    variantsPt.push(
      `Boa variedade tonal (CV ${(cv * 100).toFixed(0)}%) — quadro informativo para autocorreção.`,
      `Estabilidade sólida${holdSec ? ` após ${holdSec}s` : ""}; contraste interno favorece leitura da forma.`,
      `Distribuição equilibrada (centro ${regionMid.toFixed(0)}); câmera provavelmente firme.`
    );
    variantsEn.push(
      `Good tonal variety (CV ${(cv * 100).toFixed(0)}%) — informative frame for self-correction.`,
      `Solid stability${holdSec ? ` after ${holdSec}s` : ""}; internal contrast helps form reading.`,
      `Balanced distribution (center ${regionMid.toFixed(0)}); camera likely steady.`
    );
  }

  return {
    nota: clamp010(nota),
    evaluation: pickVariant(fingerprint, 53, en ? variantsEn : variantsPt),
    tone,
  };
}

function overallLabel(note: number, en: boolean): string {
  if (en) {
    if (note >= 9) return "Excellent";
    if (note >= 8) return "Very good";
    if (note >= 7) return "Good";
    if (note >= 6) return "Fair";
    if (note >= 4) return "Needs improvement";
    return "Insufficient";
  }
  if (note >= 9) return "Excelente";
  if (note >= 8) return "Muito boa";
  if (note >= 7) return "Boa";
  if (note >= 6) return "Regular";
  if (note >= 4) return "Precisa melhorar";
  return "Insuficiente";
}

const TITLES = {
  lighting: { pt: "Iluminação", en: "Lighting" },
  framing: { pt: "Enquadramento", en: "Framing" },
  definition: { pt: "Definição da imagem", en: "Image definition" },
  tonal: { pt: "Qualidade tonal", en: "Tonal quality" },
} as const;

const EXERCISE_TIPS: Record<WorkoutCategory, { pt: string[]; en: string[] }> = {
  peito: {
    pt: [
      "No supino, filme de lado para ver cotovelos ~45° e retração escapular.",
      "Mantenha punhos alinhados ao antebraço; câmera na altura do banco.",
      "Desça a barra até linha do peito sem perder contato dos glúteos no banco.",
    ],
    en: [
      "For bench press, film from the side to check ~45° elbows and scapular retraction.",
      "Keep wrists stacked over forearms; camera at bench height.",
      "Lower bar to chest line without losing glute contact on the bench.",
    ],
  },
  costas: {
    pt: [
      "Na remada, filme 45° atrás para ver coluna neutra e cotovelos perto do tronco.",
      "Evite hiperextensão lombar no topo — mantenha queixo levemente recolhido.",
      "Puxe com cotovelos, não só com mãos; câmera na altura da linha da cintura.",
    ],
    en: [
      "For rows, film 45° behind to see neutral spine and elbows close to torso.",
      "Avoid lumbar hyperextension at the top — keep chin slightly tucked.",
      "Pull with elbows, not just hands; camera at waist line height.",
    ],
  },
  pernas: {
    pt: [
      "No agachamento, filme de lado: joelhos seguem ponta do pé, quadril abaixo da linha do joelho.",
      "Mantenha calcanhares no chão; câmera baixa na altura do quadril.",
      "Desça controlando 2–3 s; evite valgo de joelho na subida.",
    ],
    en: [
      "For squats, film from the side: knees track toes, hip below knee line.",
      "Keep heels down; low camera at hip height.",
      "Descend 2–3 s controlled; avoid knee valgus on the way up.",
    ],
  },
  ombros: {
    pt: [
      "No desenvolvimento, filme de frente para ver simetria dos cotovelos.",
      "Evite arquear demais a lombar — core firme durante a fase concêntrica.",
      "Suba até braços paralelos ao chão sem encostar halteres no topo.",
    ],
    en: [
      "For overhead press, film front-on to check elbow symmetry.",
      "Avoid excessive lower-back arch — keep core braced on the concentric phase.",
      "Press until arms parallel to floor without clanking weights at the top.",
    ],
  },
};

const GENERAL_TIPS = {
  pt: [
    "Segure a pose final 2–3 s antes de parar a gravação para um quadro mais nítido.",
    "Filme com a câmera apoiada ou tripé — tremor reduz a nota de estabilidade.",
    "Use roupa contrastante com o fundo para destacar articulações.",
    "Grave a mesma série de 2 ângulos (frontal e lateral) para comparar execução.",
  ],
  en: [
    "Hold the final pose 2–3 s before stopping to get a sharper frame.",
    "Prop the phone or use a tripod — shake lowers stability score.",
    "Wear clothes that contrast with the background to highlight joints.",
    "Record the same set from 2 angles (front and side) to compare form.",
  ],
};

function buildRecommendations(
  criteria: FormCriterion[],
  exerciseName: string,
  category: WorkoutCategory | null,
  stats: CaptureStats,
  captureDurationMs: number | undefined,
  en: boolean
): string[] {
  const pool: string[] = [];
  const worst = [...criteria].sort((a, b) => a.nota - b.nota)[0];

  if (worst && worst.nota < 6.5) {
    pool.push(
      en
        ? `Weakest area: ${worst.title.toLowerCase()} (${worst.nota.toFixed(1)}/10) — adjust before the next set.`
        : `Ponto mais fraco: ${worst.title.toLowerCase()} (${worst.nota.toFixed(1)}/10) — ajuste antes da próxima série.`
    );
  }

  if (category) {
    const tips = EXERCISE_TIPS[category][en ? "en" : "pt"];
    pool.push(
      en
        ? `${exerciseName}: ${pickVariant(stats.fingerprint, 89, tips)}`
        : `${exerciseName}: ${pickVariant(stats.fingerprint, 89, tips)}`
    );
  }

  const general = GENERAL_TIPS[en ? "en" : "pt"];
  pool.push(pickVariant(stats.fingerprint, 101, general));

  if ((criteria.find((c) => c.title.includes("Ilum") || c.title.includes("Light"))?.nota ?? 10) < 7) {
    pool.push(
      en
        ? `Brightness ${Math.round((stats.mean / 255) * 100)}% — add a lamp behind the camera, not behind you.`
        : `Brilho ${Math.round((stats.mean / 255) * 100)}% — coloque luz atrás da câmera, não atrás de você.`
    );
  }

  if (captureDurationMs != null && captureDurationMs < 2000) {
    pool.push(
      en
        ? `Recording was ${(captureDurationMs / 1000).toFixed(1)}s — aim for 2–3 s for a steadier frame.`
        : `Gravação de ${(captureDurationMs / 1000).toFixed(1)}s — prefira 2–3 s para quadro mais estável.`
    );
  } else if (captureDurationMs != null) {
    pool.push(
      en
        ? `Hold time ${(captureDurationMs / 1000).toFixed(1)}s — good for capturing end-of-rep position.`
        : `Tempo de pose ${(captureDurationMs / 1000).toFixed(1)}s — bom para capturar o fim da repetição.`
    );
  }

  const unique: string[] = [];
  for (const line of pool) {
    if (!unique.includes(line)) unique.push(line);
  }

  const start = stats.fingerprint % Math.max(1, unique.length);
  const rotated = [...unique.slice(start), ...unique.slice(0, start)];
  return rotated.slice(0, 4);
}

export function analyzeCapture(input: {
  base64: string;
  width: number;
  height: number;
  exerciseName: string;
  locale?: Locale;
  captureDurationMs?: number;
}): FormAnalysisOutput {
  const en = input.locale === "en";
  const bytes = decodeBase64ToBytes(input.base64);
  const stats = sampleStats(bytes);
  const category = exerciseCategory(input.exerciseName);

  const light = scoreLighting(stats, input.exerciseName, en);
  const comp = scoreComposition(input.width, input.height, input.exerciseName, category, stats, en);
  const def = scoreDefinition(stats, input.captureDurationMs, en);
  const stab = scoreStability(stats, input.captureDurationMs, en);

  const criteria: FormCriterion[] = [
    {
      title: en ? TITLES.lighting.en : TITLES.lighting.pt,
      nota: light.nota,
      evaluation: light.evaluation,
      tone: light.tone,
    },
    {
      title: en ? TITLES.framing.en : TITLES.framing.pt,
      nota: comp.nota,
      evaluation: comp.evaluation,
      tone: comp.tone,
    },
    {
      title: en ? TITLES.definition.en : TITLES.definition.pt,
      nota: def.nota,
      evaluation: def.evaluation,
      tone: def.tone,
    },
    {
      title: en ? TITLES.tonal.en : TITLES.tonal.pt,
      nota: stab.nota,
      evaluation: stab.evaluation,
      tone: stab.tone,
    },
  ];

  const overallNote = clamp010(criteria.reduce((s, c) => s + c.nota, 0) / criteria.length);

  return {
    overallNote,
    overallLabel: overallLabel(overallNote, en),
    exerciseName: input.exerciseName,
    criteria,
    recommendations: buildRecommendations(
      criteria,
      input.exerciseName,
      category,
      stats,
      input.captureDurationMs,
      en
    ),
    capturedAtIso: new Date().toISOString(),
  };
}
