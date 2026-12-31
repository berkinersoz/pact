import { useRouter } from 'expo-router';
import { useState } from 'react';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { useApiMutation, useCouple } from '../../queries';
import { supabase } from '../../supabase';
import { Button } from '../../ui/Button';
import { Problem } from '../../ui/Problem';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';

const t = copy.settings;

/** Deleting takes a typed word, so it can't happen by a slip of the thumb. */
export function Delete() {
  const router = useRouter();
  const partner = useCouple().data?.partner;
  const remove = useApiMutation<unknown, Record<string, never>>('deleteAccount');
  const [word, setWord] = useState('');
  const done = remove.isPending || remove.isSuccess;
  const go = () => remove.mutate({}, {
    // Even if this fails the account is gone: the next request is refused and sign-in follows.
    onSuccess: () => { supabase.auth.signOut().catch(() => {}); },
  });
  return (
    <Sheet title={t.removeAsk} closeLabel={copy.nav.close} onClose={() => router.back()}
      footer={
        <>
          <Button label={t.keepAccount} kind="primary" disabled={done} onPress={() => router.back()} />
          <Button label={t.removeNow} kind="danger" loading={done} disabled={word.trim() !== t.removeWord} onPress={go} />
        </>
      }>
      <Text variant="body" tone="muted">{[t.removeLine, partner && t.removeKeeps(partner.display_name), t.removeType].filter(Boolean).join(' ')}</Text>
      <TextField label={t.removeLabel} value={word} onChange={setWord} placeholder={t.removeWord} input={{ autoCapitalize: 'characters', autoCorrect: false, autoComplete: 'off' }} />
      {remove.error && <Problem message={errorMessage(remove.error)} />}
    </Sheet>
  );
}
