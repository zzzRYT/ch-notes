import { formatTime, noteTitleOrFallback, type Note, type NoteSort } from "@/entities/note";

export type FormattedCard = {
  title: string;
  timeLabel: string;
  preacher: string | null;
  scripture: string | null;
};

export function formatNoteCard(note: Note, sortBy: NoteSort = "createdAt"): FormattedCard {
  return {
    title: noteTitleOrFallback(note),
    timeLabel: formatTime(note[sortBy]),
    preacher: note.preacher?.trim() || null,
    scripture: note.scripture?.trim() || null,
  };
}
