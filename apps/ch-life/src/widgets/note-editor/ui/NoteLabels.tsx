import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { normalizeLabel, normalizeTags, type LabelCount } from "@/entities/note";
import { Button, SettingRow } from "@/shared/ui";

export type NoteLabelsProps = {
  notebook: string | null;
  tags: string[];
  listNotebooks: () => Promise<LabelCount[]>;
  listTags: () => Promise<LabelCount[]>;
  onChangeNotebook: (v: string | null) => void;
  onChangeTags: (v: string[]) => void;
};

type Kind = "notebook" | "tags";
const TITLE = { notebook: "노트북", tags: "태그" };

/** 노트에서 노트북 하나와 태그 여러 개를 고르거나 새로 적는다. 관리 화면은 없다. */
export function NoteLabels(props: NoteLabelsProps) {
  const [open, setOpen] = useState<Kind | null>(null);
  const [names, setNames] = useState<string[]>([]);
  const [text, setText] = useState("");
  const selected =
    open === "tags" ? props.tags : props.notebook ? [props.notebook] : [];
  // 방금 새로 적은 이름은 아직 저장 전이라 목록에 없을 수 있다.
  const choices = [...new Set([...selected, ...names])];

  async function show(kind: Kind) {
    setOpen(kind);
    setNames([]);
    setText("");
    // 조회에 실패해도 새로 적는 길은 남는다.
    const load = kind === "tags" ? props.listTags : props.listNotebooks;
    const rows = await load().catch(() => []);
    setNames(rows.map((row) => row.name));
  }

  function add() {
    const name = normalizeLabel(text);
    setText("");
    if (!name) return;
    if (open === "tags") props.onChangeTags(normalizeTags([...props.tags, name]));
    else props.onChangeNotebook(name);
  }

  // 적어 둔 이름은 "추가"를 누르지 않고 닫아도 버리지 않는다.
  function close() {
    add();
    setOpen(null);
  }

  function toggle(name: string) {
    if (open === "tags") {
      props.onChangeTags(
        props.tags.includes(name)
          ? props.tags.filter((tag) => tag !== name)
          : [...props.tags, name],
      );
    } else {
      props.onChangeNotebook(name);
      setOpen(null);
    }
  }

  return (
    <View className="px-6 py-1 border-b-hairline border-rule">
      {(["notebook", "tags"] as const).map((kind) => {
        const value =
          kind === "tags" ? props.tags.join(", ") : (props.notebook ?? "");
        return (
          <Pressable
            key={kind}
            onPress={() => void show(kind)}
            accessibilityRole="button"
            accessibilityLabel={`${TITLE[kind]} 고르기`}
            accessibilityValue={{ text: value || "없음" }}
            className="flex-row items-center min-h-touch gap-3 active:opacity-60"
          >
            <Text className="w-16 font-semibold text-ink-3 text-label">
              {TITLE[kind]}
            </Text>
            <Text
              className={`flex-1 py-2 text-body ${value ? "text-ink" : "text-ink-3"}`}
            >
              {value || "눌러서 고르기"}
            </Text>
          </Pressable>
        );
      })}
      <Modal
        visible={open !== null}
        transparent
        animationType="fade"
        onRequestClose={close}
      >
        {/* 키보드가 차지한 만큼 창을 줄인다 — iPad 가로에서는 위쪽에 띄워도 목록과 "완료"가 가렸다. */}
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            className="flex-1 bg-black/35 items-center px-6 pt-16 pb-4"
            accessibilityViewIsModal
          >
            {open && (
              <View className="w-full max-w-[420px] max-h-full rounded-16 p-4 gap-3 bg-paper">
                <Text accessibilityRole="header" className="text-title font-bold text-ink">
                  {TITLE[open]}
                </Text>
                <View className="flex-row items-center gap-2">
                  <TextInput
                    className="flex-1 min-h-touch px-3 py-2 rounded-10 bg-chip-bg text-body text-ink"
                    value={text}
                    onChangeText={setText}
                    onSubmitEditing={add}
                    submitBehavior="submit"
                    returnKeyType="done"
                    maxLength={30}
                    placeholder={`새 ${TITLE[open]} 이름`}
                    placeholderTextColorClassName="text-ink-3"
                    accessibilityLabel={`새 ${TITLE[open]} 이름`}
                  />
                  <Button label="추가" onPress={add} />
                </View>
                <ScrollView
                  contentContainerClassName="gap-2"
                  keyboardShouldPersistTaps="handled"
                >
                  {open === "notebook" && (
                    <SettingRow
                      label="노트북 없음"
                      selected={!props.notebook}
                      onPress={() => {
                        props.onChangeNotebook(null);
                        setText("");
                        setOpen(null);
                      }}
                    />
                  )}
                  {choices.map((name) => (
                    <SettingRow
                      key={name}
                      label={name}
                      selected={selected.includes(name)}
                      onPress={() => toggle(name)}
                    />
                  ))}
                </ScrollView>
                <Button label="완료" onPress={close} />
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
