import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../data");
const DATA_FILE = path.join(DATA_DIR, "items.json");

const hasPostgres = Boolean(process.env.DATABASE_URL?.trim());
let pool = null;

export async function initDb() {
  if (hasPostgres) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    await pool.query(`
      CREATE TABLE IF NOT EXISTS work_items (
        id UUID PRIMARY KEY,
        title VARCHAR(140) NOT NULL,
        description TEXT DEFAULT '',
        category VARCHAR(40) NOT NULL DEFAULT 'Engineering',
        priority VARCHAR(16) NOT NULL DEFAULT 'normal',
        status VARCHAR(20) NOT NULL DEFAULT 'backlog',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    return { driver: "postgresql" };
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    const seed = [
      {
        id: crypto.randomUUID(),
        title: "API rate-limiting policy for public endpoints",
        description: "Define sliding window thresholds and 429 retry headers before v1 release.",
        category: "Backend",
        priority: "high",
        status: "in_progress",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: crypto.randomUUID(),
        title: "Audit form contrast and focus rings on mobile",
        description: "Verify keyboard navigation across dialogs and compact viewports.",
        category: "Frontend",
        priority: "normal",
        status: "backlog",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];
    await fs.writeFile(DATA_FILE, JSON.stringify(seed, null, 2));
  }
  return { driver: "json-file" };
}

const mapRow = (r) => ({
  id: r.id,
  title: r.title,
  description: r.description,
  category: r.category,
  priority: r.priority,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

async function readFileItems() {
  const raw = await fs.readFile(DATA_FILE, "utf8");
  return JSON.parse(raw);
}

async function writeFileItems(items) {
  await fs.writeFile(DATA_FILE, JSON.stringify(items, null, 2));
}

export async function listItems({ status, search }) {
  if (pool) {
    const clauses = [];
    const params = [];
    if (status && status !== "all") {
      params.push(status);
      clauses.push(`status = $${params.length}`);
    }
    if (search?.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      clauses.push(`(LOWER(title) LIKE $${params.length} OR LOWER(description) LIKE $${params.length})`);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const { rows } = await pool.query(
      `SELECT * FROM work_items ${where} ORDER BY updated_at DESC`,
      params
    );
    return rows.map(mapRow);
  }

  let items = await readFileItems();
  if (status && status !== "all") {
    items = items.filter((item) => item.status === status);
  }
  if (search?.trim()) {
    const q = search.trim().toLowerCase();
    items = items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function createItem(payload) {
  const now = new Date().toISOString();
  const item = {
    id: crypto.randomUUID(),
    title: payload.title,
    description: payload.description || "",
    category: payload.category || "Engineering",
    priority: payload.priority || "normal",
    status: payload.status || "backlog",
    createdAt: now,
    updatedAt: now,
  };

  if (pool) {
    const { rows } = await pool.query(
      `INSERT INTO work_items (id, title, description, category, priority, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [item.id, item.title, item.description, item.category, item.priority, item.status, now, now]
    );
    return mapRow(rows[0]);
  }

  const items = await readFileItems();
  items.unshift(item);
  await writeFileItems(items);
  return item;
}

export async function updateItem(id, payload) {
  const now = new Date().toISOString();
  if (pool) {
    const { rows } = await pool.query(
      `UPDATE work_items
       SET title = COALESCE($2, title),
           description = COALESCE($3, description),
           category = COALESCE($4, category),
           priority = COALESCE($5, priority),
           status = COALESCE($6, status),
           updated_at = $7
       WHERE id = $1
       RETURNING *`,
      [
        id,
        payload.title ?? null,
        payload.description ?? null,
        payload.category ?? null,
        payload.priority ?? null,
        payload.status ?? null,
        now,
      ]
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  const items = await readFileItems();
  const idx = items.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  items[idx] = { ...items[idx], ...payload, updatedAt: now };
  await writeFileItems(items);
  return items[idx];
}

export async function deleteItem(id) {
  if (pool) {
    const { rowCount } = await pool.query("DELETE FROM work_items WHERE id = $1", [id]);
    return rowCount > 0;
  }

  const items = await readFileItems();
  const next = items.filter((i) => i.id !== id);
  if (next.length === items.length) return false;
  await writeFileItems(next);
  return true;
}