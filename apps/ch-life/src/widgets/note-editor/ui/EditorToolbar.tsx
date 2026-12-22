import { Pressable, ScrollView, View } from 'react-native';
import { KeyboardOff, type LucideIcon } from 'lucide-react-native';
import { useBridgeState, useKeyboard, type EditorBridge } from '@10play/tentap-editor';
import { useTheme } from '@/shared/ui';
import { TOOLBAR_ITEMS } from '../lib/toolbar-items';

// 키보드 위 서식 툴바(RULE-EDIT-015). tentap 기본 Toolbar는 접근성 라벨이 없고 제목 메뉴에
// H4–H6이 고정돼 있어 쓰지 않는다. 버튼은 44pt.
export function EditorToolbar({ editor }: { editor: EditorBridge }) {
  const state = useBridgeState(editor);
  const { isKeyboardUp } = useKeyboard();
  if (!isKeyboardUp || !state.isFocused) return null;
  return (
    <View className="flex-row border-t-hairline border-rule bg-paper">
      <ScrollView
        horizontal
        className="flex-1"
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
      >
        {TOOLBAR_ITEMS.map(({ label, Icon, press, enabled, active }) => (
          <ToolbarButton
            key={label}
            label={label}
            Icon={Icon}
            selected={active?.(state)}
            disabled={!enabled(state)}
            onPress={() => press(editor)}
          />
        ))}
      </ScrollView>
      <ToolbarButton label="키보드 닫기" Icon={KeyboardOff} onPress={() => editor.blur()} />
    </View>
  );
}

function ToolbarButton({
  label,
  Icon,
  selected,
  disabled = false,
  onPress,
}: {
  label: string;
  Icon: LucideIcon;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      className={`w-11 h-11 rounded-8 items-center justify-center active:opacity-60 ${selected ? 'bg-accent-soft' : ''} ${disabled ? 'opacity-30' : ''}`}
    >
      <Icon size={22} color={selected ? colors.accent : colors.ink} />
    </Pressable>
  );
}
