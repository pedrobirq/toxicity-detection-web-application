export type ToxicityCategory =
  | "profanity"
  | "insult"
  | "derogation_mockery"
  | "threat_violence"
  | "hate_speech";

export interface ToxicEntity {
  span: string;
  start: number;
  end: number;
  category: ToxicityCategory;
  confidence?: number;
}

export type InferenceEngine = "fastapi";
export type FeedbackStatus = "pending" | "confirmed" | "rejected";

export interface AnalysisResult {
  id: number;
  text: string;
  entities: ToxicEntity[];
  engine: InferenceEngine;
  modelVersion: string;
  latencyMs: number;
}

export interface RequestLogRecord {
  id: string;
  text: string;
  entities: ToxicEntity[];
  engine: string;
  modelVersion: string;
  latencyMs: number;
  feedbackStatus: FeedbackStatus;
  createdAtMs: number;
}

export interface LabeledSampleRecord {
  id: string;
  text: string;
  entities: ToxicEntity[];
  verdict: "confirmed" | "rejected";
  sourceLogId: string;
  modelVersion: string;
  createdAtMs: number;
}

export interface CategoryMeta {
  key: ToxicityCategory;
  labelRu: string;
  shortTagRu: string;
  description: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  swatchHex: string;
}

export const CATEGORY_ORDER: ToxicityCategory[] = [
  "profanity",
  "insult",
  "derogation_mockery",
  "threat_violence",
  "hate_speech",
];

export const CATEGORY_META: Record<ToxicityCategory, CategoryMeta> = {
  profanity: {
    key: "profanity",
    labelRu: "Ненормативная лексика",
    shortTagRu: "мат",
    description:
      "Обсценная лексика, бранные слова и ругательства общего характера без прямой адресации личности.",
    bgClass: "bg-amber-200/90",
    borderClass: "border-amber-600",
    textClass: "text-amber-950",
    swatchHex: "#D97706",
  },
  insult: {
    key: "insult",
    labelRu: "Прямое оскорбление",
    shortTagRu: "оскорбление",
    description:
      "Прямые оскорбления личности, унижение характера, внешности или интеллекта.",
    bgClass: "bg-pink-200/95",
    borderClass: "border-pink-600",
    textClass: "text-pink-950",
    swatchHex: "#DB2777",
  },
  derogation_mockery: {
    key: "derogation_mockery",
    labelRu: "Насмешка и ярлык",
    shortTagRu: "насмешка",
    description:
      "Уничижительные ярлыки, саркастические выражения, язвительное коверкание слов.",
    bgClass: "bg-purple-200/95",
    borderClass: "border-purple-600",
    textClass: "text-purple-950",
    swatchHex: "#9333EA",
  },
  threat_violence: {
    key: "threat_violence",
    labelRu: "Угроза насилия",
    shortTagRu: "угроза",
    description:
      "Угрозы физической расправой, причинением вреда или пожелания смерти.",
    bgClass: "bg-rose-200/95",
    borderClass: "border-red-600",
    textClass: "text-red-950",
    swatchHex: "#DC2626",
  },
  hate_speech: {
    key: "hate_speech",
    labelRu: "Язык вражды",
    shortTagRu: "вражда",
    description:
      "Дискриминационные высказывания и ксенофобия по расовому, национальному или гендерному признаку.",
    bgClass: "bg-orange-200/95",
    borderClass: "border-orange-600",
    textClass: "text-orange-950",
    swatchHex: "#EA580C",
  },
};

export const DEMO_PRESETS: Array<{ title: string; text: string }> = [
  {
    title: "Мат + оскорбление (Глэм)",
    text: "Ой блядь, девочки, это полный пиздец — этот уродливый клоун и говно ебаное чуть не сломал мои розовые ноготочки со стразами!",
  },
  {
    title: "Угроза насилия (Барби-ярость)",
    text: "Слышь, куколка, ещё раз тронешь мой розовый блеск — я убью тебя и башку тебе разобью нахрен, поняла?!",
  },
  {
    title: "Язык вражды (VIP-драма)",
    text: "Фу, бейби, в наш гламурный розовый клуб этих чурок и негров вообще пускать нельзя, гнать их отсюда надо!",
  },
  {
    title: "Насмешка и ярлыки (Кринж-обзор)",
    text: "Хи-хи, посмотрите на эту колхозную нищебродку-позорище, нацепила палёные стразы и строит из себя принцессу, тупая овца!",
  },
  {
    title: "Оскорбление личности (Бьюти-скандал)",
    text: "Боже, зайка, ты такой конченый дебил и тупорылый имбецил, даже в розовый солярий нормально записаться не смог!",
  },
  {
    title: "Чистый гламур (Нейтральный)",
    text: "Девочки, этот розовый блеск для губ с шиммером просто вау, спасибо за супер-милый и полезный обзор!",
  },
];
