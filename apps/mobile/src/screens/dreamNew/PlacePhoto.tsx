import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import type { ChosenPicture } from '../../picture';
import { Button } from '../../ui/Button';
import { PhotoFrame } from '../../ui/PhotoFrame';
import { Text } from '../../ui/Text';

const t = copy.dreamNew;
export type ChosenPhoto = Extract<ChosenPicture, { kind: 'photo' }>;

/** Drag and zoom your photo until it sits well in the frame on the path. */
export function PlacePhoto({ photo, partner, onChange, onAnother }: { photo: ChosenPhoto; partner: string | null; onChange: (photo: ChosenPhoto) => void; onAnother: () => void }) {
  return (
    <>
      <Text variant="display" accessibilityRole="header">{t.place}</Text>
      <PhotoFrame uri={photo.uri} x={photo.x} y={photo.y} zoom={photo.zoom} zoomLabel={t.zoom} onChange={(spot) => onChange({ ...photo, ...spot })} />
      <View style={styles.middle}><Button label={t.another} kind="pill" onPress={onAnother} /></View>
      <Text variant="small" tone="muted" style={styles.words}>{partner ? t.private(partner) : t.privateAlone}</Text>
    </>
  );
}

const styles = StyleSheet.create({ middle: { alignItems: 'center' }, words: { textAlign: 'center' } });
