import { useEffect, useMemo, useState } from "react";
import { api } from "./api";

const EMPTY_FORM = {
  title: "",
  description: "",
  category: "Engineering",
  priority: "normal",
  status: "backlog",
};

const STATUS_LABELS = {
  backlog: "Backlog",
  in_progress: "In Progress",
  done: "Done",
};

const formatDate = (iso) => {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
};

export default function App() {
  const [items, setItems] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [storageDriver, setStorageDriver] = useState("connecting");
  const [toast, setToast] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("release_ledger_theme") || "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("release_ledger_theme", theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const showToast = (message, tone = "ok") => {
    setToast({ message, tone });
    window.clearTimeout(window.__rlToast);
    window.__rlToast = window.setTimeout(() => setToast(null), 2800);
  };

  const loadItems = async () => {
    setLoading(true);
    try {
      const [health, filteredRes, fullRes] = await Promise.all([
        api.health(),
        api.list({ status: statusFilter, search }),
        api.list({ status: "all", search: "" }),
      ]);
      setStorageDriver(health.storage);
      setItems(filteredRes.items);
      setAllItems(fullRes.items);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, [statusFilter, search]);

  const stats = useMemo(() => {
    const counts = { total: allItems.length, backlog: 0, in_progress: 0, done: 0 };
    for (const item of allItems) {
      if (counts[item.status] !== undefined) counts[item.status] += 1;
    }
    return counts;
  }, [allItems]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (editingId) {
        await api.update(editingId, form);
        showToast("Work item updated.");
      } else {
        await api.create(form);
        showToast("New work item added.");
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadItems();
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      description: item.description || "",
      category: item.category,
      priority: item.priority,
      status: item.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (item) => {
    try {
      await api.remove(item.id);
      showToast(`Deleted "${item.title.slice(0, 28)}".`);
      if (editingId === item.id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
      await loadItems();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const cycleStatus = async (item) => {
    const order = ["backlog", "in_progress", "done"];
    const next = order[(order.indexOf(item.status) + 1) % order.length];
    try {
      await api.update(item.id, { status: next });
      showToast(`Moved to ${STATUS_LABELS[next]}.`);
      await loadItems();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  return (
    <div className="shell">
      <header className="topbar">
        <div className="container topbar-row">
          <div className="brand">
            <span className="logo-mark" aria-hidden="true">RL</span>
            <div>
              <p className="kicker">Codveda &bull; Level 3 Task 1</p>
              <h1>Release Ledger</h1>
            </div>
          </div>

          <div className="header-actions">
            <span className="storage-pill">
              <span className="dot" />
              {storageDriver}
            </span>
            <button
              type="button"
              className="theme-btn"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              aria-label="Toggle color theme"
            >
              {theme === "light" ? "Dark" : "Light"}
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        <section className="stats-row" aria-label="Workspace summary">
          <div className="stat-card">
            <span className="stat-label">Total Items</span>
            <strong className="stat-value">{stats.total}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Backlog</span>
            <strong className="stat-value">{stats.backlog}</strong>
          </div>
          <div className="stat-card accent">
            <span className="stat-label">In Progress</span>
            <strong className="stat-value">{stats.in_progress}</strong>
          </div>
          <div className="stat-card done">
            <span className="stat-label">Done</span>
            <strong className="stat-value">{stats.done}</strong>
          </div>
        </section>

        <div className="layout">
          <section className="card composer-card">
            <div className="card-head">
              <h2>{editingId ? "Edit Work Item" : "Create Work Item"}</h2>
              {editingId && (
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="form-grid">
              <div className="field">
                <label htmlFor="title-input">Title</label>
                <input
                  id="title-input"
                  type="text"
                  placeholder="e.g., Implement JWT refresh flow"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  minLength={3}
                  maxLength={140}
                />
              </div>

              <div className="field">
                <label htmlFor="desc-input">Notes / Acceptance Criteria</label>
                <textarea
                  id="desc-input"
                  rows="3"
                  placeholder="Short context for reviewers or sprint handoff..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="row-3">
                <div className="field">
                  <label htmlFor="cat-select">Category</label>
                  <select
                    id="cat-select"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    <option>Engineering</option>
                    <option>Backend</option>
                    <option>Frontend</option>
                    <option>Database</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="prio-select">Priority</label>
                  <select
                    id="prio-select"
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="status-select">Status</label>
                  <select
                    id="status-select"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="backlog">Backlog</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>
              </div>

              <button type="submit" className="btn primary full" disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : editingId
                  ? "Save Changes"
                  : "Add to Ledger"}
              </button>
            </form>

            {error && <p className="inline-error">{error}</p>}
          </section>

          <section className="card board-card">
            <div className="toolbar">
              <div className="tabs" role="group" aria-label="Status filter">
                {["all", "backlog", "in_progress", "done"].map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={statusFilter === key ? "is-active" : ""}
                    onClick={() => setStatusFilter(key)}
                  >
                    {key === "all" ? "All" : STATUS_LABELS[key]}
                  </button>
                ))}
              </div>

              <input
                type="search"
                className="search-input"
                placeholder="Search title or notes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {loading ? (
              <div className="empty-box">Syncing records...</div>
            ) : items.length === 0 ? (
              <div className="empty-box">
                <p>No work items match this view.</p>
                <span>Create a new item on the left or clear your search filter.</span>
              </div>
            ) : (
              <ul className="item-list">
                {items.map((item) => (
                  <li key={item.id} className={`item-card prio-${item.priority}`}>
                    <div className="item-meta">
                      <span className={`badge ${item.priority}`}>{item.priority}</span>
                      <span className="badge neutral">{item.category}</span>
                      <span className="date-tag">{formatDate(item.updatedAt)}</span>
                      <button
                        type="button"
                        className={`status-chip st-${item.status}`}
                        onClick={() => cycleStatus(item)}
                        title="Click to cycle status"
                      >
                        {STATUS_LABELS[item.status]}
                      </button>
                    </div>

                    <h3>{item.title}</h3>
                    {item.description && <p className="desc">{item.description}</p>}

                    <div className="actions">
                      <button type="button" className="btn outline" onClick={() => startEdit(item)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn danger"
                        onClick={() => handleDelete(item)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>

      {toast && (
        <div className={`toast ${toast.tone}`} role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </div>
  );
}