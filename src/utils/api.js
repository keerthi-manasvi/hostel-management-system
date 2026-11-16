// src/utils/api.js
export async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    // Throws the exact human-readable message from handleDatabaseError
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}