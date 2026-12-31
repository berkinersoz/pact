import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { clearPendingInvite, INVITE_LENGTH, normalizeInviteCode, showInviteCode } from '../../invite';
import { queryKeys, useApiMutation, useCouple, useMe } from '../../queries';
import { Button } from '../../ui/Button';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { NAME_MAX } from './AboutYou';

const t = copy.join;
/** With these the same code may still work later. */
const PASSING = new Set(['network', 'internal', 'unauthenticated']);

/** Your partner's code, typed or from their link. The root layout moves on once you are paired. */
export function Join({ code: from = '' }: { code?: string }) {
  const router = useRouter();
  const client = useQueryClient();
  const known = useMe().data?.member?.display_name;
  const couple = useCouple();
  const accept = useApiMutation<unknown, { code: string; displayName: string }>('acceptInvite');
  const [code, setCode] = useState(() => normalizeInviteCode(from).slice(0, INVITE_LENGTH));
  const [name, setName] = useState('');
  const displayName = (known ?? name).trim();
  const ready = code.length === INVITE_LENGTH && displayName !== '';

  // A code that can never work, or that the user turned away from, must not keep bringing them back here.
  async function forget() {
    await clearPendingInvite();
    await client.invalidateQueries({ queryKey: queryKeys.pendingInvite });
  }
  const go = () => {
    if (!ready || accept.isPending) return;
    accept.mutate({ code, displayName }, {
      onSuccess: () => { void forget(); },
      onError: (e) => { if (!PASSING.has(e.code)) void forget(); },
    });
  };
  const back = async () => {
    await forget();
    if (router.canGoBack()) router.back();
    else router.replace((couple.data ? '/onboarding/invite' : '/onboarding') as never);
  };
  return (
    <Screen title={t.title} onBack={() => void back()}
      footer={<Button label={t.go} kind="primary" loading={accept.isPending} disabled={!ready} onPress={go} />}>
      <Text variant="display" accessibilityRole="header">{t.heading}</Text>
      <TextField label={t.codeLabel} value={showInviteCode(code)} placeholder={t.codePlaceholder}
        onChange={(v) => { setCode(normalizeInviteCode(v).slice(0, INVITE_LENGTH)); accept.reset(); }}
        input={{ autoCapitalize: 'characters', autoCorrect: false, autoComplete: 'off', returnKeyType: 'join', onSubmitEditing: go }} />
      {accept.error && <Problem message={accept.error.code === 'not_found' ? t.codeNotFound : errorMessage(accept.error)} />}
      {known === undefined && (
        <TextField label={t.nameLabel} value={name} onChange={setName} placeholder={copy.aboutYou.namePlaceholder} maxLength={NAME_MAX}
          input={{ autoComplete: 'given-name', textContentType: 'givenName', returnKeyType: 'join', onSubmitEditing: go }} />
      )}
    </Screen>
  );
}
