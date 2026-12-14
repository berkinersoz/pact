// Every user-facing string lives here, so localisation is one file later.
// Forfeits are favours: never "gamble", "wager", "bet money" or "$" in copy.

export const copy = {
  appName: 'Pact',
  tagline: 'Bet on each other',
  loading: 'Loading…',
  signIn: {
    title: 'Sign in to Pact',
    subtitle: "We'll email you a 6-digit code. No password needed.",
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    sendCode: 'Send code',
    sending: 'Sending…',
    sendError: "Couldn't send the code. Check the email and try again.",
    codeSentTo: (email: string) => `We sent a 6-digit code to ${email}.`,
    codeLabel: '6-digit code',
    codePlaceholder: '123456',
    verify: 'Sign in',
    verifying: 'Checking…',
    codeError: "That code didn't work. Check it or send a new one.",
    resend: 'Send a new code',
    changeEmail: 'Use a different email',
  },
  invite: {
    opening: 'Opening your invite…',
  },
  placeholder: {
    onboarding: 'Set up your couple',
    join: 'Join your partner',
    dreamNew: 'Choose your Dream',
    week: 'This week',
  },
  tabs: {
    week: 'Week',
  },
  errors: {
    network: "Couldn't reach Pact. Check your connection and try again.",
    internal: 'Something went wrong on our side. Please try again.',
    unauthenticated: 'Please sign in again.',
    loadFailed: "Couldn't load your Pact. Check your connection.",
    retry: 'Try again',
  },
} as const;
