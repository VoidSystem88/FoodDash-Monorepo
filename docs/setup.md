# Setup & Deployment Guide

## Requirements

- PHP >= 8.2
- Composer
- Node.js >= 18
- MySQL / MariaDB (or SQLite for local testing)
- OpenSSL (for WebPush VAPID keys)

---

## Local Installation

### 1. Configure `backend/`

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan webpush:vapid
```

Update `backend/.env` with your database, mail, Reverb, VAPID, and optional Repohive AI Gateway settings, then run migrations and seeders:

```bash
php artisan migrate --seed
php artisan storage:link
```

### 2. Configure `frontend/`

```bash
cd frontend
npm install
npm run build
```

---

## Running Locally

### Option A: Single-Command Dev Runner (Recommended)

From `backend/`, run:

```bash
composer run dev
```

This starts `php artisan serve`, `php artisan queue:listen`, `php artisan pail`, and `npm --prefix ../frontend run dev` together.

In a separate terminal, start Reverb:

```bash
cd backend
php artisan reverb:start --debug
```

### Option B: Separate Terminals

1. **Laravel server:** `cd backend && php artisan serve`
2. **Reverb WebSockets:** `cd backend && php artisan reverb:start --debug`
3. **Queue worker:** `cd backend && php artisan queue:work`
4. **Vite dev server:** `cd frontend && npm run dev`

---

## Scheduled Tasks

Run the Laravel scheduler in production (auto-toggles restaurant open/close schedules every minute):

```bash
cd backend && php artisan schedule:run
```

---

## Testing

```bash
cd backend
composer run test
```

---

## Apache / Shared Hosting Deployment

The root `.htaccess` forwards incoming web requests directly to `backend/public/` while blocking public access to `frontend/`, `docs/`, `backend/app/`, `backend/config/`, `backend/storage/`, and `.env` files.

Before deploying:

1. Run `composer install --no-dev --optimize-autoloader` inside `backend/`.
2. Run `npm ci && npm run build` inside `frontend/` so `backend/public/build/` is generated.
3. Ensure `mod_rewrite` is enabled in Apache.
