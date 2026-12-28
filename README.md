# Level 3, Task 1 — Build a Full-Stack CRUD Application

**Program:** Codveda Technologies — Web Development Internship (Level 3: Advanced)  
**Author:** Kirambage Malindu Vikash Indumina  
**Folder:** `level-3-task-01-fullstack-crud/`

## Overview

**Release Ledger** is a full-stack work-item tracker built with a **Node.js + Express** REST API, **PostgreSQL** support (with automatic `data/items.json` fallback when `DATABASE_URL` is not configured), and a **React + Vite** client.

## Key Features

- **REST CRUD API:** Endpoints for `/api/health`, `/api/items` (`GET`, `POST`), and `/api/items/:id` (`PUT`, `DELETE`) with payload validation and proper HTTP status codes.
- **Database Flexibility:** Uses PostgreSQL (`pg`) when `DATABASE_URL` is provided, and falls back to file-based JSON storage for zero-friction local demos.
- **Editorial SaaS UI:** Live KPI counters (`Total`, `Backlog`, `In Progress`, `Done`), status tabs, keyword search, one-click status cycling, toast feedback, and `localStorage`-persisted Light/Dark themes.

## Project Structure

```text
level-3-task-01-fullstack-crud/
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── schema.sql
│   └── src/
│       ├── db.js
│       └── server.js
└── client/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── api.js
        ├── styles.css
        └── App.jsx
