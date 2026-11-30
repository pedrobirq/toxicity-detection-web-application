import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import {
  AnalysisResult,
  LabeledSampleRecord,
  RequestLogRecord,
  ToxicEntity,
} from "../types/toxicity";

const LOGS_COLLECTION = "request_logs";
const SAMPLES_COLLECTION = "labeled_samples";

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (value && typeof value === "object" && "seconds" in value) {
    return Number((value as { seconds: number }).seconds) * 1000;
  }
  return Date.now();
}

function sanitizeEntitiesForFirestore(
  entities: ToxicEntity[],
  includeConfidence: boolean
): Array<Record<string, unknown>> {
  return entities.slice(0, 64).map((e) => {
    const base: Record<string, unknown> = {
      span: e.span.slice(0, 500),
      start: Math.trunc(e.start),
      end: Math.trunc(e.end),
      category: e.category,
    };
    if (includeConfidence && typeof e.confidence === "number") {
      base.confidence = Number(e.confidence.toFixed(4));
    }
    return base;
  });
}

export async function createRequestLog(
  result: AnalysisResult
): Promise<string> {
  const logId = crypto.randomUUID();
  const path = `${LOGS_COLLECTION}/${logId}`;
  try {
    await setDoc(doc(db, LOGS_COLLECTION, logId), {
      text: result.text.slice(0, 4000),
      entities: sanitizeEntitiesForFirestore(result.entities, true),
      engine: "fastapi",
      modelVersion: result.modelVersion.slice(0, 80),
      latencyMs: Math.max(0, Math.min(300000, Math.trunc(result.latencyMs))),
      feedbackStatus: "pending",
      createdAt: serverTimestamp(),
    });
    return logId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitLogVerdict(
  log: RequestLogRecord,
  verdict: "confirmed" | "rejected"
): Promise<void> {
  const logPath = `${LOGS_COLLECTION}/${log.id}`;
  try {
    await updateDoc(doc(db, LOGS_COLLECTION, log.id), {
      feedbackStatus: verdict,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, logPath);
  }

  const sampleId = crypto.randomUUID();
  const samplePath = `${SAMPLES_COLLECTION}/${sampleId}`;
  try {
    await setDoc(doc(db, SAMPLES_COLLECTION, sampleId), {
      text: log.text.slice(0, 4000),
      entities: sanitizeEntitiesForFirestore(log.entities, false),
      verdict,
      sourceLogId: log.id,
      modelVersion: log.modelVersion.slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, samplePath);
  }
}

export function subscribeRequestLogs(
  onData: (logs: RequestLogRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, LOGS_COLLECTION),
    orderBy("createdAt", "desc"),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: RequestLogRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          text: String(data.text ?? ""),
          entities: Array.isArray(data.entities) ? (data.entities as ToxicEntity[]) : [],
          engine: String(data.engine ?? "fastapi"),
          modelVersion: String(data.modelVersion ?? ""),
          latencyMs: Number(data.latencyMs ?? 0),
          feedbackStatus:
            data.feedbackStatus === "confirmed" || data.feedbackStatus === "rejected"
              ? data.feedbackStatus
              : "pending",
          createdAtMs: toMillis(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, LOGS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeLabeledSamples(
  onData: (samples: LabeledSampleRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, SAMPLES_COLLECTION),
    orderBy("createdAt", "desc"),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: LabeledSampleRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          text: String(data.text ?? ""),
          entities: Array.isArray(data.entities) ? (data.entities as ToxicEntity[]) : [],
          verdict: data.verdict === "rejected" ? "rejected" : "confirmed",
          sourceLogId: String(data.sourceLogId ?? ""),
          modelVersion: String(data.modelVersion ?? ""),
          createdAtMs: toMillis(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SAMPLES_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function buildJsonlExport(
  samples: Array<{ text: string; entities: ToxicEntity[] }>
): string {
  return samples
    .map((sample, idx) =>
      JSON.stringify({
        id: idx,
        text: sample.text,
        entities: sample.entities.map((e) => ({
          span: e.span,
          start: e.start,
          end: e.end,
          category: e.category,
        })),
      })
    )
    .join("\n");
}

export function downloadJsonlFile(
  samples: Array<{ text: string; entities: ToxicEntity[] }>,
  filename = "user_labeled_dataset.jsonl"
): void {
  const content = buildJsonlExport(samples);
  const blob = new Blob([content], { type: "application/x-ndjson;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
