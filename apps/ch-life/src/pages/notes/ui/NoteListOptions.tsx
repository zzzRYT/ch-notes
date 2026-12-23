import React, { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { ChevronDown } from "lucide-react-native";
import {
  useNoteRepo,
  type LabelCount,
  type NoteListOptions as Options,
  type PreacherCount,
} from "@/entities/note";
import { Button, SettingRow, useTheme } from "@/shared/ui";

const SORT_LABEL = { createdAt: "작성일 최신순", updatedAt: "수정일 최신순" };

type Props = {
  options: Options;
  onChange: (options: Options) => void;
  revision: unknown;
};

export function NoteListOptions({ options, onChange, revision }: Props) {
  const repo = useNoteRepo();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState<PreacherCount[] | null>();
  const [labels, setLabels] = useState<Record<"notebook" | "tag", LabelCount[]>>({ notebook: [], tag: [] });
  const { sortBy = "createdAt", preacher, notebook, tag } = options;
  const summary = [preacher, notebook, tag && `#${tag}`].filter(Boolean).join(" · ") || "전체 노트";
  const close = () => {
    setOpen(false);
    setCounts(undefined);
  };

  // 옵션을 열어 둔 동안에도 자동저장으로 이름·편수가 바뀔 수 있다.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    repo.listPreacherCounts().then(
      (rows) => { if (!cancelled) setCounts(rows); },
      (error) => {
        console.warn("preacher counts failed", error);
        if (!cancelled) setCounts(null);
      },
    );
    Promise.all([repo.listNotebooks(), repo.listTags()]).then(
      ([notebooks, tags]) => { if (!cancelled) setLabels({ notebook: notebooks, tag: tags }); },
      (error) => console.warn("label counts failed", error),
    );
    return () => { cancelled = true; };
  }, [repo, open, revision]);

  return (
    <>
      <Pressable
        className="flex-row items-center gap-2 min-h-touch active:opacity-60"
        accessibilityRole="button"
        accessibilityLabel="노트 목록 옵션"
        accessibilityValue={{ text: `${SORT_LABEL[sortBy]}, ${summary}` }}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
      >
        <Text className="text-label text-ink-2">{SORT_LABEL[sortBy]}</Text>
        <Text className="flex-1 text-label text-accent text-right" numberOfLines={1}>
          {summary}
        </Text>
        <ChevronDown size={16} color={colors.ink2} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View className="flex-1 bg-black/35 items-center justify-center p-6" accessibilityViewIsModal>
          <View className="w-full max-w-[420px] max-h-[80%] rounded-16 p-4 gap-3 bg-paper">
            <Text accessibilityRole="header" className="text-title font-bold text-ink">목록 옵션</Text>
            <ScrollView contentContainerClassName="gap-2">
              <View className="flex-row flex-wrap gap-2">
                {(["createdAt", "updatedAt"] as const).map((key) => (
                  <Button
                    key={key}
                    label={SORT_LABEL[key]}
                    selected={sortBy === key}
                    onPress={() => onChange({ ...options, sortBy: key })}
                  />
                ))}
              </View>
              <Text accessibilityRole="header" className="mt-3 text-body font-semibold text-ink">
                설교자
              </Text>
              <SettingRow
                label="설교자 전체"
                selected={!preacher}
                onPress={() => onChange({ ...options, preacher: undefined })}
              />
              {counts === null && (
                <Text className="text-label text-err-text">설교자 목록을 불러오지 못했습니다</Text>
              )}
              {counts?.map(({ name, count }) => (
                <SettingRow
                  key={name}
                  label={`${name} · ${count}편`}
                  selected={preacher === name}
                  onPress={() => onChange({ ...options, preacher: name })}
                />
              ))}
              {(["notebook", "tag"] as const).map((key) => {
                const title = key === "notebook" ? "노트북" : "태그";
                if (!labels[key].length && !options[key]) return null;
                return (
                  <View key={key} className="gap-2">
                    <Text accessibilityRole="header" className="mt-3 text-body font-semibold text-ink">
                      {title}
                    </Text>
                    <SettingRow
                      label={`${title} 전체`}
                      selected={!options[key]}
                      onPress={() => onChange({ ...options, [key]: undefined })}
                    />
                    {labels[key].map(({ name, count }) => (
                      <SettingRow
                        key={name}
                        label={`${name} · ${count}편`}
                        selected={options[key] === name}
                        onPress={() => onChange({ ...options, [key]: name })}
                      />
                    ))}
                  </View>
                );
              })}
            </ScrollView>
            <Button label="닫기" onPress={close} />
          </View>
        </View>
      </Modal>
    </>
  );
}
