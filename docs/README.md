# Delivery

Сервис расчёта и отслеживания доставки посылок.

## Tech Stack

### Core

- React 19
- TypeScript
- Vite

### State Management

- MobX

### Routing

- TanStack Router

### HTTP Client

- ky — `apiClientV1` and `authorizedApiClientV1` in `src/shared/api/ky/instance.ts`

### Internationalization

- react-intl (FormatJS), dictionary in `src/app/i18n.ts`

### UI

- Tailwind CSS
- shadcn/ui
- Radix UI

### Quality

- ESLint
- Stylelint
- Prettier

### Testing

- Vitest + React Testing Library — unit and component tests
- Playwright — e2e tests in `tests/`
- Storybook — screenshot tests in Docker, see the [root README](../README.md)

### CI/CD

- GitHub Actions
- Nginx
- Let's Encrypt SSL

---

### Development

https://dev.delivery.andreimushavets.tech

### Production

https://delivery.andreimushavets.tech

---

## Git Flow

The project uses the following branching strategy:

```text
feature/*
    ↓
dev
    ↓
main
```

### Development Process

1. Create feature branch from `dev`
2. Implement changes
3. Open Pull Request into `dev`
4. CI checks must pass
5. Merge into `dev`
6. Open Pull Request from `dev` into `main`
7. Automatic deployment to production

---

## Available Scripts

Install dependencies:

```bash
npm install
```

Run development server:

```bash
npm run dev
```

Run linting:

```bash
npm run lint
```

```bash
npm run format
```

Run formatting check:

```bash
npm run format:check
```

Run unit and component tests (Vitest in watch mode):

```bash
npm run test
```

Run them once:

```bash
npm run test -- --run
```

Run e2e tests (Playwright):

```bash
npm run test:e2e
```

Run screenshot tests in Docker (see the [root README](../README.md)):

```bash
npm run test:visual
```

Start Storybook:

```bash
npm run storybook
```

Build Storybook:

```bash
npm run build-storybook
```

Create production build:

```bash
npm run build
```

Preview production build:

```bash
npm run preview
```

---

## Deployment

### DEV

Every push to the `dev` branch triggers:

- Build application
- Deploy to DEV environment

### PROD

Every push to the `main` branch triggers:

- Build application
- Deploy to Production environment

Deployment is performed automatically using GitHub Actions.

---

## Features

### Implemented

- Delivery cost calculation
- Package size selection
- Shipping method selection
- Multi-step order form
- Payment and order creation
- Sign-in with a one-time code
- User profile

### Not yet implemented

- Parcel tracking
- Order history, order details and cancellation
- Multi-language support (only the `ru` locale exists)

---

## Author

Andrei Mushovets

Junior Frontend Developer
