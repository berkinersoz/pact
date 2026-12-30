import { useState } from 'react';
import { Text, TextInput } from 'react-native';
import { copy } from '../src/copy';
import { DEMO_PASSWORD, DEMO_USERS, isDemo } from '../src/demo';
import { supabase } from '../src/supabase';
import { Button, Screen, styles } from '../src/ui';

const t = copy.signIn;

/** Email one-time code (no magic link), so it works in Expo Go. */
export default function SignIn() {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanEmail = email.trim().toLowerCase();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);

  async function sendCode() {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.signInWithOtp({ email: cleanEmail, options: { shouldCreateUser: true } });
    setBusy(false);
    if (e) return setError(t.sendError);
    setCode('');
    setStep('code');
  }

  async function verify() {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.verifyOtp({ email: cleanEmail, token: code, type: 'email' });
    setBusy(false);
    // On success the auth listener in the root layout routes onwards.
    if (e) setError(t.codeError);
  }

  async function demoSignIn(demoEmail: string) {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.signInWithPassword({ email: demoEmail, password: DEMO_PASSWORD });
    setBusy(false);
    if (e) setError(copy.demo.error);
  }

  const demo = isDemo() && step === 'email' && (
    <>
      {DEMO_USERS.map((u) => (
        <Button key={u.email} variant="link" title={copy.demo.signInAs(u.name)} onPress={() => demoSignIn(u.email)} disabled={busy} />
      ))}
    </>
  );

  return (
    <Screen>
      <Text style={styles.title}>{t.title}</Text>
      {step === 'email' ? (
        <>
          <Text style={styles.body}>{t.subtitle}</Text>
          <Text style={styles.label}>{t.emailLabel}</Text>
          <TextInput
            accessibilityLabel={t.emailLabel}
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder={t.emailPlaceholder}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={() => emailOk && !busy && sendCode()}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <Button title={busy ? t.sending : t.sendCode} onPress={sendCode} disabled={!emailOk || busy} />
          {demo}
        </>
      ) : (
        <>
          <Text style={styles.body}>{t.codeSentTo(cleanEmail)}</Text>
          <Text style={styles.label}>{t.codeLabel}</Text>
          <TextInput
            accessibilityLabel={t.codeLabel}
            style={styles.input}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            placeholder={t.codePlaceholder}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <Button title={busy ? t.verifying : t.verify} onPress={verify} disabled={code.length !== 6 || busy} />
          <Button variant="link" title={t.resend} onPress={sendCode} disabled={busy} />
          <Button
            variant="link"
            title={t.changeEmail}
            disabled={busy}
            onPress={() => {
              setError(null);
              setStep('email');
            }}
          />
        </>
      )}
    </Screen>
  );
}
