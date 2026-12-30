/** The app's clock. Screens read time here so tests can control it. */
export const now = (): Date => new Date();

/** How often the reveal screen checks whether the partner has confirmed. */
export const SETTLE_POLL_MS = 5000;
