export type WorkoutCategory = "peito" | "costas" | "pernas" | "ombros";
export type WorkoutDifficulty = "Iniciante" | "Intermediário" | "Avançado";

export type WorkoutItem = {
  name: string;
  category: WorkoutCategory;
  sets: string;
  difficulty: WorkoutDifficulty;
  calories: number;
  icon: "barbell" | "fitness" | "body" | "walk";
};

/** Lista expandida por grupo muscular (treinos de academia). */
export const WORKOUTS_CATALOG: WorkoutItem[] = [
  // Peito
  { name: "Supino reto", category: "peito", sets: "4x10", difficulty: "Intermediário", calories: 88, icon: "barbell" },
  { name: "Supino inclinado com halteres", category: "peito", sets: "4x12", difficulty: "Intermediário", calories: 82, icon: "barbell" },
  { name: "Supino declinado", category: "peito", sets: "3x12", difficulty: "Intermediário", calories: 78, icon: "barbell" },
  { name: "Crucifixo reto com halteres", category: "peito", sets: "3x15", difficulty: "Iniciante", calories: 55, icon: "barbell" },
  { name: "Crossover na polia alta", category: "peito", sets: "3x15", difficulty: "Iniciante", calories: 50, icon: "fitness" },
  { name: "Flexão de braços", category: "peito", sets: "4x máx", difficulty: "Iniciante", calories: 45, icon: "body" },
  { name: "Peck deck (voador)", category: "peito", sets: "3x15", difficulty: "Iniciante", calories: 48, icon: "fitness" },
  { name: "Pullover com halter", category: "peito", sets: "3x12", difficulty: "Intermediário", calories: 52, icon: "barbell" },
  { name: "Supino na máquina", category: "peito", sets: "4x12", difficulty: "Iniciante", calories: 60, icon: "fitness" },

  // Costas
  { name: "Remada curvada com barra", category: "costas", sets: "4x10", difficulty: "Avançado", calories: 98, icon: "barbell" },
  { name: "Remada unilateral com halter", category: "costas", sets: "4x12", difficulty: "Intermediário", calories: 72, icon: "barbell" },
  { name: "Puxada frontal aberta", category: "costas", sets: "4x12", difficulty: "Iniciante", calories: 65, icon: "fitness" },
  { name: "Pulldown pegada fechada", category: "costas", sets: "4x12", difficulty: "Iniciante", calories: 62, icon: "fitness" },
  { name: "Serrote com halter", category: "costas", sets: "4x12", difficulty: "Intermediário", calories: 70, icon: "barbell" },
  { name: "Remada baixa triângulo", category: "costas", sets: "4x12", difficulty: "Intermediário", calories: 68, icon: "fitness" },
  { name: "Hiperextensão lombar", category: "costas", sets: "3x15", difficulty: "Iniciante", calories: 40, icon: "body" },
  { name: "Barra fixa (pull-up)", category: "costas", sets: "4x máx", difficulty: "Avançado", calories: 95, icon: "body" },
  { name: "Remada cavalinho", category: "costas", sets: "4x10", difficulty: "Intermediário", calories: 85, icon: "barbell" },
  { name: "Levantamento terra romeno", category: "costas", sets: "4x8", difficulty: "Avançado", calories: 110, icon: "barbell" },

  // Pernas
  { name: "Agachamento livre", category: "pernas", sets: "4x10", difficulty: "Avançado", calories: 125, icon: "fitness" },
  { name: "Agachamento frontal", category: "pernas", sets: "4x10", difficulty: "Avançado", calories: 118, icon: "barbell" },
  { name: "Leg press 45°", category: "pernas", sets: "4x15", difficulty: "Iniciante", calories: 105, icon: "fitness" },
  { name: "Hack squat", category: "pernas", sets: "4x12", difficulty: "Intermediário", calories: 115, icon: "fitness" },
  { name: "Extensora de joelhos", category: "pernas", sets: "4x15", difficulty: "Iniciante", calories: 55, icon: "fitness" },
  { name: "Flexora deitada", category: "pernas", sets: "4x12", difficulty: "Iniciante", calories: 52, icon: "fitness" },
  { name: "Stiff com halteres", category: "pernas", sets: "4x10", difficulty: "Intermediário", calories: 95, icon: "barbell" },
  { name: "Panturrilha em pé", category: "pernas", sets: "4x20", difficulty: "Iniciante", calories: 42, icon: "walk" },
  { name: "Panturrilha no leg press", category: "pernas", sets: "4x15", difficulty: "Iniciante", calories: 40, icon: "fitness" },
  { name: "Afundo (avanço)", category: "pernas", sets: "3x12", difficulty: "Intermediário", calories: 88, icon: "walk" },
  { name: "Cadeira abdutora", category: "pernas", sets: "3x20", difficulty: "Iniciante", calories: 35, icon: "fitness" },
  { name: "Cadeira adutora", category: "pernas", sets: "3x20", difficulty: "Iniciante", calories: 35, icon: "fitness" },
  { name: "Elevação pélvica (hip thrust)", category: "pernas", sets: "4x12", difficulty: "Intermediário", calories: 92, icon: "barbell" },

  // Ombros
  { name: "Desenvolvimento com barra", category: "ombros", sets: "4x8", difficulty: "Intermediário", calories: 78, icon: "barbell" },
  { name: "Desenvolvimento Arnold", category: "ombros", sets: "3x12", difficulty: "Intermediário", calories: 72, icon: "barbell" },
  { name: "Elevação lateral com halteres", category: "ombros", sets: "4x15", difficulty: "Iniciante", calories: 48, icon: "barbell" },
  { name: "Elevação frontal alternada", category: "ombros", sets: "3x12", difficulty: "Iniciante", calories: 45, icon: "barbell" },
  { name: "Encolhimento com barra", category: "ombros", sets: "4x12", difficulty: "Iniciante", calories: 42, icon: "barbell" },
  { name: "Face pull na polia", category: "ombros", sets: "3x15", difficulty: "Iniciante", calories: 38, icon: "fitness" },
  { name: "Crucifixo inverso máquina", category: "ombros", sets: "3x15", difficulty: "Iniciante", calories: 44, icon: "fitness" },
  { name: "Elevação lateral na polia", category: "ombros", sets: "3x15", difficulty: "Iniciante", calories: 40, icon: "fitness" },
];

/** Nomes únicos na ordem do catálogo (para tela de correção de forma). */
export const FORM_CHECK_EXERCISES: string[] = (() => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of WORKOUTS_CATALOG) {
    if (!seen.has(w.name)) {
      seen.add(w.name);
      out.push(w.name);
    }
  }
  return out;
})();
