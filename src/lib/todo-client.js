import { authedFetch } from "@/lib/auth-client";
import { createJsonArrayCache } from "@/lib/local-cache";

const todosCache = createJsonArrayCache({
  webKey: "aura_cached_todos_v1",
  fileName: "aura-todos-cache.json",
});

export const getCachedTodos = todosCache.read;
export const saveCachedTodos = todosCache.write;
export const clearCachedTodos = todosCache.clear;

async function syncTodosRequest(url, options) {
  const data = await authedFetch(url, options);
  const todos = Array.isArray(data.todos) ? data.todos : [];
  await todosCache.write(todos);
  return todos;
}

export function loadUserTodos() {
  return syncTodosRequest("/api/todos", { method: "GET" });
}

export function addUserTodo(text) {
  return syncTodosRequest("/api/todos", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export function toggleUserTodo(todoId, done) {
  return syncTodosRequest("/api/todos", {
    method: "PATCH",
    body: JSON.stringify({ todoId, done }),
  });
}

export function deleteUserTodo(todoId) {
  return syncTodosRequest(
    `/api/todos?todoId=${encodeURIComponent(todoId)}`,
    { method: "DELETE" },
  );
}
