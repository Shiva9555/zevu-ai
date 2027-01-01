# Zevu AI — Data safety / privacy labels (draft answers, verify before submit)

## Data collected (only when user signs in / uses backend)
| Data | Collected | Shared | Purpose | Optional |
|---|---|---|---|---|
| Name, email | Yes (account) | No | Account, login | Yes (guest mode) |
| Password | Hashed only (scrypt), never plain | No | Login | Yes |
| Chat messages / memory | Yes (signed-in) | AI provider for reply only | Chat, memory | Yes |
| Agent tasks, approvals, proof log | Yes | No | Approval audit | Yes |
| Connector tokens | Encrypted only (AES-256-GCM), never shown | No | Connector actions user approves | Yes |
| Payment | Razorpay processes; Zevu stores order/plan status, no card data | Razorpay | Subscription | Yes |
| Voice / images | Processed for the request | Provider for generation | Voice/image features | Yes |
| Location, contacts, ads ID | No | No | — | — |

## Play Data safety answers
- Data encrypted in transit: Yes (HTTPS)
- Users can request deletion: Yes (account + chats; contact support / delete account flow before launch)
- Data sold: No. Ads: No. Tracking: No.

## Apple privacy labels
- Data linked to user: contact info (email), user content (chats/tasks), identifiers (account id), purchases (plan)
- Data not linked / tracking: none
- Third parties: AI model provider (chat), Razorpay (payments), hosting (Render/GitHub Pages)

## Before submitting — must finish
- [ ] Real support email mailbox
- [ ] In-app account deletion flow + data deletion endpoint
- [ ] Verify every answer against the final build (features actually enabled)
- [ ] Privacy policy updated for backend/accounts/payments (privacy.html)
