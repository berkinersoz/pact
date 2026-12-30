const BANNED =
  /\$|\b(?:behind|missed|late|failed|lazy|still haven't|bet|bets|betting|money|cash|stakes?|jackpot|gambl\w*|wager\w*)\b/gi;

/**
 * The words Pact never uses in its own text, found in `text`: blame, and anything about money or gambling.
 * For the app's text and notifications; what people type as a favour is checked with MONEY_WORDS.
 */
export function bannedWords(text: string): string[] {
  return (text.replace(/’/g, "'").match(BANNED) ?? []).map((word) => word.toLowerCase());
}
