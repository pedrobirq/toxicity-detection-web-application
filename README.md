# Bimbo ToxicSpan web application

Веб-приложение в стиле Bimbo Barbie для демонстрации дообученной модели детекции и классификации токсичных языковых паттернов (`RuBertToxicDetector`), визуализации спанов в стиле NER, логирования запросов в Firebase Firestore и экспорта разметки в формате `JSONL`.

## Структура проекта

- `src/` — фронтенд на React + TypeScript + Tailwind CSS + Motion.
- `server.ts` — Express-сервер, проксирующий запросы анализа напрямую в Python FastAPI (`MODEL_API_URL`).
- `python_inference/` — Python FastAPI-сервер (`main.py`), оборачивающий дообученную модель `RuBertToxicDetector`.
- `firebase-blueprint.json`, `firestore.rules`, `firebase-applet-config.json` — схема, правила и конфигурация Firebase Firestore.

## Локальный запуск

1. **Поместите веса модели** (`best_model.pt` и `tokenizer/`) в папку:
   ```text
   python_inference/models/rubert_toxic_detector/best_model.pt
   ```

2. **Запустите FastAPI-сервер модели (Терминал 1):**
   ```bash
   cd python_inference
   python -m venv .venv
   # Windows: .venv\Scripts\activate
   # Linux/macOS: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn main:app --host 127.0.0.1 --port 8000
   ```

3. **Запустите веб-приложение (Терминал 2, в корне проекта):**
   ```bash
   cp .env.example .env
   npm install
   npm run dev
   ```
   Откройте в браузере `http://localhost:3000`.
