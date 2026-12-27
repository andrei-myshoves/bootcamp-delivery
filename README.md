# Delivery

Веб-приложение для расчёта стоимости доставки посылки и оформления заказа: от выбора городов и размера посылки до проверки данных, входа по одноразовому коду и редактирования профиля.

![Delivery: расчёт доставки на desktop и выбор тарифа на телефоне](docs/images/readme-hero.jpg)

## О проекте

Приложение сделано в рамках учебного проекта **Junior Bootcamp** сообщества Siberia Can Code:

- исходный проект буткемпа — [siberiacancode/juniors-bootcamp-portal](https://github.com/siberiacancode/juniors-bootcamp-portal);
- автор буткемпа — [Дмитрий Бабин (debabin)](https://github.com/debabin).

От буткемпа взяты постановка задачи, макет в Figma ([Juniors Bootcamp UI kit](https://www.figma.com/design/dTtlKirZNUvr9POVt2lcRA/Juniors-Bootcamp-UI-kit?node-id=40001233-3&p=f&t=yS76mJsfqSj7y66T-0)) и готовый бэкенд `https://juniorsbootcamp.ru`. Код этого репозитория — фронтенд, инфраструктура проверок, Docker-образ и документация — разработан отдельно от исходного проекта буткемпа и не является его частью.

Исходный план работы описан в [docs/bootcamp-delivery.md](docs/bootcamp-delivery.md), сравнение плана с фактическим результатом — в [docs/plan-and-results.md](docs/plan-and-results.md).

## Стек технологий

| Категория               | Инструменты                                                                                                                                                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Основа**              | TypeScript 6, React 19, Vite 8                                                                                                                                                                                                     |
| **Стили и UI**          | Tailwind CSS 4, shadcn (Radix UI, class-variance-authority, `clsx` + `tailwind-merge`), lucide-react, шрифт Geist, tw-animate-css                                                                                                  |
| **Состояние и роутинг** | MobX (`mobx-react-lite`): сторы `RootStore`, `AuthStore`, `DeliveryCalculatorStore` в `src/store/`; TanStack Router — файловые маршруты в `src/routes/`, доступ к шагам оформления проверяется в `beforeLoad`                      |
| **Сеть**                | ky: клиенты `apiClientV1` (префикс `/api/v1`) и `authorizedApiClientV1` (хук `beforeRequest` добавляет токен сессии) в `src/shared/api/ky/instance.ts`; в режиме разработки Vite проксирует `/api` на `https://juniorsbootcamp.ru` |
| **i18n**                | react-intl (FormatJS): словарь `src/app/i18n.ts`, ESLint-правило `formatjs/no-literal-string-in-jsx` запрещает текст в JSX без перевода; сейчас есть только локаль `ru`                                                            |
| **Качество кода**       | ESLint, Stylelint, Prettier                                                                                                                                                                                                        |
| **Тестирование**        | Vitest + React Testing Library (unit- и компонентные тесты в jsdom), Playwright (e2e), Storybook 10 + Vitest Browser Mode (скриншотные тесты), `@storybook/test-runner`, аддон `@storybook/addon-a11y`                             |
| **Docker**              | Multi-stage `Dockerfile`: сборка на `node:22-bookworm-slim`, раздача статики через Nginx (`nginxinc/nginx-unprivileged`); отдельный образ Playwright для скриншотных тестов                                                        |
| **CI/CD**               | GitHub Actions: проверки и сборка Docker-образа в Pull Request, деплой собранного `dist` на сервер по SCP                                                                                                                          |

## Возможности

Реализовано:

- расчёт стоимости доставки: выбор городов (в том числе из списка популярных), размера посылки — готового или своего — и тарифа;
- пошаговое оформление заказа: получатель, отправитель, адрес забора, адрес доставки, выбор плательщика, проверка данных;
- создание заказа и экран с номером заказа;
- вход по номеру телефона и одноразовому коду из SMS, восстановление сессии;
- профиль пользователя с редактированием данных;
- сохранение черновика заказа в `localStorage`: шаги оформления доступны после перезагрузки страницы.

Пока не реализовано:

- отслеживание посылки — поле на главной есть, но поиск не подключён;
- история заказов, детали заказа и его отмена — кнопки «История» в шапке и навигации есть, но страницы нет;
- выход из аккаунта — кнопка «Выйти» есть, но действия не выполняет;
- онлайн-оплата — шаг «Оплата» означает выбор того, кто оплачивает доставку;
- другие языки, кроме русского.

## Архитектура

```text
src/
├── app/         словарь i18n, провайдеры (i18n, store, error boundary), guards шагов оформления
├── components/  ui — UI-примитивы, layout — шапка, подвал и каркас, checkout — формы и сводки оформления, AppLink
├── hooks/       useStore — доступ к RootStore
├── pages/       страницы приложения и тесты сценариев шагов
├── routes/      файловые маршруты TanStack Router с проверками доступа в beforeLoad
├── shared/      api (клиенты ky и DTO), lib (валидация, форматирование), assets, декораторы Storybook, утилиты тестов
└── store/       MobX-сторы: RootStore, AuthStore, DeliveryCalculatorStore
tests/           e2e-сценарии Playwright и setup unit-тестов Vitest
docker/          конфигурация Nginx для образа и скрипты проверки контейнера
```

- **Данные и логика** живут в MobX-сторах, страницы получают их через `useStore`.
- **Доступ к страницам** проверяется на уровне маршрутов: незавершённый шаг оформления перенаправляет на первый незаполненный шаг, неавторизованного пользователя — на вход.
- **Пользовательский текст** берётся только из словаря `src/app/i18n.ts`.

## Установка и запуск

Нужен Node.js 22 — на этой версии работают CI и Docker-образ.

```bash
npm ci
npm run dev
```

Приложение откроется на `http://localhost:5173`. Запросы к `/api` Vite проксирует на `https://juniorsbootcamp.ru`, переменные окружения не нужны.

## Команды

| Команда                   | Назначение                                                         |
| ------------------------- | ------------------------------------------------------------------ |
| `npm run dev`             | Сервер разработки Vite                                             |
| `npm run build`           | Проверка типов (`tsc -b`) и production-сборка в `dist`             |
| `npm run preview`         | Локальный просмотр production-сборки                               |
| `npm run lint`            | ESLint                                                             |
| `npm run lint:css`        | Stylelint для `src/**/*.css`                                       |
| `npm run format:check`    | Проверка форматирования Prettier                                   |
| `npm run format`          | Форматирование всех файлов Prettier                                |
| `npm test`                | Unit- и компонентные тесты Vitest в режиме наблюдения              |
| `npm test -- --run`       | Однократный прогон unit- и компонентных тестов                     |
| `npm run test:e2e`        | E2E-тесты Playwright (сервер разработки поднимается автоматически) |
| `npm run storybook`       | Storybook на `http://localhost:6006`                               |
| `npm run build-storybook` | Статическая сборка Storybook                                       |
| `npm run test-storybook`  | `@storybook/test-runner` против запущенного Storybook              |
| `npm run test:visual`     | Скриншотные тесты в Docker                                         |
| `npm run report`          | HTML-отчёт последнего прогона Vitest                               |

На Node 25 unit-тесты нужно запускать с `NODE_OPTIONS=--no-experimental-webstorage`: встроенный в Node `localStorage` перекрывает реализацию jsdom.

### Скриншотные тесты

Каждая story Storybook снимается в двух разрешениях и сравнивается с эталоном. Эталоны создаются и проверяются только в Docker, чтобы локальный результат совпадал с CI. Основная команда — `npm run test:visual`. Порядок обновления эталонов и разбор расхождений описаны в [docs/visual-tests.md](docs/visual-tests.md).

## Docker

```bash
docker build -t bootcamp-delivery:local .
docker run -d --name delivery -p 8080:8080 bootcamp-delivery:local
sh docker/wait-healthy.sh delivery 60
sh docker/smoke-test.sh http://127.0.0.1:8080
sh docker/smoke-test.sh http://127.0.0.1:8080 api-route
docker rm -f delivery
```

Приложение будет доступно на `http://localhost:8080`. Внутри образа Nginx раздаёт статику, возвращает `index.html` для маршрутов приложения и проксирует `/api/` на `https://juniorsbootcamp.ru`. Образ пока используется только для проверки в CI и локального запуска, production разворачивается без Docker. Подробности — в [docs/ci-cd.md](docs/ci-cd.md#docker-образ).

## CI/CD

- **Pull Request в `dev` или `main`** — линтеры, форматирование, unit-, компонентные и e2e-тесты, сборка, проверки Storybook, скриншотные тесты, сборка Docker-образа, ожидание `healthy` и проверки контейнера, в том числе маршрутизации `/api/`.
- **Push в `dev`** — сборка и копирование `dist` на dev-стенд https://dev.delivery.andreimushavets.tech.
- **Push в `main`** — сборка и копирование `dist` на production https://delivery.andreimushavets.tech.

Какие проверки блокируют merge, а какие нет, и чем текущий процесс отличается от целевого, описано в [docs/ci-cd.md](docs/ci-cd.md).

## Документация

- [docs/README.md](docs/README.md) — навигация по документации.
- [docs/bootcamp-delivery.md](docs/bootcamp-delivery.md) — учебный проект и исходный план.
- [docs/plan-and-results.md](docs/plan-and-results.md) — план и фактические результаты.
- [docs/ci-cd.md](docs/ci-cd.md) — CI, Docker и деплой.
- [docs/visual-tests.md](docs/visual-tests.md) — скриншотные тесты.

## Автор

Andrei Mushovets ([andrei-myshoves](https://github.com/andrei-myshoves)) — разработка приложения.

Исходный учебный проект и постановка задачи — [Junior Bootcamp](https://github.com/siberiacancode/juniors-bootcamp-portal), автор [Дмитрий Бабин](https://github.com/debabin).
