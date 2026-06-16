# Подключение Google Keyword Planner

Реальный **search volume**, **competition** и **CPC** через Google Ads API. Бесплатно — нужен аккаунт Google Ads (кампанию запускать не обязательно).

## Важно: нужен Manager Account (MCC)

Если видишь сообщение:

> *«Доступ к Центру API открыт только для управляющих аккаунтов»*

Это нормально. **Developer Token нельзя получить на обычном рекламном аккаунте** — нужен бесплатный **управляющий аккаунт (MCC)**.

---

## Шаг 0: Создать Manager Account (MCC)

1. Открой [Создать управляющий аккаунт](https://ads.google.com/home/tools/manager-accounts/) или в Google Ads: **Инструменты → Настройки → Управляющие аккаунты**
2. Создай **Manager Account** (бесплатно, реклама не нужна)
3. **Привяжи** свой существующий рекламный аккаунт как клиентский:
   - В MCC: **Аккаунты → +** → «Запросить доступ» или «Создать связанный аккаунт»
   - Подтверди приглашение из обычного аккаунта

> Если Google не даёт создать MCC на тот же email — используй второй Google-аккаунт только для MCC, затем привяжи основной рекламный аккаунт как клиентский.

### Два ID, которые понадобятся

| Переменная | Что это | Где найти |
|------------|---------|-----------|
| `GOOGLE_ADS_LOGIN_CUSTOMER_ID` | ID **управляющего** (MCC) аккаунта | Правый верхний угол, когда залогинен в MCC |
| `GOOGLE_ADS_CUSTOMER_ID` | ID **рекламного** аккаунта (клиент) | Правый верхний угол обычного аккаунта |

Оба — 10 цифр, **без дефисов** в `.dev.vars`.

---

## Шаг 1: Google Ads аккаунт (клиент)

1. Создай аккаунт на [ads.google.com](https://ads.google.com) (если ещё нет)
2. **Кампанию запускать не нужно** — см. FAQ ниже
3. Запомни **Customer ID** клиентского аккаунта

---

## Шаг 2: Developer Token (из MCC!)

1. **Войди именно в Manager Account (MCC)**, не в клиентский
2. Открой [Google Ads API Center](https://ads.google.com/aw/apicenter)
3. Заполни форму → получи **Developer Token**
4. Статус будет **Pending** + уровень **Test Account** — это нормально на старте
5. Для **реальных** данных (не test accounts) подай заявку на **Basic Access** в том же API Center (бесплатно, обычно 1–3 дня)
6. При запросе Basic Access приложи **Design documentation** — готовый файл: [`docs/google-ads-api-design-doc.rtf`](google-ads-api-design-doc.rtf) (или `.md` → сохрани как PDF)

---

## Шаг 3: OAuth в Google Cloud

1. [Google Cloud Console](https://console.cloud.google.com/)
2. Включи **Google Ads API**
3. **OAuth 2.0 Client ID** → тип **Desktop app**
4. Сохрани **Client ID** и **Client Secret**

---

## Шаг 4: Refresh Token

```powershell
$env:GOOGLE_ADS_CLIENT_ID="your_client_id.apps.googleusercontent.com"
$env:GOOGLE_ADS_CLIENT_SECRET="your_client_secret"
npm run google-ads:auth
```

При авторизации войди тем Google-аккаунтом, у которого есть доступ к рекламному аккаунту.

---

## Шаг 5: `.dev.vars`

```bash
cp .dev.vars.example .dev.vars
```

```env
GOOGLE_ADS_DEVELOPER_TOKEN=22_символа_из_API_Center
GOOGLE_ADS_CLIENT_ID=xxx.apps.googleusercontent.com
GOOGLE_ADS_CLIENT_SECRET=xxx
GOOGLE_ADS_REFRESH_TOKEN=xxx
GOOGLE_ADS_CUSTOMER_ID=1234567890
GOOGLE_ADS_LOGIN_CUSTOMER_ID=9876543210
```

`GOOGLE_ADS_LOGIN_CUSTOMER_ID` — **обязателен**, если token получен через MCC.

```bash
npm run dev
```

---

## FAQ

### Обязательно создавать кампанию?

**Нет.** При регистрации:
1. «Перейти в экспертный режим» (внизу страницы)
2. «Создать аккаунт без кампании»

Кампания не нужна ни для Keyword Planner, ни для API.

### Заблокируют $10 на карте?

Это **временная блокировка** (верификация карты), не списание. Обычно возвращается за несколько дней. Без активной кампании деньги не тратятся.

Карту можно не добавлять, если удалось создать аккаунт без биллинга — но тогда API может не дать полный доступ. **Альтернатива:** не подключать Planner и пользоваться оценочным volume (бейдж `Est`).

### «API Center только для управляющих аккаунтов»

Создай **Manager Account (MCC)** → войди в него → открой API Center. Подробнее: [Шаг 0](#шаг-0-создать-manager-account-mcc).

### Test token не работает с моим аккаунтом

Test Access работает только с **test accounts**. Для своего реального аккаунта запроси **Basic Access** в API Center (бесплатно).

### OAuth / permission denied

- `CUSTOMER_ID` — клиентский рекламный аккаунт
- `LOGIN_CUSTOMER_ID` — MCC, который им управляет
- OAuth-пользователь должен иметь доступ к обоим

---

## Проверка

1. http://localhost:8787 → **«Planner подключён»**
2. Чекбокс **Keyword Planner** в форме
3. Volume с бейджем **Ads** = реальные данные

`GET /api/planner/status`

---

## Лимиты

- Rate limits на Keyword Planning API
- До 200 ключей за запрос + идеи по seed
- Данные обновляются раз в месяц

## Troubleshooting

| Ошибка | Решение |
|--------|---------|
| API Center недоступен | Войди в **MCC**, не в клиентский аккаунт |
| `DEVELOPER_TOKEN_NOT_APPROVED` | Запроси Basic Access |
| `404` на API запрос | Обнови `GOOGLE_ADS_API_VERSION` (по умолчанию `v24`; v19 снят с поддержки) |
| `USER_PERMISSION_DENIED` / `403` | Открой `/api/planner/diagnose`. Запроси **Basic Access**, проверь ID, попробуй убрать `LOGIN_CUSTOMER_ID` |
| `OAuth failed` | CLIENT_ID, SECRET, REFRESH_TOKEN |
| `CUSTOMER_NOT_FOUND` | Убери дефисы из ID |
