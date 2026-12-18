# TECHFOOD — Smart Food Discovery & Surplus Food Redistribution Platform

**TECHFOOD** unites **FreshRoute** (mood-, craving-, wellness-, and home-food discovery) with **FoodBridge** (expiry-aware surplus food redistribution connecting hotels, restaurants, bakeries, and grocers with verified NGOs).

## Core Features

### Customer / Diner Module
- **Mood Selection**: Happy, Sad, Stressed, Excited
- **Craving & Care Selection**: Periods Care, Wellness, Comfort, Home Food, Spicy, Sweet, Salty, Healthy
- **Restaurant Finder & Home Food Kitchens**: Search by dish, cuisine, area, or Home Kitchens only
- **Food Details**: Price, ratings, calories, prep time, wellness notes, and full ingredients list
- **Favorites & Profile**: Save favourite dishes and restaurants, update dietary preferences and account details

### Restaurant / Food Donor Module
- **Donor Dashboard**: Live KPIs, CO₂ savings, category & day-of-week analytics
- **Add Surplus Food**: Quick expiry/pickup presets and real-time NGO notifications
- **Food Management**: Edit quantities or cancel active surplus batches
- **Donation Requests & Pickup Management**: Track NGO claims and confirm handover completion
- **Donation History**: Full record of completed surplus rescues

### NGO Module
- **Expiry-Aware Priority Matching**: Automatic 0–100 ranking by **Expiry Urgency (50)**, **Travel Distance & Feasibility (30)**, and **NGO Demand & Capacity Fit (20)** — filtering out batches unreachable before expiry
- **Request & Schedule Pickup**: Schedule collection within the donor's pickup window
- **Pickup Tracking & History**: Visual 3-step live tracker (`Claimed` → `Picked Up` → `Confirmed`)

### Admin Module
- **Admin Dashboard**: Platform-wide user, donor, NGO, rescue, and discovery metrics
- **User Management**: Filter by role and activate/suspend accounts
- **Restaurant Management**: Verify/revoke food donors and add discovery restaurants
- **NGO Management**: Approve or revoke NGO verification
- **Food Management**: Monitor all surplus listings platform-wide
- **Impact & Waste-Reduction Reports**: Exportable CSV & printable reports

## Tech Stack
- **Frontend**: React 19, Vite, custom editorial CSS design system
- **Backend**: Node.js, Express 5, PostgreSQL (`pg`), JWT (`jsonwebtoken`), `bcryptjs`, `node-cron`

## Running Locally

### 1. Backend
```bash
cd server
cp .env.example .env
# Edit .env with your PostgreSQL credentials
npm install
node index.js
```
The server automatically applies idempotent schema migrations and seed data on startup (`server/migrate.js`) and runs on `http://localhost:5000`.

### 2. Frontend
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173`.

## Demo Accounts (Password: `demo1234`)
- **Diner**: `diner@techfood.app`
- **Donor**: `donor@techfood.app`
- **Verified NGO**: `ngo@techfood.app`
- **Admin**: `admin@techfood.app`
