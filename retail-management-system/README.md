# AuraRetail - Smart Retail Data Management System

A premium, role-based Retail Data Management System built with React, Vite, Node.js, Express, Tailwind CSS, and SQLite. It features strict server-side role-based access control (RBAC), multi-branch store operations, audible Web Speech & Web Audio low-stock voice alerts, live product depletion tracking, sales graphing, and staff access control.

---

## 🔑 Demo Access Logins

| Role | Email / Username | Password | Privileges & UI |
| :--- | :--- | :--- | :--- |
| **Owner** | `owner@shop.com` | `Owner@123` | Full dashboard, multi-branch store switcher & creator, audible voice stock alerts (current branch & all branches), inventory costs/selling, margins/profit chart, notification center, worker accounts creation with branch assignment & deletion, shop/branch settings config. |
| **Worker** | `worker` | `Worker@123` | Restrained dashboard, record sales form, list of today's personal sales logs for their assigned branch. **Zero pricing/cost/profit details.** |

---

## 🛠️ Tech Stack & Architecture Highlights

- **Frontend**: React + Vite + Tailwind CSS + Lucide React.
  - Highly responsive and interactive dark-themed layout.
  - **Voice Stock Alert System**: Uses browser's native Web Speech API (`SpeechSynthesis`) with high-clarity natural voices and dual-tone Web Audio API chimes (A5 -> E6) to announce low-stock warnings with product names, remaining quantities, and branch locations. Includes live animated soundwave equalizer, auto-announce toggle, mute/unmute, and individual item speech buttons.
  - **Multi-Branch Management**: Header branch dropdown switcher, branch overview cards, cross-branch alert aggregation, and new branch creation modal.
  - Fully dynamic chart reports with `Recharts`.
  - Client-side navigation guards using `ProtectedRoute` checks.
- **Backend**: Node.js + Express.
  - Hashed user credentials using `bcryptjs` (no plain text).
  - Secure stateful JWT stored inside `httpOnly` cookies.
  - Multi-branch API endpoints (`/api/branches`) for branch switching, creation, and cross-branch stock alert monitoring.
- **Database**: SQLite using the built-in, native `node:sqlite` (`DatabaseSync`) module.
  - Run completely serverless without requiring database setup or compilers.
  - **Worker Credentials & History Deletion**: When an owner deletes a worker account, they are instantly booted off the system (active session is invalidated immediately). Their past transactions are securely retained using an `ON DELETE SET NULL` database constraint to keep sales statistics clean and accurate.

---

## 🚀 Getting Started

Follow these steps to run both the backend server and frontend client locally:

### 1. Prerequisite
Ensure you have **Node.js v22.5.0+** or **Node.js v24+** installed. (We utilize the built-in, native compilation-free `node:sqlite` module, which avoids C++ dependency compiler problems on Windows).

### 2. Install Server Dependencies & Seed Database
Open a terminal in the project directory:

```bash
# Navigate to the server folder
cd server

# Install Express, JWT, Bcrypt, and other modules
npm install

# Run database setup schema and insert seed records
npm run db:init
```

This generates the SQLite file `server/db/retail.db` and populates it with:
- 1 Owner user
- 1 Worker user
- 10 sample products (including 3 that are already low in stock to immediately verify the notifications alert system)
- 1 Shop details row

### 3. Start the Backend Server
From the `server` directory, run:

```bash
# Starts Node backend at http://localhost:5000
npm start
```

### 4. Install Client Dependencies & Run Dev Server
Open a **second** terminal window in the project root:

```bash
# Navigate to the client folder
cd client

# Install frontend UI dependencies
npm install

# Start Vite React server (maps reverse-proxy /api requests to backend)
npm run dev
```

The Vite frontend server will boot up, typically at `http://localhost:5173`. Open this URL in your web browser to test!
