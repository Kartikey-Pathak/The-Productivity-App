import { authedFetch } from "@/lib/auth-client";
import { createJsonArrayCache } from "@/lib/local-cache";

const notesCache = createJsonArrayCache({
  webKey: "aura_cached_notes_v1",
  fileName: "aura-notes-cache.json",
});

export const getCachedNotes = notesCache.read;
export const saveCachedNotes = notesCache.write;
export const clearCachedNotes = notesCache.clear;

async function syncNotesRequest(url, options) {
  const data = await authedFetch(url, options);
  const notes = Array.isArray(data.notes) ? data.notes : [];
  await notesCache.write(notes);
  return notes;
}

export function loadUserNotes() {
  return syncNotesRequest("/api/notes", { method: "GET" });
}

export function addUserNote({ title, body }) {
  return syncNotesRequest("/api/notes", {
    method: "POST",
    body: JSON.stringify({ title, body }),
  });
}

export function deleteUserNote(noteId) {
  return syncNotesRequest(
    `/api/notes?noteId=${encodeURIComponent(noteId)}`,
    { method: "DELETE" },
  );
}
