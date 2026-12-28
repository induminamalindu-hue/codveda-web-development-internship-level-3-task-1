import "dotenv/config";
import express from "express";
import cors from "cors";
import { createItem, deleteItem, initDb, listItems, updateItem } from "./db.js";

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const ALLOWED_PRIORITIES = new Set(["low", "normal", "high"]);
const ALLOWED_STATUSES = new Set(["backlog", "in_progress", "done"]);

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "*" }));
app.use(express.json({ limit: "256kb" }));

const validatePayload = (body, partial = false) => {
  const clean = {};
  if (!partial || body.title !== undefined) {
    const title = String(body.title ?? "").trim();
    if (title.length < 3 || title.length > 140) {
      return { error: "Title must be between 3 and 140 characters." };
    }
    clean.title = title;
  }
  if (body.description !== undefined) {
    clean.description = String(body.description).trim().slice(0, 1000);
  }
  if (body.category !== undefined) {
    clean.category = String(body.category).trim().slice(0, 40) || "Engineering";
  }
  if (body.priority !== undefined) {
    if (!ALLOWED_PRIORITIES.has(body.priority)) {
      return { error: "Invalid priority value." };
    }
    clean.priority = body.priority;
  }
  if (body.status !== undefined) {
    if (!ALLOWED_STATUSES.has(body.status)) {
      return { error: "Invalid status value." };
    }
    clean.status = body.status;
  }
  return { data: clean };
};

let dbInfo = { driver: "initializing" };

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, storage: dbInfo.driver });
});

app.get("/api/items", async (req, res, next) => {
  try {
    const items = await listItems({
      status: req.query.status,
      search: req.query.search,
    });
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

app.post("/api/items", async (req, res, next) => {
  try {
    const { data, error } = validatePayload(req.body, false);
    if (error) return res.status(400).json({ error });
    const created = await createItem(data);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

app.put("/api/items/:id", async (req, res, next) => {
  try {
    const { data, error } = validatePayload(req.body, true);
    if (error) return res.status(400).json({ error });
    const updated = await updateItem(req.params.id, data);
    if (!updated) return res.status(404).json({ error: "Item not found." });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/items/:id", async (req, res, next) => {
  try {
    const deleted = await deleteItem(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Item not found." });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});

initDb()
  .then((info) => {
    dbInfo = info;
    app.listen(PORT, () => {
      console.log(`API running on http://localhost:${PORT} (storage: ${info.driver})`);
    });
  })
  .catch((err) => {
    console.error("Database initialization failed:", err);
    process.exit(1);
  });