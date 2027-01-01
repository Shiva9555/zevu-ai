# Zevu skeleton: Flutter + backend + Gemini

```text
flutter_app/   Flutter chat UI (lib/main.dart, lib/services/api_service.dart)
backend/       FastAPI service; holds GEMINI_API_KEY, proxies to Gemini
.github/workflows/zevu-skeleton.yml   CI: backend tests + flutter analyze/test
```

The Gemini key lives only on the backend, never in the app.
Without a key, `/chat` returns a clearly-labelled demo reply so the
whole flow runs before a key is configured.

## Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # then set GEMINI_API_KEY in .env
uvicorn app.main:app --reload --port 8000
# GET  http://localhost:8000/health
# POST http://localhost:8000/chat  {"message": "hello"}
python -m pytest tests -q
```

## Flutter app

Platform folders (android/, ios/, ...) are generated locally, not committed:

```bash
cd flutter_app
flutter create . --project-name zevu_app
flutter pub get
flutter analyze && flutter test
# Android emulator reaches the host backend at 10.0.2.2 by default:
flutter run
# Physical device / other host:
flutter run --dart-define=ZEVU_API_URL=http://<your-lan-ip>:8000
```

Note: `flutter create .` may overwrite lib/main.dart and test/widget_test.dart
with the counter template on some Flutter versions; restore them from git
(`git checkout -- lib/main.dart test/widget_test.dart`) if that happens.

## Verify

CI (`.github/workflows/zevu-skeleton.yml`) runs on pushes touching
`flutter_app/**` or `backend/**`: backend pytest, plus
`flutter pub get`, `flutter analyze` and `flutter test`.
