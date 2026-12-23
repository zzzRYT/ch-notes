import React, { useState } from "react";
import { KeyboardAvoidingView, TextInput } from "react-native";
import { act, create } from "react-test-renderer";
import { NoteLabels } from "../NoteLabels";

jest.mock("uniwind", () => ({ Uniwind: { setTheme: jest.fn(), updateCSSVariables: jest.fn() } }));

const changes = { notebook: null as string | null, tags: [] as string[] };

function Harness() {
  const [notebook, setNotebook] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  Object.assign(changes, { notebook, tags });
  return (
    <NoteLabels
      notebook={notebook}
      tags={tags}
      listNotebooks={async () => [{ name: "주일", count: 1 }]}
      listTags={async () => [{ name: "감사", count: 2 }]}
      onChangeNotebook={setNotebook}
      onChangeTags={setTags}
    />
  );
}

test("있는 이름을 고르거나 새로 적고, 추가를 안 눌러도 완료 때 담긴다", async () => {
  let tree!: ReturnType<typeof create>;
  act(() => { tree = create(<Harness />); });
  const press = (label: string) => act(async () => {
    tree.root.findAllByProps({ accessibilityLabel: label })[0]!.props.onPress();
  });
  const type = (text: string) => act(() => {
    tree.root.findByType(TextInput).props.onChangeText(text);
  });

  await press("노트북 고르기");
  await press("주일");
  expect(changes.notebook).toBe("주일");
  await press("노트북 고르기");
  await press("노트북 없음");
  expect(changes.notebook).toBeNull();

  await press("태그 고르기");
  await press("감사");
  type("  새벽   기도 ");
  await press("추가");
  expect(changes.tags).toEqual(["감사", "새벽 기도"]);
  await press("감사");
  type("찬양");
  await press("완료");
  expect(changes.tags).toEqual(["새벽 기도", "찬양"]);
});

test("선택 창은 키보드를 피해 줄어드는 영역 안에 있다", async () => {
  let tree!: ReturnType<typeof create>;
  act(() => { tree = create(<Harness />); });
  await act(async () => {
    tree.root.findAllByProps({ accessibilityLabel: "태그 고르기" })[0]!.props.onPress();
  });
  const area = tree.root.findByType(KeyboardAvoidingView);
  expect(area.findAllByProps({ accessibilityLabel: "완료" }).length).toBeGreaterThan(0);
});
