import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { DEMO_PASSWORD, DEMO_USERS, isDemo } from '../../demo';
import { supabase } from '../../supabase';
import { Button } from '../../ui/Button';
import { Face } from '../../ui/Face';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { spacing } from '../../ui/theme';
import { CODE_LENGTH, CodeBoxes } from './CodeBoxes';

const t = copy.signIn;
const WAIT = 30;
const looksRight = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** Whether a Supabase auth call worked. Being offline can throw, which counts as not working. */
const worked = (call: Promise<{ error: unknown }>) => call.then((r) => !r.error, () => false);

/** An address, then the six numbers sent to it. The root layout moves on once there is a session. */
export function SignIn() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(0);
  const wait = Math.max(0, Math.ceil((sentAt + WAIT * 1000 - now) / 1000));
  const address = email.trim().toLowerCase();

  useEffect(() => {
    if (wait === 0) return;
    // Reads the clock instead of counting, so time spent in the mail app counts too.
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [wait === 0]);

  async function attempt(name: string, call: () => Promise<{ error: unknown }>, sorry: string) {
    if (busy) return false;
    setBusy(name);
    setProblem(null);
    const ok = await worked(call());
    setBusy(null);
    if (!ok) setProblem(sorry);
    return ok;
  }

  async function send() {
    const ok = await attempt('send', () => supabase.auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } }), t.sendError);
    if (!ok) return;
    setSent(true);
    setCode('');
    setSentAt(Date.now());
    setNow(Date.now());
  }

  const verify = (token: string) =>
    attempt('verify', () => supabase.auth.verifyOtp({ email: address, token, type: 'email' }), t.codeError);

  function type(next: string) {
    setCode(next);
    setProblem(null);
    if (next.length === CODE_LENGTH && next !== code) void verify(next);
  }

  const wrong = problem !== null && <Text variant="small" tone="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">{problem}</Text>;

  if (sent) {
    return (
      <Screen title={t.title} onBack={() => { setSent(false); setProblem(null); }}
        footer={<Button label={t.go} kind="primary" loading={busy === 'verify'} disabled={code.length < CODE_LENGTH} onPress={() => void verify(code)} />}>
        <View style={styles.words}>
          <Text variant="display" accessibilityRole="header">{t.codeTitle}</Text>
          <Text variant="body" tone="muted">{t.sentTo(address)}</Text>
        </View>
        <CodeBoxes value={code} onChange={type} />
        {wrong}
        <View style={styles.middle}>
          <Button label={wait > 0 ? t.againIn(wait) : t.again} kind="pill" loading={busy === 'send'} disabled={wait > 0} onPress={() => void send()} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen footer={<Button label={t.send} kind="primary" loading={busy === 'send'} disabled={!looksRight(address)} onPress={() => void send()} />}>
      <View style={styles.hello}>
        <View style={styles.faces}>
          <Face who="you" size={100} />
          <View style={styles.partner}><Face who="partner" size={100} /></View>
        </View>
        <Text variant="hero" accessibilityRole="header">{copy.appName}</Text>
        <Text variant="body" tone="muted">{copy.tagline}</Text>
      </View>
      <TextField label={t.emailLabel} value={email} onChange={(v) => { setEmail(v); setProblem(null); }} placeholder={t.emailPlaceholder}
        input={{ inputMode: 'email', autoComplete: 'email', textContentType: 'emailAddress', autoCapitalize: 'none', autoCorrect: false,
          returnKeyType: 'send', onSubmitEditing: () => { if (looksRight(address)) void send(); } }} />
      {wrong}
      {isDemo() && DEMO_USERS.map((user) => (
        <Button key={user.email} label={copy.demo.signInAs(user.name)} kind="light" loading={busy === user.email}
          onPress={() => void attempt(user.email, () => supabase.auth.signInWithPassword({ email: user.email, password: DEMO_PASSWORD }), copy.demo.error)} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  words: { gap: spacing.sm },
  middle: { alignItems: 'center' },
  hello: { flex: 1, minHeight: 280, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  faces: { flexDirection: 'row' },
  partner: { marginLeft: -spacing.xxxl },
});
