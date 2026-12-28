const jsonRequest = async (url, options = {}) => {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
};

export const api = {
  health: () => jsonRequest("/api/health"),
  list: ({ status, search }) => {
    const params = new URLSearchParams();
    if (status && status !== "all") params.set("status", status);
    if (search?.trim()) params.set("search", search.trim());
    const qs = params.toString();
    return jsonRequest(`/api/items${qs ? `?${qs}` : ""}`);
  },
  create: (payload) =>
    jsonRequest("/api/items", { method: "POST", body: JSON.stringify(payload) }),
  update: (id, payload) =>
    jsonRequest(`/api/items/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  remove: (id) => jsonRequest(`/api/items/${id}`, { method: "DELETE" }),
};