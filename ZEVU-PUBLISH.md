# Zevu AI v12 — Publish ready

Live: https://shiva9555.github.io/zevu-ai/ Backend: https://zevu-ai-backend.onrender.com

## Play Store (PWA/TWA)
1. PWA manifest + service worker included (installable).
2. Use PWABuilder / Bubblewrap with live URL, package id e.g. ai.zevu.app, sign AAB, upload Play Console, add privacy policy URL, screenshots, data-safety form.
3. Verify Digital Asset Links for TWA.

## App Store
1. Wrap PWA with Capacitor (npx cap init, webDir=.), add iOS, open Xcode, signing, archive, App Store Connect, privacy labels, screenshots.
2. Apple requires native value beyond website wrapper — add push/native share before review.

## Connectors (Render Environment only, never GitHub/chat)
GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY, GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI, LINKEDIN_ACCESS_TOKEN/AUTHOR_URN, platform tokens, BROWSER_WORKER_URL/TOKEN.
External actions: draft -> SHA-256 approval card -> send/ready only after Approve.
