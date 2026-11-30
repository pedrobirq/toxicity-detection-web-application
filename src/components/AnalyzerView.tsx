import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Code2,
  FileUp,
  Heart,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import {
  AnalysisResult,
  CATEGORY_META,
  CATEGORY_ORDER,
  DEMO_PRESETS,
  RequestLogRecord,
  ToxicityCategory,
} from "../types/toxicity";
import { createRequestLog, submitLogVerdict } from "../lib/firestoreRepo";
import { NerVisualizer } from "./NerVisualizer";
import { SparkleBurst } from "./BarbieSparkles";

interface AnalyzerViewProps {
  onErrorNotice: (msg: string) => void;
}

export const AnalyzerView: React.FC<AnalyzerViewProps> = ({ onErrorNotice }) => {
  const [inputText, setInputText] = useState<string>(DEMO_PRESETS[0].text);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<AnalysisResult | null>(null);
  const [currentLog, setCurrentLog] = useState<RequestLogRecord | null>(null);
  const [isSavingVerdict, setIsSavingVerdict] = useState(false);
  const [selectedSpanIdx, setSelectedSpanIdx] = useState<number | null>(null);
  const [activeCategories, setActiveCategories] = useState<Set<ToxicityCategory>>(
    () => new Set(CATEGORY_ORDER)
  );
  const [showJson, setShowJson] = useState(false);
  const [jsonlQueue, setJsonlQueue] = useState<Array<{ id: number; text: string }>>([]);
  const [burstKey, setBurstKey] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<ToxicityCategory, number> = {
      profanity: 0,
      insult: 0,
      derogation_mockery: 0,
      threat_violence: 0,
      hate_speech: 0,
    };
    if (!currentResult) return counts;
    for (const ent of currentResult.entities) {
      if (ent.category in counts) {
        counts[ent.category] += 1;
      }
    }
    return counts;
  }, [currentResult]);

  const toggleCategory = (cat: ToxicityCategory) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  };

  const runAnalysis = async (textOverride?: string) => {
    const text = (textOverride ?? inputText).trim();
    if (!text) {
      setErrorMessage("Введите или загрузите текст комментария для анализа.");
      return;
    }

    setErrorMessage(null);
    setIsAnalyzing(true);
    setSelectedSpanIdx(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, includeConfidence: true }),
      });

      const payload = (await response.json()) as AnalysisResult & { error?: string };
      if (!response.ok) {
        throw new Error(
          payload.error || "Ошибка FastAPI-сервера модели при анализе текста."
        );
      }

      setCurrentResult(payload);
      setActiveCategories(new Set(CATEGORY_ORDER));
      setBurstKey((k) => k + 1);

      try {
        const logId = await createRequestLog(payload);
        setCurrentLog({
          id: logId,
          text: payload.text,
          entities: payload.entities,
          engine: payload.engine,
          modelVersion: payload.modelVersion,
          latencyMs: payload.latencyMs,
          feedbackStatus: "pending",
          createdAtMs: Date.now(),
        });
      } catch (dbErr) {
        const msg =
          dbErr instanceof Error ? dbErr.message : "Ошибка записи лога в Firestore.";
        onErrorNotice(msg);
        setCurrentLog(null);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Не удалось выполнить запрос к модели."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleVerdict = async (verdict: "confirmed" | "rejected") => {
    if (!currentLog || currentLog.feedbackStatus !== "pending" || isSavingVerdict) {
      return;
    }
    setIsSavingVerdict(true);
    try {
      await submitLogVerdict(currentLog, verdict);
      setCurrentLog({ ...currentLog, feedbackStatus: verdict });
      setBurstKey((k) => k + 1);
    } catch (err) {
      onErrorNotice(
        err instanceof Error ? err.message : "Не удалось сохранить оценку в базу."
      );
    } finally {
      setIsSavingVerdict(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const raw = await file.text();
      const trimmed = raw.trim();
      if (!trimmed) {
        setErrorMessage("Загруженный файл пуст.");
        return;
      }

      if (file.name.toLowerCase().endsWith(".jsonl")) {
        const parsedSamples: Array<{ id: number; text: string }> = [];
        const lines = trimmed.split(/\r?\n/);
        for (let i = 0; i < lines.length && parsedSamples.length < 25; i++) {
          const line = lines[i].trim();
          if (!line) continue;
          try {
            const obj = JSON.parse(line) as { id?: number; text?: string };
            if (typeof obj.text === "string" && obj.text.trim()) {
              parsedSamples.push({
                id: typeof obj.id === "number" ? obj.id : i,
                text: obj.text.trim(),
              });
            }
          } catch {
            // Skip malformed JSONL line
          }
        }
        if (parsedSamples.length === 0) {
          setErrorMessage("В JSONL-файле не найдено строк с полем text.");
          return;
        }
        setJsonlQueue(parsedSamples);
        setInputText(parsedSamples[0].text.slice(0, 4000));
        setErrorMessage(null);
        return;
      }

      setJsonlQueue([]);
      setInputText(trimmed.slice(0, 4000));
      setErrorMessage(null);
    } catch {
      setErrorMessage("Не удалось прочитать выбранный файл.");
    }
  };

  const selectedEntity =
    currentResult &&
    selectedSpanIdx !== null &&
    currentResult.entities[selectedSpanIdx]
      ? currentResult.entities[selectedSpanIdx]
      : null;

  return (
    <div className="space-y-8">
      {/* Input Workbench */}
      <motion.section
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 280, damping: 22 }}
        className="barbie-card rounded-3xl p-6 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight barbie-gradient-text">
              Гламурный анализатор токсичности
            </h1>
            <p className="text-sm text-fuchsia-900/80 mt-1.5 font-medium">
              Вставьте комментарий или загрузите `.txt` / `.jsonl` — обученная RuBERT-модель подсветит токсичные спаны по 5 категориям.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.jsonl,text/plain,application/json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <motion.button
              whileHover={{ scale: 1.06, rotate: -2 }}
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-pink-900 bg-pink-100 hover:bg-pink-200 border border-pink-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileUp className="w-3.5 h-3.5 text-pink-600" />
              Загрузить файл
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.06, rotate: 2 }}
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={() => {
                setInputText("");
                setCurrentResult(null);
                setCurrentLog(null);
                setErrorMessage(null);
                setJsonlQueue([]);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-fuchsia-800 hover:text-fuchsia-950 bg-white/80 hover:bg-pink-100 border border-pink-200 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-pink-500" />
              Очистить
            </motion.button>
          </div>
        </div>

        {/* Barbie-speak Preset Switcher */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-xs font-bold text-pink-700 mr-1">
            Барби-примеры:
          </span>
          {DEMO_PRESETS.map((preset) => {
            const isSelectedPreset = inputText === preset.text;
            return (
              <motion.button
                key={preset.title}
                type="button"
                whileHover={{ scale: 1.06, y: -2 }}
                whileTap={{ scale: 0.93 }}
                onClick={() => {
                  setInputText(preset.text);
                  setErrorMessage(null);
                }}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelectedPreset
                    ? "bg-pink-500 border-pink-600 text-white shadow-[0_6px_16px_rgba(236,72,153,0.4)]"
                    : "bg-pink-50/90 border-pink-200 text-fuchsia-900 hover:bg-pink-100 hover:border-pink-400"
                }`}
              >
                {preset.title}
              </motion.button>
            );
          })}
        </div>

        {jsonlQueue.length > 1 && (
          <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1">
            <span className="text-xs font-bold text-pink-700 whitespace-nowrap">
              Семплы из файла ({jsonlQueue.length}):
            </span>
            {jsonlQueue.map((item) => (
              <motion.button
                key={item.id}
                type="button"
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => setInputText(item.text.slice(0, 4000))}
                className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg border-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  inputText === item.text
                    ? "bg-fuchsia-700 text-white border-fuchsia-800"
                    : "bg-white text-fuchsia-900 border-pink-200 hover:bg-pink-50"
                }`}
              >
                #{item.id}
              </motion.button>
            ))}
          </div>
        )}

        <textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          rows={4}
          maxLength={4000}
          placeholder="Вставьте комментарий на русском языке для поиска токсичных фрагментов..."
          className="w-full rounded-2xl border-2 border-pink-300 bg-pink-50/55 px-4 py-3.5 text-[16px] font-medium text-fuchsia-950 placeholder:text-pink-400 focus:bg-white focus:border-pink-500 focus:outline-none focus:ring-4 focus:ring-pink-400/25 transition-all"
        />

        <div className="flex flex-wrap items-center justify-between gap-4 mt-4">
          <div className="text-xs font-bold text-pink-700 font-mono tabular-nums">
            {inputText.length} / 4000 символов
          </div>

          <motion.button
            type="button"
            disabled={isAnalyzing || !inputText.trim()}
            whileHover={{ scale: 1.05, rotate: -1 }}
            whileTap={{ scale: 0.94, rotate: 1 }}
            onClick={() => runAnalysis()}
            className="barbie-glitter-btn inline-flex items-center gap-2 px-6 py-3 text-sm font-extrabold text-white disabled:opacity-50 disabled:cursor-not-allowed rounded-2xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Сканируем блёстками...
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                Анализировать текст
              </>
            )}
          </motion.button>
        </div>

        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              className="mt-4 rounded-2xl border-2 border-rose-400 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900"
            >
              {errorMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* NER Visualization & Feedback Result */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.06 }}
        className="relative barbie-card rounded-3xl p-6 sm:p-7"
      >
        <SparkleBurst burstKey={burstKey} />

        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-pink-200/80">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold text-fuchsia-950 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-pink-500 animate-sparkle-twinkle" />
              Результат NER-разметки
            </h2>
            {currentResult && (
              <div className="flex items-center gap-2 text-xs font-semibold text-pink-800">
                <span aria-hidden="true">·</span>
                <span>
                  Модель:{" "}
                  <strong className="font-bold text-fuchsia-950">
                    FastAPI ({currentResult.modelVersion})
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {currentResult.latencyMs} мс
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  спанов: {currentResult.entities.length}
                </span>
              </div>
            )}
          </div>

          {currentResult && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => setShowJson((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-pink-900 bg-pink-100 hover:bg-pink-200 border border-pink-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-pink-600" />
              {showJson ? "Скрыть JSON" : "Показать JSON"}
            </motion.button>
          )}
        </div>

        {/* Category Filter Legend */}
        <div className="flex flex-wrap items-center gap-2.5 py-4 border-b border-pink-200/60">
          {CATEGORY_ORDER.map((cat) => {
            const meta = CATEGORY_META[cat];
            const isActive = activeCategories.has(cat);
            const count = categoryCounts[cat];

            return (
              <motion.button
                key={cat}
                type="button"
                whileHover={{ scale: 1.06, rotate: -1 }}
                whileTap={{ scale: 0.93 }}
                onClick={() => toggleCategory(cat)}
                title={meta.description}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? `${meta.bgClass} ${meta.borderClass} ${meta.textClass} shadow-xs`
                    : "bg-white/70 border-pink-200 text-pink-400 hover:text-pink-700"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: isActive ? meta.swatchHex : "#F9A8D4",
                  }}
                />
                <span>{meta.labelRu}</span>
                <span className="font-mono tabular-nums opacity-85">
                  {count}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Main Highlight Canvas */}
        <div className="py-6 min-h-[150px]">
          {isAnalyzing ? (
            <div className="space-y-3">
              <motion.div
                animate={{ opacity: [0.45, 1, 0.45], scaleX: [0.97, 1, 0.97] }}
                transition={{ duration: 0.9, repeat: Infinity }}
                className="h-6 bg-pink-200/80 rounded-xl w-3/4 origin-left"
              />
              <motion.div
                animate={{ opacity: [0.45, 1, 0.45], scaleX: [0.95, 1, 0.95] }}
                transition={{ duration: 0.9, delay: 0.15, repeat: Infinity }}
                className="h-6 bg-fuchsia-200/80 rounded-xl w-1/2 origin-left"
              />
            </div>
          ) : currentResult ? (
            <div className="space-y-5">
              <div className="rounded-2xl border-2 border-pink-200 bg-pink-50/70 p-5">
                <NerVisualizer
                  text={currentResult.text}
                  entities={currentResult.entities}
                  activeCategories={activeCategories}
                  selectedIndex={selectedSpanIdx}
                  onSelectEntity={setSelectedSpanIdx}
                />
              </div>

              {currentResult.entities.length === 0 ? (
                <p className="text-sm font-semibold text-fuchsia-900">
                  Токсичных языковых паттернов не обнаружено — чистый розовый гламур!
                </p>
              ) : (
                <div className="space-y-4">
                  <AnimatePresence>
                    {selectedEntity && (
                      <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        className="rounded-2xl border-2 border-pink-300 bg-pink-100/70 px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-extrabold text-fuchsia-950">
                            «{selectedEntity.span}»
                          </span>
                          <span className="text-pink-400" aria-hidden="true">
                            /
                          </span>
                          <span className="font-semibold text-fuchsia-900">
                            {CATEGORY_META[selectedEntity.category].labelRu} (
                            <code className="font-mono text-xs">
                              {selectedEntity.category}
                            </code>
                            )
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-mono font-bold tabular-nums text-pink-900">
                          <span>
                            смещение: [{selectedEntity.start}:{selectedEntity.end}]
                          </span>
                          {typeof selectedEntity.confidence === "number" && (
                            <span>
                              уверенность:{" "}
                              {(selectedEntity.confidence * 100).toFixed(1)}%
                            </span>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Compact spans summary list */}
                  <div className="overflow-x-auto rounded-2xl border border-pink-200 bg-white/75">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-pink-200 bg-pink-50/90 text-pink-800 font-bold">
                          <th className="py-2.5 px-4">Фрагмент (span)</th>
                          <th className="py-2.5 px-4">Категория</th>
                          <th className="py-2.5 px-4 text-right">Индексы</th>
                          <th className="py-2.5 px-4 text-right">Уверенность</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-pink-100">
                        {currentResult.entities.map((ent, idx) => {
                          const meta = CATEGORY_META[ent.category];
                          const isSelected = selectedSpanIdx === idx;
                          return (
                            <tr
                              key={`${ent.start}-${ent.end}-${idx}`}
                              onClick={() =>
                                setSelectedSpanIdx(isSelected ? null : idx)
                              }
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? "bg-pink-100/90"
                                  : "hover:bg-pink-50/70"
                              }`}
                            >
                              <td className="py-2.5 px-4 font-bold text-fuchsia-950">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-md border-b-2 ${meta.bgClass} ${meta.borderClass} ${meta.textClass}`}
                                >
                                  {ent.span}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 font-semibold text-fuchsia-900">
                                {meta.labelRu}{" "}
                                <span className="font-mono text-pink-500">
                                  ({ent.category})
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-fuchsia-800">
                                [{ent.start}:{ent.end}]
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-fuchsia-950">
                                {typeof ent.confidence === "number"
                                  ? `${(ent.confidence * 100).toFixed(1)}%`
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {showJson && (
                <div className="rounded-2xl border-2 border-pink-300 bg-fuchsia-950 text-pink-100 p-4 overflow-x-auto">
                  <pre className="text-xs font-mono leading-relaxed">
                    {JSON.stringify(
                      {
                        id: currentResult.id,
                        text: currentResult.text,
                        entities: currentResult.entities,
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 space-y-2">
              <motion.div
                animate={{ y: [0, -6, 0], rotate: [-5, 5, -5] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-pink-100 border-2 border-pink-300 text-pink-500"
              >
                <Heart className="w-6 h-6 fill-pink-400" />
              </motion.div>
              <p className="text-sm font-semibold text-fuchsia-900/80">
                Нажмите <strong className="text-pink-700">«Анализировать текст»</strong>, чтобы запустить дообученную FastAPI-модель и увидеть NER-подсветку.
              </p>
            </div>
          )}
        </div>

        {/* Feedback / Active Learning Footer */}
        {currentResult && (
          <div className="pt-4 border-t-2 border-pink-200/80 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm font-semibold text-fuchsia-900">
              {currentLog?.feedbackStatus === "confirmed" ? (
                <span className="font-bold text-emerald-700">
                  Разметка подтверждена и сохранена в датасет для дообучения!
                </span>
              ) : currentLog?.feedbackStatus === "rejected" ? (
                <span className="font-bold text-rose-700">
                  Разметка отмечена как ошибочная и зафиксирована в базе.
                </span>
              ) : (
                <span>
                  Оцените точность предсказания модели — запись попадёт в датасет для дообучения:
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <motion.button
                type="button"
                whileHover={{ scale: 1.06, rotate: -1 }}
                whileTap={{ scale: 0.93 }}
                disabled={
                  !currentLog ||
                  currentLog.feedbackStatus !== "pending" ||
                  isSavingVerdict
                }
                onClick={() => handleVerdict("confirmed")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentLog?.feedbackStatus === "confirmed"
                    ? "bg-emerald-600 text-white border-emerald-700"
                    : "bg-white text-emerald-800 border-emerald-400 hover:bg-emerald-50 disabled:opacity-50 disabled:cursor-not-allowed"
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                Подтвердить разметку
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.06, rotate: 1 }}
                whileTap={{ scale: 0.93 }}
                disabled={
                  !currentLog ||
                  currentLog.feedbackStatus !== "pending" ||
                  isSavingVerdict
                }
                onClick={() => handleVerdict("rejected")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentLog?.feedbackStatus === "rejected"
                    ? "bg-rose-600 text-white border-rose-700"
                    : "bg-white text-rose-800 border-rose-400 hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed"
                }`}
              >
                <X className="w-3.5 h-3.5" />
                Отклонить
              </motion.button>
            </div>
          </div>
        )}
      </motion.section>
    </div>
  );
};
