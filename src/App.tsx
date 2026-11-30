import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Download } from "lucide-react";
import { LabeledSampleRecord, RequestLogRecord } from "./types/toxicity";
import { testFirestoreConnection } from "./lib/firebase";
import {
  downloadJsonlFile,
  subscribeLabeledSamples,
  subscribeRequestLogs,
} from "./lib/firestoreRepo";
import { AnalyzerView } from "./components/AnalyzerView";
import { HistoryDatasetView } from "./components/HistoryDatasetView";
import { BarbieSparkleBackdrop } from "./components/BarbieSparkles";

type ActiveTab = "analyzer" | "history";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("analyzer");
  const [logs, setLogs] = useState<RequestLogRecord[]>([]);
  const [labeledSamples, setLabeledSamples] = useState<LabeledSampleRecord[]>(
    []
  );
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let unsubLogs: (() => void) | undefined;
    let unsubSamples: (() => void) | undefined;

    const init = async () => {
      await testFirestoreConnection();
      if (!mounted) return;

      unsubLogs = subscribeRequestLogs(
        (items) => {
          setLogs(items);
          setLoadingLogs(false);
        },
        (err) => {
          setDbError(err.message);
          setLoadingLogs(false);
        }
      );

      unsubSamples = subscribeLabeledSamples(
        (items) => setLabeledSamples(items),
        (err) => setDbError(err.message)
      );
    };

    init();

    return () => {
      mounted = false;
      unsubLogs?.();
      unsubSamples?.();
    };
  }, []);

  const handleHeaderExport = () => {
    const confirmed = labeledSamples.filter((s) => s.verdict === "confirmed");
    const target = confirmed.length > 0 ? confirmed : labeledSamples;
    if (target.length === 0) {
      setActiveTab("history");
      setDbError(
        "Пока нет подтверждённой разметки для экспорта. Проанализируйте текст и нажмите «Подтвердить разметку»."
      );
      return;
    }
    downloadJsonlFile(target, "user_labeled_dataset.jsonl");
  };

  return (
    <div className="relative min-h-screen flex flex-col text-fuchsia-950">
      <BarbieSparkleBackdrop />

      {/* Three-Zone Single-Row Glossy Barbie Header */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b-2 border-pink-300 shadow-[0_4px_24px_rgba(236,72,153,0.16)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.04, rotate: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setActiveTab("analyzer")}
            className="text-base sm:text-lg font-extrabold tracking-tight barbie-gradient-text whitespace-nowrap shrink-0 cursor-pointer"
          >
            Bimbo ToxicSpan web application
          </motion.button>

          {/* Zone 2: Clean Text Navigation Links */}
          <nav className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                { id: "analyzer", label: "Анализатор" },
                { id: "history", label: "История и разметка" },
              ] as const
            ).map((nav) => {
              const isCurrent = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`py-5 text-sm font-bold border-b-3 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? "border-pink-500 text-pink-700"
                      : "border-transparent text-fuchsia-900/75 hover:text-pink-600"
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.06, rotate: 1 }}
            whileTap={{ scale: 0.94 }}
            onClick={handleHeaderExport}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold text-white barbie-glitter-btn rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Экспорт JSONL
          </motion.button>
        </div>
      </header>

      {/* Playful Pink Glitter Ribbon */}
      <div
        aria-hidden="true"
        className="relative z-10 overflow-hidden bg-gradient-to-r from-pink-500 via-fuchsia-500 to-rose-500 text-white py-1.5 border-b border-pink-300 select-none"
      >
        <div className="flex whitespace-nowrap animate-marquee-glitter text-[11px] font-extrabold tracking-wide">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 pr-8">
              <span>✦ BIMBO TOXICSPAN NER ✦</span>
              <span>★ РОЗОВЫЙ ФИЛЬТР ТОКСИЧНОСТИ ★</span>
              <span>✦ 5 КАТЕГОРИЙ СПАНОВ ✦</span>
              <span>★ RUBERT FASTAPI ENGINE ★</span>
              <span>✦ ТОЛЬКО ГЛАМУР И НИКАКОГО ХЕЙТА ✦</span>
              <span>★ ЭКСПОРТ РАЗМЕТКИ В JSONL ★</span>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        <AnimatePresence>
          {dbError && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 rounded-2xl border-2 border-pink-400 bg-pink-100/95 px-4 py-3 flex items-center justify-between gap-4 text-xs font-semibold text-fuchsia-950 shadow-sm"
            >
              <span className="break-words">{dbError}</span>
              <button
                type="button"
                onClick={() => setDbError(null)}
                className="font-extrabold underline shrink-0 cursor-pointer text-pink-700"
              >
                Скрыть
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {activeTab === "analyzer" ? (
            <motion.div
              key="analyzer"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
            >
              <AnalyzerView onErrorNotice={(msg) => setDbError(msg)} />
            </motion.div>
          ) : (
            <motion.div
              key="history"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
            >
              <HistoryDatasetView
                logs={logs}
                labeledSamples={labeledSamples}
                loading={loadingLogs}
                onErrorNotice={(msg) => setDbError(msg)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
