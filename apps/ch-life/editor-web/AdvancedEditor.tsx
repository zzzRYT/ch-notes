import React from "react";
import { EditorContent } from "@tiptap/react";
import { useTenTap } from "@10play/tentap-editor";
import { EDITOR_BRIDGES } from "../src/widgets/note-editor/lib/editor-bridges";
import { CaretReport, HardwareFormatKeys, SlashMenu, UnderlineInputRule } from "./extensions";

const tiptapOptions = { extensions: [SlashMenu, UnderlineInputRule, HardwareFormatKeys, CaretReport] };

export const AdvancedEditor = () => {
  const editor = useTenTap({ bridges: EDITOR_BRIDGES, tiptapOptions });
  return (
    <EditorContent
      editor={editor}
      className={window.dynamicHeight ? "dynamic-height" : undefined}
    />
  );
};
