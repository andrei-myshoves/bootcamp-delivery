# Juniors Bootcamp — Delivery

Сервис доставки посылок: от выбора направления до оплаты, профиля и истории заказов.

**Ссылки**

- [Макет (Figma)](https://www.figma.com/design/dTtlKirZNUvr9POVt2lcRA/Juniors-Bootcamp-UI-kit?node-id=40001233-3&p=f&t=yS76mJsfqSj7y66T-0)
- [API](https://juniorsbootcamp.ru/api/rest/deliverys)

---

## Стек технологий

| Категория               | Инструменты                                                                                                                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Основа**              | TypeScript, Vite, React 19                                                                                                                                                                                                                                                                                          |
| **Стили и UI**          | Tailwind CSS 4, shadcn (Radix UI, class-variance-authority), lucide-react                                                                                                                                                                                                                                           |
| **Состояние и роутинг** | MobX (`mobx-react-lite`): сторы в `src/store/` (`RootStore`, `AuthStore`, `DeliveryCalculatorStore`); TanStack Router — файловые маршруты в `src/routes/`, доступ к шагам проверяется в `beforeLoad`                                                                                                                |
| **Сеть**                | ky: клиенты `apiClientV1` (префикс `/api/v1`) и `authorizedApiClientV1` (хук `beforeRequest` добавляет токен сессии) в `src/shared/api/ky/instance.ts`, обёртки запросов — в `src/shared/api/ky/entities/`, расчёт и справочники запрашиваются из `DeliveryCalculatorStore`; в dev Vite проксирует `/api` на бэкенд |
| **i18n**                | react-intl (FormatJS): словарь `src/app/i18n.ts` + ESLint-правило `formatjs/no-literal-string-in-jsx` против текста в JSX без перевода                                                                                                                                                                              |
| **Качество кода**       | Prettier, ESLint, Stylelint                                                                                                                                                                                                                                                                                         |
| **CI/CD**               | GitHub Actions: проверки в PR, деплой собранного `dist` на сервер                                                                                                                                                                                                                                                   |
| **Документация UI**     | Storybook + скриншотные тесты (Vitest Browser Mode + Playwright, эталоны снимаются в Docker)                                                                                                                                                                                                                        |
| **Тестирование**        | Vitest + React Testing Library (unit и компоненты), Playwright (e2e)                                                                                                                                                                                                                                                |

---

## План по неделям

| Неделя       | Фокус                                       |
| ------------ | ------------------------------------------- |
| **1**        | Инфраструктура проекта (см. ниже)           |
| **2–10**     | По одной фиче из списка (9 фич)             |
| **Середина** | Техно-неделя: Docker и деплой в контейнерах |

---

## Неделя 1 — инфраструктура

### Репозиторий и проект

- [x] Новый репозиторий на GitHub: доступы, code review
- [x] Vite + React + TypeScript, убрать лишний шаблонный код
- [x] Базовые Prettier/ESLint (можно перенести из прошлого проекта)
- [x] **Husky не настраиваем** — проверки в CI на GitHub Actions (в современных проектах гоняем проверки на удалённой машине, а не локально)

### Инструменты в проекте

- [x] Storybook — витрина компонентов
- [x] Vitest + React Testing Library — unit- и компонентные тесты рядом с кодом (`src/**/*.test.ts(x)`), запуск `npm test -- --run`
- [x] Playwright — e2e-сценарии в `tests/*.spec.ts`, запуск `npm run test:e2e`
- [x] Скриншотные тесты Storybook в Docker — `npm run test:visual`, подробности в [README](../README.md)
- [x] TanStack Router — 2–3 страницы и переходы между ними, файловые маршруты в `src/routes/`
- [x] react-intl + ESLint против «голого» текста в JSX
- [x] shadcn + Tailwind — разобраться, зачем каждый инструмент
- [x] MobX store — отличия от Redux
- [x] Обёртка над **ky** + хук `beforeRequest` для авторизованных запросов

---

## Git-flow и деплой

```
feature/*  →  dev  →  main
              ↓       ↓
         dev.*.tech   prod домен
```

### Ветки

- **`dev`** — текущая разработка фич
- **`main`** — прод

### Цикл одной фичи

1. Отвести ветку от **`dev`**
2. Разработать локально
3. Pull Request → **`dev`**
4. После merge — GitHub Actions деплоит на стенд, например `dev.delivery.andreimushavets.tech`
5. Проверить фичу на dev-стенде
6. Pull Request **`dev` → `main`**
7. После merge — деплой на прод, например `delivery.andreimushavets.tech`
8. **Ветку `dev` не удалять** — она нужна для следующих спринтов

---

## Требования к качеству

| Что          | Как                            |
| ------------ | ------------------------------ |
| Компоненты   | Storybook + скриншотные тесты  |
| Компоненты   | Vitest + React Testing Library |
| Утилиты      | Vitest (unit)                  |
| Фича целиком | Playwright (e2e)               |

Команды: `npm test` — Vitest в watch-режиме, `npm test -- --run` — однократный прогон, `npm run test:e2e` — Playwright, `npm run test:visual` — скриншотные тесты в Docker (подробности в [README](../README.md)).

Тесты можно вынести в отдельный PR после фичи, но **в `main` без тестов не мержим** — в прод только с покрытием.

---

## 9 фич проекта (по одной на спринт)

| #   | Фича                               | API                                                            |
| --- | ---------------------------------- | -------------------------------------------------------------- |
| 1   | Главная: направление и тип посылки | `GET /delivery/points`, `GET /delivery/package/types`          |
| 2   | Расчёт стоимости доставки          | `POST /delivery/calc`                                          |
| 3   | Формы оформления заказа            | —                                                              |
| 4   | Оплата + создание заказа           | `POST /delivery/order`                                         |
| 5   | Результат оплаты                   | —                                                              |
| 6   | Авторизация (OTP)                  | `POST /auth/otp`, `POST /users/signin`                         |
| 7   | Профиль                            | `PATCH /users/profile`                                         |
| 8   | Список отправлений                 | `GET /delivery/orders`                                         |
| 9   | Детали отправления + отмена        | `GET /delivery/orders/:orderId`, `POST /delivery/order/cancel` |

### Чеклист каждого спринта (фичи 2–10)

- [ ] Вёрстка по макету
- [ ] Интеграция с API
- [ ] Storybook
- [ ] Тесты (unit + component + e2e)
- [ ] PR в `dev` + ревью
- [ ] Проверка на dev-стенде + видео
- [ ] PR в `main` + проверка на проде

_Краткое описание UI каждой фичи — дописать отдельно._

---

## Техно-неделя (Docker)

В середине курса: зачем нужен Docker, как встроить контейнеры в процесс деплоя.

---

## Состояние проекта

### Сделано

- Фичи 1–7: главная, расчёт стоимости, формы оформления, оплата и создание заказа, результат оплаты, авторизация по OTP, профиль.
- Инфраструктура недели 1: TanStack Router, MobX, react-intl с ESLint-правилом, обёртка над ky, Storybook со скриншотными тестами, Vitest и Playwright, CI и деплой через GitHub Actions.

### Ещё не сделано

- Деплой в Docker-контейнерах: сейчас Docker используется только для скриншотных тестов, а деплой копирует собранный `dist` на сервер.
- Фичи 8 и 9: список отправлений, детали и отмена отправления.
- Unit-тесты не запускаются в CI, а скриншотные тесты в CI не блокируют сборку.
