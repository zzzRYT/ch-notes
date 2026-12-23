CREATE TABLE IF NOT EXISTS notes (
  id          TEXT PRIMARY KEY,
  title       TEXT,
  body_json   TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  cited_refs  TEXT NOT NULL DEFAULT '[]',
  sermon_date TEXT,
  preacher    TEXT,
  location    TEXT,
  scripture   TEXT,
  notebook    TEXT,
  tags        TEXT NOT NULL DEFAULT '[]'
);

CREATE INDEX IF NOT EXISTS idx_notes_created_at ON notes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notes_title ON notes(title);

CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
  id UNINDEXED,
  title,
  body_text,
  cited_refs,
  tokenize='unicode61'
);

CREATE TRIGGER IF NOT EXISTS notes_ai AFTER INSERT ON notes BEGIN
  INSERT INTO notes_fts(id, title, body_text, cited_refs)
  VALUES (new.id, COALESCE(new.title,''), '', new.cited_refs);
END;

CREATE TRIGGER IF NOT EXISTS notes_ad AFTER DELETE ON notes BEGIN
  DELETE FROM notes_fts WHERE id = old.id;
END;

-- body_text = '' 는 "아직 색인 안 됨" 표시다. 평문은 앱이 채우고, 본문이 바뀌면
-- 여기서 비운다. 트리거는 DB에 남으므로 이전 번들이 고친 노트도 다음 실행 때 재색인된다.
DROP TRIGGER IF EXISTS notes_au;
CREATE TRIGGER notes_au AFTER UPDATE ON notes BEGIN
  UPDATE notes_fts SET title = COALESCE(new.title,''), cited_refs = new.cited_refs,
    body_text = CASE WHEN new.body_json = old.body_json THEN body_text ELSE '' END
  WHERE id = new.id;
END;
