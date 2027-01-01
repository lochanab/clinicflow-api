# ClinicFlow API

Live API: https://clinicflow-api-production-3f135788.up.railway.app

Backend API for a clinic appointment booking demo.

## Stack
- Node.js + TypeScript + Express
- PostgreSQL (Neon)
- JWT auth + bcrypt password hashing

## Endpoints
- `GET /health`
- `GET /api/services`
- `POST /api/bookings`
- `POST /api/admin/login`
- `GET /api/admin/bookings` (auth required)
- `PATCH /api/admin/bookings/:id/status` (auth required)

## Local setup
1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `JWT_SECRET`.
2. `npm install`
3. `npm run setup`
4. `npm run dev`