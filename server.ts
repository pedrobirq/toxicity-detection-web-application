import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TARGET_CATEGORIES = [
  "profanity",
  "insult",
  "derogation_mockery",
  "threat_violence",
  "hate_speech",
] as const;

type ToxicityCategory = (typeof TARGET_CATEGORIES)[number];

interface ToxicEntity {
  span: string;
  start: number;
  end: number;
  category: ToxicityCategory;
  confidence?: number;
}

const CATEGORY_SET = new Set<string>(TARGET_CATEGORIES);

function normalizeRemoteEntities(text: string, rawEntities: unknown): ToxicEntity[] {
  if (!Array.isArray(rawEntities)) return [];
  const normalized: ToxicEntity[] = [];
  for (const item of rawEntities) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const start = Number(record.start);
    const end = Number(record.end);
    const category = typeof record.category === "string" ? record.category : "";
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end <= start ||
      end > text.length ||
      !CATEGORY_SET.has(category)
    ) {
      continue;
    }
    const entity: ToxicEntity = {
      span: text.slice(start, end),
      start,
      end,
      category: category as ToxicityCategory,
    };
    if (typeof record.confidence === "number" && Number.isFinite(record.confidence)) {
      entity.confidence = Number(record.confidence.toFixed(4));
    }
    normalized.push(entity);
  }
  normalized.sort((a, b) => a.start - b.start || a.end - b.end);
  return normalized;
}

async function analyzeWithFastApi(
  text: string,
  includeConfidence: boolean
): Promise<{
  entities: ToxicEntity[];
  modelVersion: string;
}> {
  const baseUrl = (process.env.MODEL_API_URL || "").trim().replace(/\/+$/, "");
  if (!baseUrl) {
    throw new Error(
      "Сервер дообученной модели FastAPI не настроен (переменная MODEL_API_URL не задана)."
    );
  }

  const controller = new AbortController();
  const timeoutMs = 30000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (process.env.MODEL_API_SECRET) {
      headers["Authorization"] = `Bearer ${process.env.MODEL_API_SECRET}`;
    }

    const res = await fetch(`${baseUrl}/predict`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        text,
        include_confidence: includeConfidence,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(
        `FastAPI-сервер модели вернул ошибку HTTP ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ""}.`
      );
    }

    const data = (await res.json()) as {
      entities?: unknown;
      model_version?: string;
    };
    return {
      entities: normalizeRemoteEntities(text, data.entities),
      modelVersion:
        typeof data.model_version === "string" && data.model_version.trim()
          ? data.model_version.trim()
          : "rubert-toxic-detector-v1",
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        `Превышено время ожидания ответа от FastAPI-сервера модели (${baseUrl}).`
      );
    }
    if (err instanceof Error && err.message.startsWith("FastAPI-сервер")) {
      throw err;
    }
    throw new Error(
      `Не удалось подключиться к FastAPI-серверу модели (${baseUrl}). Убедитесь, что python_inference запущен.`
    );
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Health check for Python FastAPI model server
  app.get("/api/health", async (_req, res) => {
    const baseUrl = (process.env.MODEL_API_URL || "").trim().replace(/\/+$/, "");
    let modelApiOnline = false;
    let fastApiInfo: Record<string, unknown> | null = null;

    if (baseUrl) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const healthRes = await fetch(`${baseUrl}/health`, {
          signal: controller.signal,
        });
        if (healthRes.ok) {
          modelApiOnline = true;
          fastApiInfo = (await healthRes.json()) as Record<string, unknown>;
        }
      } catch {
        modelApiOnline = false;
      } finally {
        clearTimeout(timer);
      }
    }

    res.json({
      ok: true,
      modelApiConfigured: Boolean(baseUrl),
      modelApiOnline,
      fastApiInfo,
    });
  });

  // Main NER inference endpoint (FastAPI trained model only)
  app.post("/api/analyze", async (req, res) => {
    const startedAt = Date.now();
    const body = req.body as { text?: unknown; includeConfidence?: unknown };
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const includeConfidence = body?.includeConfidence !== false;

    if (!text) {
      return res.status(400).json({ error: "Введите текст комментария для анализа." });
    }
    if (text.length > 4000) {
      return res.status(400).json({
        error: "Длина текста превышает лимит (максимум 4000 символов).",
      });
    }

    try {
      const fastApiResult = await analyzeWithFastApi(text, includeConfidence);
      const latencyMs = Math.max(1, Date.now() - startedAt);
      return res.json({
        id: 0,
        text,
        entities: fastApiResult.entities,
        engine: "fastapi",
        modelVersion: fastApiResult.modelVersion,
        latencyMs,
      });
    } catch (error) {
      console.error("[/api/analyze] FastAPI inference error:", error);
      return res.status(503).json({
        error:
          error instanceof Error
            ? error.message
            : "Сервер дообученной модели FastAPI недоступен.",
      });
    }
  });

  // Serve Vite in dev or static dist in production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`[Bimbo ToxicSpan web application] Сервер запущен: http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
