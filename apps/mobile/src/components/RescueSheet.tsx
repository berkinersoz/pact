import { useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { copy } from '../copy';
import { Button, colors, styles } from '../ui';

const t = copy.week;
const MAX_ACT = 140;

/** Asks for the act of care (1 to 140 characters) behind a rescue. */
export function RescueSheet(props: {
  partnerName: string;
  sending: boolean;
  error: string | null;
  onSend: (act: string) => void;
  onClose: () => void;
}) {
  const [act, setAct] = useState('');
  const trimmed = act.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= MAX_ACT;
  return (
    <Modal transparent animationType="slide" onRequestClose={props.onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <Text style={styles.title}>{t.rescueTitle(props.partnerName)}</Text>
          <Text style={styles.body}>{t.rescueBody}</Text>
          <Text style={styles.label}>{t.rescueActLabel}</Text>
          <TextInput
            accessibilityLabel={t.rescueActLabel}
            style={styles.input}
            value={act}
            onChangeText={setAct}
            placeholder={t.rescuePlaceholder}
            maxLength={MAX_ACT}
            multiline
            editable={!props.sending}
          />
          <Text style={styles.body}>{t.rescueCount(trimmed.length)}</Text>
          {props.error && <Text style={styles.error}>{props.error}</Text>}
          <Button
            title={props.sending ? t.rescueSending : t.rescueSend}
            accessibilityLabel={t.rescueSend}
            disabled={!valid || props.sending}
            onPress={() => props.onSend(trimmed)}
          />
          <Button title={t.rescueCancel} variant="link" onPress={props.onClose} />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.bg, padding: 24, gap: 12, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
});
