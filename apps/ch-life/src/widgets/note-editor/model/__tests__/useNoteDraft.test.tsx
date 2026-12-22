import React from "react";
import { act, create } from "react-test-renderer";
import type { Note, NoteRepo } from "@/entities/note";
import { useNoteDraft, type NoteDraft } from "../useNoteDraft";

it("열람·반복 저장은 수정일을 바꾸지 않고 편집과 가져오기는 반영한다", async () => {
  jest.useFakeTimers();
  const note: Note = {
    id: "a", title: "제목", createdAt: 1, updatedAt: 2, body: [], citedRefs: [],
    preacher: null, location: null, scripture: null, notebook: null, tags: [], sermonDate: null,
  };
  const update = jest.fn();
  const repo = { update, findById: async () => note } as unknown as NoteRepo;
  let draft!: NoteDraft;
  function Probe() {
    draft = useNoteDraft({ repo, noteId: "a", saveErrorMessage: "저장 실패" });
    return null;
  }

  let tree!: ReturnType<typeof create>;
  try {
    await act(async () => { tree = create(<Probe />); });
    await act(async () => { await jest.advanceTimersByTimeAsync(600); });
    await act(async () => draft.flush());
    expect(update).not.toHaveBeenCalled();
    act(() => draft.setPreacher("김 목사"));
    await act(async () => { await jest.advanceTimersByTimeAsync(600); });
    await act(async () => draft.flush());
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith("a", expect.objectContaining({ preacher: "김 목사" }));
    note.preacher = "이 목사";
    await act(async () => draft.reload());
    expect(draft.preacher).toBe("이 목사");
    await act(async () => draft.flush());
    expect(update).toHaveBeenCalledTimes(1);

    update.mockRejectedValueOnce(new Error("저장 실패"));
    act(() => draft.setPreacher("박 목사"));
    await act(async () => { await expect(draft.flush()).rejects.toThrow("저장 실패"); });
    await act(async () => draft.flush());
    expect(update).toHaveBeenCalledTimes(3);
  } finally {
    act(() => tree.unmount());
    jest.useRealTimers();
  }
});
