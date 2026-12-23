import { useMemo } from "react";
import { listRecordings, type Recording } from "./files";
import { recordingSupported } from "./native";
import { useRecorderStore } from "./recorder";

const NONE: Recording[] = [];

export function useRecordings(noteId: string | undefined): Recording[] {
  const revision = useRecorderStore((s) => s.revision);
  return useMemo(
    () => (noteId && recordingSupported ? listRecordings(noteId) : NONE),
    // revision은 파일이 바뀌었다는 신호다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [noteId, revision],
  );
}
