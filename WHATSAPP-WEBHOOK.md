# Zevu WhatsApp Webhook (v54)

Meta app -> WhatsApp -> Step 2 Production setup -> Configure Webhooks:
- Callback URL: `https://zevu-ai-backend.onrender.com/webhooks/whatsapp`
- Verify token: `zevu-ai-verify` (or set WHATSAPP_VERIFY_TOKEN in Render and use same value in Meta)
- Click Verify and save, then subscribe to `messages` field.

Render Environment (zevu-ai-backend), values only there, never chat/GitHub:
- `WHATSAPP_ACCESS_TOKEN` = Meta access token
- `WHATSAPP_PHONE_NUMBER_ID` = Phone Number ID from Step 1 (optional, webhook metadata fallback)
- `WHATSAPP_VERIFY_TOKEN` = optional custom verify token
- `WHATSAPP_APP_SECRET` = optional, enables signature check

Test: send a WhatsApp text to the test/business number; Zevu replies via /chat logic.
Status (no secrets): `https://zevu-ai-backend.onrender.com/webhooks/whatsapp/status`
