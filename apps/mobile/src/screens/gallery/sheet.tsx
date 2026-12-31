import { useState } from 'react';
import { Button } from '../../ui/Button';
import { NumberRow } from '../../ui/Stepper';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';

/** What a sheet looks like with the system's own sheet around it. */
export function GallerySheet({ onClose }: { onClose: () => void }) {
  const [times, setTimes] = useState(3);
  return (
    <Sheet title="Change this habit" closeLabel="Close" onClose={onClose} footer={<Button label="Suggest it to Sam" kind="primary" onPress={onClose} />}>
      <Text variant="body" tone="muted">Sam agrees before anything changes. Until then the habit goes on as it is.</Text>
      <NumberRow label="Times a week" value={times} min={1} max={7} say={(n) => `${n} times a week`} onChange={setTimes} />
    </Sheet>
  );
}
