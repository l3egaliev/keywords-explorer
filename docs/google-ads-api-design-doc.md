# Keyword Explorer — Google Ads API Design Documentation

**Applicant:** Individual / SEO professional (internal use only)  
**Tool name:** Keyword Explorer  
**Repository:** https://github.com/l3egaliev/keywords-explorer  
**Date:** June 2026

---

## 1. Purpose

Keyword Explorer is a self-hosted web application for personal SEO keyword research. It helps a single user discover keyword ideas, estimate traffic potential, and retrieve official search volume metrics from Google Keyword Planner.

The tool is **not** a commercial SaaS product. It is used only by the developer for their own content and SEO projects.

---

## 2. Architecture

```
[Browser UI]  →  [Cloudflare Worker API]  →  [Google Ads API]
                      ↓
              [Google Autocomplete / Trends]  (no Ads API)
```

| Component | Technology | Role |
|-----------|------------|------|
| Frontend | React (Vite) | Search form, results table, CSV export |
| Backend | Cloudflare Workers + Hono | API routes, orchestration |
| Secrets | `.dev.vars` / Wrangler secrets | OAuth tokens, developer token (never in source code) |
| Google Ads | REST API v24 | Keyword Planning only |

---

## 3. Google Ads API Usage

### 3.1 Services used

| Service | Method | Purpose |
|---------|--------|---------|
| KeywordPlanIdeaService | `generateKeywordIdeas` | Keyword ideas + metrics from seed keyword |
| KeywordPlanIdeaService | `generateKeywordHistoricalMetrics` | Search volume, competition, CPC for discovered keywords |
| CustomerService | `listAccessibleCustomers` | Diagnostics only (permission troubleshooting) |

### 3.2 Methods NOT used

- Campaign creation or management  
- Account creation or management  
- Reporting / analytics dashboards  
- App conversion tracking or remarketing  
- Display, Video, Performance Max, or Shopping campaign APIs  

### 3.3 Request parameters

- `keywordPlanNetwork`: `GOOGLE_SEARCH` only  
- `geoTargetConstants`: User-selected country (e.g. US, RU)  
- `language`: User-selected language  
- Batch size: up to 50 keywords per historical metrics request; max 200 keywords per explore session  

### 3.4 Expected volume

- **~5–20 API calls per user-initiated search** (manual, on-demand)  
- **Estimated usage:** fewer than 1,000 Keyword Planning API calls per day  
- No automated scheduling, bulk jobs, or background crawlers  

---

## 4. Authentication & Authorization

1. OAuth 2.0 (Desktop app) — user completes one-time consent flow  
2. Refresh token stored in environment variables (local `.dev.vars` or Cloudflare secrets)  
3. Access token refreshed automatically before each API call  
4. HTTP headers on every Ads API request:
   - `Authorization: Bearer {access_token}`
   - `developer-token: {developer_token}`
   - `login-customer-id: {MCC_id}` (when accessing client account via manager account)

**Access model:** Internal user only (the account owner). No external users or clients.

---

## 5. User Flow

1. User enters a seed keyword, country, and language in the web UI  
2. Backend collects keyword ideas from Google Autocomplete and Google Trends (free sources)  
3. If Keyword Planner is enabled, backend calls `generateKeywordIdeas` with the seed  
4. Backend calls `generateKeywordHistoricalMetrics` for up to 200 discovered keywords (batched)  
5. Results displayed in UI: keyword, search volume, competition, CPC, intent, traffic score  
6. User may export results to CSV (local download only)  

---

## 6. Data Handling

- Google Ads data is displayed only to the authenticated user in the UI  
- Data is **not** stored in a shared database  
- Data is **not** sold, licensed, or redistributed to third parties  
- Data is **not** exposed via a public API  
- CSV export is initiated manually by the user for personal analysis  

---

## 7. Security

| Measure | Implementation |
|---------|----------------|
| Credentials | Environment variables only; `.dev.vars` in `.gitignore` |
| Source control | Push protection; no secrets in repository |
| HTTPS | All traffic over TLS (Cloudflare Workers) |
| OAuth scope | `https://www.googleapis.com/auth/adwords` |

---

## 8. Error Handling

- OAuth failures: user-facing error message  
- Ads API 403: diagnostic endpoint suggests Basic Access / ID configuration  
- Ads API errors: fallback to estimated volume (Autocomplete + Trends) without blocking the UI  
- Rate limits: 300ms delay between batch requests; no retry storms  

---

## 9. Compliance Summary

| Requirement | Status |
|-------------|--------|
| Keyword Planning Services only | Yes |
| Internal users only | Yes |
| No data resale | Yes |
| Manual / on-demand usage | Yes |
| Search network only | Yes |

---

**Contact:** rahimbekabdumomunov@gmail.com
