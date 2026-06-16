# Keyword Explorer

Бесплатная self-hosted альтернатива Ahrefs Keywords Explorer. Работает на **Cloudflare Workers** — $0/мес для личного использования.

## Что умеет

- **Google Autocomplete** — сбор идей ключевых слов из реальных запросов
- **A–Z expansion** — long-tail через буквенное расширение
- **Question modifiers** — how, what, why, best, top и др.
- **Google Trends** — related & rising queries, interest score
- **Intent classification** — informational / commercial / transactional / navigational
- **Opportunity Score** — эвристика «лёгкости» long-tail ключей (0–100)
- **Traffic Potential** — оценка месячного трафика (est. monthly traffic + TP score)
- **Google Keyword Planner** — реальный search volume, competition, CPC (опционально, см. [docs/GOOGLE_ADS_SETUP.md](docs/GOOGLE_ADS_SETUP.md))
- **Export CSV** — выгрузка результатов

## Чего нет (и почему)

| Ahrefs | Наш инструмент | Причина |
|--------|----------------|---------|
| Точный search volume | ✅ с Keyword Planner | Google Ads API (бесплатно, нужен Ads аккаунт) |
| Keyword Difficulty (backlinks) | ❌ | Нужен SERP + backlink API ($) |
| SERP analysis | ❌ | Можно добавить позже через Bing API (1000 req/мес бесплатно) |

**Workaround для volume:** используй [Google Search Console](https://search.google.com/search-console) — бесплатно и точно для своих сайтов.

\* *Traffic potential — относительная оценка, не точный search volume. Калибруется по Google Trends interest + позиции в Autocomplete.*

## Стоимость

| Компонент | Цена |
|-----------|------|
| Cloudflare Workers | **$0** (100k req/день на free tier) |
| Cloudflare Pages (static) | **$0** |
| Google Autocomplete | **$0** |
| Google Ads API (Keyword Planner) | **$0** |
| Google Trends | **$0** |
| **Итого** | **$0/мес** |

## Быстрый старт

```bash
# Установка
npm install

# Сборка фронтенда + локальный dev-сервер (Worker + UI)
npm run dev

# Открыть http://localhost:8787
```

### Разработка фронтенда отдельно

```bash
# Терминал 1: Worker
npx wrangler dev

# Терминал 2: Vite с hot reload
npm run dev:web
# → http://localhost:5173 (проксирует /api на :8787)
```

## Деплой на Cloudflare

```bash
# Логин (один раз)
npx wrangler login

# Деплой
npm run deploy
```

Получишь URL вида `https://keyword-explorer.<your-subdomain>.workers.dev`

## Google Keyword Planner

Подробная инструкция: [docs/GOOGLE_ADS_SETUP.md](docs/GOOGLE_ADS_SETUP.md)

```bash
# Быстрый старт
cp .dev.vars.example .dev.vars
# заполни credentials → npm run dev
```

## API

### `GET /api/explore`

```
?seed=seo+tools&country=us&lang=en&mode=quick|full&planner=1
```

### `GET /api/planner/status`

Статус подключения Keyword Planner.

### `GET /api/suggest`

```
?q=seo+tools&country=us&lang=en
```

## Roadmap (опционально)

- [ ] Bing Web Search API → SERP preview + KD heuristic
- [x] Google Keyword Planner integration (search volume, competition, CPC)
- [ ] Кэш в Cloudflare KV (меньше запросов к Google)
- [ ] Google Keyword Planner integration (нужен Ads аккаунт)
- [ ] История поисков в D1

## Лицензия

MIT
