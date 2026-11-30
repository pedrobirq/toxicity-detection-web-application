import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Check, Download, Search, X } from "lucide-react";
import {
  CATEGORY_META,
  FeedbackStatus,
  LabeledSampleRecord,
  RequestLogRecord,
} from "../types/toxicity";
import { downloadJsonlFile, submitLogVerdict } from "../lib/firestoreRepo";
import { NerVisualizer } from "./NerVisualizer";

interface HistoryDatasetViewProps {
  logs: RequestLogRecord[];
  labeledSamples: LabeledSampleRecord[];
  loading: boolean;
  onErrorNotice: (msg: string) => void;
}

export const HistoryDatasetView: React.FC<HistoryDatasetViewProps> = ({
  logs,
  labeledSamples,
  loading,
  onErrorNotice,
}) => {
  const [statusFilter, setStatusFilter] = useState<"all" | FeedbackStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLog, setSelectedLog] = useState<RequestLogRecord | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const confirmedCount = useMemo(
    () => labeledSamples.filter((s) => s.verdict === "confirmed").length,
    [labeledSamples]
  );
  const rejectedCount = useMemo(
    () => labeledSamples.filter((s) => s.verdict === "rejected").length,
    [labeledSamples]
  );

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (statusFilter !== "all" && log.feedbackStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        log.text.toLowerCase().includes(q) ||
        log.entities.some((e) => e.span.toLowerCase().includes(q))
      );
    });
  }, [logs, statusFilter, searchQuery]);

  const handleQuickVerdict = async (
    log: RequestLogRecord,
    verdict: "confirmed" | "rejected"
  ) => {
    if (log.feedbackStatus !== "pending" || isUpdating) return;
    setIsUpdating(true);
    try {
      await submitLogVerdict(log, verdict);
      setSelectedLog((prev) =>
        prev && prev.id === log.id ? { ...prev, feedbackStatus: verdict } : prev
      );
    } catch (err) {
      onErrorNotice(
        err instanceof Error ? err.message : "Не удалось обновить статус лога."
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleExportConfirmed = () => {
    const confirmed = labeledSamples.filter((s) => s.verdict === "confirmed");
    if (confirmed.length === 0) {
      onErrorNotice(
        "Нет подтверждённых записей для экспорта. Подтвердите хотя бы один результат анализа."
      );
      return;
    }
    downloadJsonlFile(confirmed, "user_labeled_confirmed.jsonl");
  };

  const handleExportAllLabeled = () => {
    if (labeledSamples.length === 0) {
      onErrorNotice("Коллекция размеченных данных пока пуста.");
      return;
    }
    downloadJsonlFile(labeledSamples, "user_labeled_all.jsonl");
  };

  const formatTime = (ms: number) => {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  };

  return (
    <div className="space-y-6">
      {/* Metrics Strip */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 24 }}
        className="barbie-card rounded-3xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-pink-200 overflow-hidden"
      >
        <div className="p-5">
          <div className="text-xs font-bold text-pink-700">
            Всего запросов в логах
          </div>
          <div className="text-2xl font-extrabold text-fuchsia-950 mt-1 font-mono tabular-nums">
            {logs.length}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-bold text-pink-700">
            Подтверждено для обучения
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1 font-mono tabular-nums">
            {confirmedCount}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-bold text-pink-700">
            Отклонено (ошибки модели)
          </div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1 font-mono tabular-nums">
            {rejectedCount}
          </div>
        </div>
        <div className="p-5 flex flex-col justify-between gap-2">
          <div className="text-xs font-bold text-pink-700">
            Выгрузка в формат train.py
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              onClick={handleExportConfirmed}
              className="barbie-glitter-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Подтверждённые JSONL
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              onClick={handleExportAllLabeled}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-pink-900 bg-pink-100 hover:bg-pink-200 border border-pink-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Все ({labeledSamples.length})
            </motion.button>
          </div>
        </div>
      </motion.section>

      {/* Logs & Annotations Table */}
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.05 }}
        className="barbie-card rounded-3xl overflow-hidden"
      >
        <div className="p-5 border-b-2 border-pink-200/80 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-pink-100/90 border border-pink-200 rounded-2xl">
            {(
              [
                { id: "all", label: "Все" },
                { id: "confirmed", label: "Подтверждённые" },
                { id: "rejected", label: "Отклонённые" },
                { id: "pending", label: "Ожидают оценки" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? "bg-pink-500 text-white shadow-xs"
                    : "text-fuchsia-900 hover:bg-pink-200/60"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-pink-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по тексту или спану..."
              className="w-full pl-9 pr-3 py-2 text-xs font-semibold rounded-xl border-2 border-pink-200 bg-pink-50/70 text-fuchsia-950 placeholder:text-pink-400 focus:bg-white focus:border-pink-500 focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-10 bg-pink-100/80 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center text-sm font-semibold text-fuchsia-900/70">
            Записей по выбранному фильтру пока нет. Проанализируйте комментарий на вкладке «Анализатор».
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-pink-200 bg-pink-50/90 text-xs font-bold text-pink-800">
                  <th className="py-3 px-4">Текст комментария</th>
                  <th className="py-3 px-4">Найденные спаны</th>
                  <th className="py-3 px-4">Модель</th>
                  <th className="py-3 px-4">Вердикт</th>
                  <th className="py-3 px-4 text-right">Время</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pink-100">
                {filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className={`cursor-pointer transition-colors ${
                      selectedLog?.id === log.id
                        ? "bg-pink-100/85"
                        : "hover:bg-pink-50/75"
                    }`}
                  >
                    <td className="py-3 px-4 max-w-md">
                      <div className="truncate text-fuchsia-950 font-semibold">
                        {log.text}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-fuchsia-900">
                      {log.entities.length === 0 ? (
                        <span className="text-pink-400 font-semibold">нейтрально</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {log.entities.slice(0, 3).map((e, idx) => (
                            <span
                              key={idx}
                              className={`px-2 py-0.5 rounded-md border-b-2 text-[11px] font-bold ${
                                CATEGORY_META[e.category]?.bgClass ?? "bg-pink-100"
                              } ${
                                CATEGORY_META[e.category]?.borderClass ??
                                "border-pink-400"
                              } ${
                                CATEGORY_META[e.category]?.textClass ??
                                "text-fuchsia-950"
                              }`}
                            >
                              {e.span}
                            </span>
                          ))}
                          {log.entities.length > 3 && (
                            <span className="text-pink-500 font-mono font-bold">
                              +{log.entities.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-pink-800 whitespace-nowrap">
                      {log.modelVersion || "FastAPI"}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      {log.feedbackStatus === "confirmed" ? (
                        <span className="font-bold text-emerald-700">
                          Подтверждено
                        </span>
                      ) : log.feedbackStatus === "rejected" ? (
                        <span className="font-bold text-rose-700">
                          Отклонено
                        </span>
                      ) : (
                        <span className="text-pink-600 font-semibold">Ожидает</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-pink-700 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatTime(log.createdAtMs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.section>

      {/* Selected Log Inspection Panel */}
      {selectedLog && (
        <motion.section
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="barbie-card rounded-3xl p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b-2 border-pink-200">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-pink-700">
              <span className="text-sm font-bold text-fuchsia-950">
                Детали записи
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{selectedLog.modelVersion}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {selectedLog.latencyMs} мс
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSelectedLog(null)}
              className="text-xs font-bold text-pink-700 hover:text-fuchsia-950 cursor-pointer"
            >
              Закрыть
            </button>
          </div>

          <div className="rounded-2xl border-2 border-pink-200 bg-pink-50/70 p-4">
            <NerVisualizer
              text={selectedLog.text}
              entities={selectedLog.entities}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs font-mono text-pink-900/80 break-all">
              {JSON.stringify({
                text: selectedLog.text,
                entities: selectedLog.entities.map(
                  ({ span, start, end, category }) => ({
                    span,
                    start,
                    end,
                    category,
                  })
                ),
              })}
            </div>

            {selectedLog.feedbackStatus === "pending" && (
              <div className="flex items-center gap-2 shrink-0">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  disabled={isUpdating}
                  onClick={() => handleQuickVerdict(selectedLog, "confirmed")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-emerald-800 bg-white border-2 border-emerald-400 hover:bg-emerald-50 rounded-xl cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Подтвердить
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.94 }}
                  disabled={isUpdating}
                  onClick={() => handleQuickVerdict(selectedLog, "rejected")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-rose-800 bg-white border-2 border-rose-400 hover:bg-rose-50 rounded-xl cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Отклонить
                </motion.button>
              </div>
            )}
          </div>
        </motion.section>
      )}
    </div>
  );
};
