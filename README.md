# CampusPulse — Teacher & Student Attendance Management System

A full-stack, mobile-friendly Attendance Management System built with **React (Vite + Tailwind CSS + React Router)**, **Node.js + Express**, **MongoDB (Mongoose)**, **Recharts**, **jsPDF**, and **SheetJS (`xlsx`)**, featuring English, Urdu (RTL), and Pashto (RTL) localization and Light/Dark modes.

---

## Project Structure

```text
├── client/                  # React + Vite + Tailwind frontend (Vercel-ready)
├── server/                  # Express + Mongoose REST API (Render-ready)
├── server.ts                # Unified local/preview server bridging /server + /client on port 3000
├── .env.example             # Root environment variable template
└── package.json             # Root workspace scripts
```

---

## Environment Variables

### Backend (`/server/.env` or root `.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `MONGODB_URI` | MongoDB Atlas connection string | `mongodb+srv://user:pass@cluster.mongodb.net/campuspulse` |
| `JWT_SECRET` | Secret key for signing access tokens | *(32+ random characters)* |
| `JWT_REFRESH_SECRET` | Secret key for signing refresh cookies | *(32+ random characters)* |
| `CLIENT_URL` | Frontend origin allowed by CORS | `https://your-app.vercel.app` |
| `PORT` | Backend server port | `5000` (or `3000` in unified mode) |

### Frontend (`/client/.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Deployed backend API URL (leave empty for local Vite proxy) | `https://campuspulse-api.onrender.com` |

---

## Local Setup & Run Commands

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and add your MongoDB Atlas `MONGODB_URI`, `JWT_SECRET`, and `JWT_REFRESH_SECRET`.
3. **Seed sample data (1 admin, 3 teachers, 20 students, 2 classes):**
   ```bash
   npm run seed
   ```
4. **Run in development (unified port 3000):**
   ```bash
   npm run dev
   ```
5. **Type-check & production build:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Default Seeded Login Credentials

After running `npm run seed`:

| Role | Identifier (Email or Roll No) | Default Password |
| :--- | :--- | :--- |
| **Admin** | `admin@campuspulse.edu` | `Admin@123` |
| **Teacher** | `ayesha.khan@campuspulse.edu` | `Teacher@123` |
| **Teacher** | `bilal.ahmad@campuspulse.edu` | `Teacher@123` |
| **Teacher** | `sana.afridi@campuspulse.edu` | `Teacher@123` |
| **Student** | `BSSE-2026-001` *(or `student001@campuspulse.edu`)* | `Student@123` |

> **Security Tip:** Override default seed passwords with `SEED_ADMIN_PASSWORD`, `SEED_TEACHER_PASSWORD`, and `SEED_STUDENT_PASSWORD` before seeding in shared environments, or change passwords immediately from the dashboard.

---

## Deployment Guide

### 1. Database — MongoDB Atlas (Free Tier)
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and allow network access (`0.0.0.0/0` for Render dynamic IPs).
3. Copy your connection string (`mongodb+srv://...`) into `MONGODB_URI`.

### 2. Backend — Render (Web Service)
1. Connect your repository on [Render](https://render.com) and set **Root Directory** to `server`.
2. **Build Command:** `npm install && npm run build`
3. **Start Command:** `npm start`
4. Add environment variables in Render Dashboard:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your-atlas-uri>`
   - `JWT_SECRET=<random-64-char-hex>`
   - `JWT_REFRESH_SECRET=<random-64-char-hex>`
   - `CLIENT_URL=https://<your-vercel-domain>.vercel.app`
5. Run `npm run seed` once from the Render Shell (or locally pointing to the same `MONGODB_URI`).

### 3. Frontend — Vercel
1. Import the repository in [Vercel](https://vercel.com) and set **Root Directory** to `client`.
2. **Framework Preset:** `Vite`
3. **Build Command:** `npm run build`
4. **Output Directory:** `dist`
5. Add environment variable:
   - `VITE_API_URL=https://<your-render-service>.onrender.com`
6. Deploy — `client/vercel.json` handles React Router SPA rewrites automatically.
