import { Directory, File, Paths } from "expo-file-system";
import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";
import { adtsToM4a } from "./adts-to-m4a";

// 파일 배치가 곧 녹음 목록이다(DB 없음):
//   documents/recordings/<noteId>/<recId>.m4a      끝난 녹음 (recId = 시작 시각 epoch ms)
//   documents/recordings/<noteId>/<recId>.pending  녹음 중 — 내용은 cache 안 임시 파일의 상대 경로
// iOS는 컨테이너 경로가 업데이트마다 바뀌므로 절대 URI를 저장하지 않는다.
const root = () => new Directory(Paths.document, "recordings");
const noteDir = (noteId: string) => new Directory(root(), noteId);

// 이전 설치본에는 이 모듈이 없다. 폴더가 다시 만들어질 수 있어 성공 여부를 캐시하지 않는다.
function excludeRecordingBackup(): void {
  if (Platform.OS !== "ios") return;
  const backup = requireOptionalNativeModule<{ exclude(): boolean }>("RecordingBackup");
  if (backup && !backup.exclude()) throw new Error("Recording backup exclusion failed");
}

export type Recording = { id: string; uri: string };

export function listRecordings(noteId: string): Recording[] {
  try {
    const dir = noteDir(noteId);
    if (!dir.exists) return [];
    return dir
      .list()
      .flatMap((f) => {
        const m = f instanceof File ? /^(\d+)\.(m4a|aac)$/.exec(f.name) : null;
        return m ? [{ id: m[1]!, uri: f.uri }] : [];
      })
      .sort((a, b) => Number(a.id) - Number(b.id));
  } catch (e) {
    console.warn("list recordings failed", e);
    return [];
  }
}

export function deleteRecording(noteId: string, recId: string): void {
  for (const ext of ["m4a", "aac"]) {
    const file = new File(noteDir(noteId), `${recId}.${ext}`);
    if (file.exists) file.delete();
  }
}

/** 녹음을 시작하기 전에 임시 파일 위치를 적어 둔다 — 앱이 죽어도 다음 실행에 거둔다. */
export function markPending(noteId: string, recId: string, tempUri: string): void {
  const dir = noteDir(noteId);
  dir.create({ intermediates: true, idempotent: true });
  excludeRecordingBackup();
  const marker = new File(dir, `${recId}.pending`);
  marker.create({ overwrite: true });
  marker.write(tempUri.split("/").slice(-2).join("/"));
}

const tempFile = async (marker: File) => new File(Paths.cache, ...(await marker.text()).split("/"));

/** 임시 파일을 문서 디렉터리의 녹음으로 옮긴다. 실패하면 marker가 남아 다음에 다시 한다. */
export async function finalizeRecording(noteId: string, recId: string): Promise<void> {
  const dir = noteDir(noteId);
  const marker = new File(dir, `${recId}.pending`);
  if (!marker.exists) return;
  const src = await tempFile(marker);
  if (src.exists) {
    const bytes = await src.bytes();
    const m4a = bytes.length ? adtsToM4a(bytes) : null;
    excludeRecordingBackup();
    if (m4a) {
      // 다 쓴 다음에 이름을 붙인다 — 쓰다 죽은 반쪽 파일이 목록에 뜨지 않게.
      const part = new File(dir, `${recId}.part`);
      part.create({ overwrite: true });
      part.write(m4a);
      const done = new File(dir, `${recId}.m4a`);
      if (done.exists) done.delete();
      part.move(done);
      src.delete();
    } else if (bytes.length) {
      // 모르는 형식이면 원본이라도 남긴다.
      src.move(new File(dir, `${recId}.aac`));
    } else {
      src.delete();
    }
  }
  marker.delete();
}

/**
 * 앱 시작 때: 중단된 녹음을 거두고, 노트가 없어진 녹음을 지운다.
 * 삭제 직후가 아니라 여기서 지우는 이유 — "실행 취소"가 노트를 되살릴 수 있다.
 * 조회가 실패하면 지우지 않는다.
 */
export async function recoverRecordings(
  noteExists: (noteId: string) => Promise<boolean>,
  isActive: (recId: string) => boolean,
): Promise<void> {
  const base = root();
  if (!base.exists) return;
  excludeRecordingBackup();
  for (const dir of base.list()) {
    if (!(dir instanceof Directory)) continue;
    const noteId = dir.name.replace(/\/$/, "");
    try {
      const pending = dir
        .list()
        .flatMap((f) => (f instanceof File && f.name.endsWith(".pending") ? [f] : []));
      if (pending.some((f) => isActive(f.name.slice(0, -".pending".length)))) continue;
      if (await noteExists(noteId)) {
        for (const f of pending) await finalizeRecording(noteId, f.name.slice(0, -".pending".length));
      } else {
        for (const f of pending) {
          const temp = await tempFile(f);
          if (temp.exists) temp.delete();
        }
        dir.delete();
      }
    } catch (e) {
      console.warn("recover recordings failed", noteId, e);
    }
  }
}
