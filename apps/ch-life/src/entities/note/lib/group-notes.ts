import type { NoteSort } from "../model/note-repo";
import type { Note } from "../model/types";
import { stripInlineMarks } from "./inline-marks";

const DOW = ["주일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

export type NoteGroup<T extends Note = Note> = {
  key: string;
  date: string;
  dow: string;
  notes: T[];
};

function dayKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${m}월 ${day}일`;
}

function formatDow(ts: number): string {
  const d = new Date(ts);
  return DOW[d.getDay()] ?? "";
}

export function groupNotesByDay<T extends Note>(
  notes: readonly T[],
  sortBy: NoteSort = "createdAt",
): readonly NoteGroup<T>[] {
  const buckets = new Map<string, T[]>();
  for (const n of notes) {
    const k = dayKey(n[sortBy]);
    const arr = buckets.get(k);
    if (arr) arr.push(n);
    else buckets.set(k, [n]);
  }
  const groups: NoteGroup<T>[] = [];
  for (const [key, items] of buckets.entries()) {
    items.sort((a, b) => b[sortBy] - a[sortBy]);
    const head = items[0]!;
    groups.push({
      key,
      date: formatDate(head[sortBy]),
      dow: formatDow(head[sortBy]),
      notes: items,
    });
  }
  groups.sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  return groups;
}

export function formatTime(ts: number): string {
  const d = new Date(ts);
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

export function notePreview(note: Note, max: number = 120): string {
  for (const block of note.body) {
    // Scripture quotes carry verse data, not a plain text field — skip them and
    // preview the first non-empty authored text block instead.
    if (block.type === "quote") continue;
    const t = stripInlineMarks(block.text).trim();
    if (t.length === 0) continue;
    const flat = t.replace(/\s+/g, " ");
    return flat.length > max ? `${flat.slice(0, max)}…` : flat;
  }
  return "";
}

export function noteTitleOrFallback(note: Note): string {
  const t = note.title?.trim();
  if (t) return t;
  return notePreview(note, 40) || "(빈 노트)";
}
