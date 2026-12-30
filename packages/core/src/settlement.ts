/** One habit's agreed values and check-in count for one week. */
export type HabitWeek = {
  habitId: string;
  userId: string;
  target: number;
  count: number;
  favourId: string | null;
  /** Counts toward the Dream. */
  counts: boolean;
};

export type WeekResult = {
  habits: { habitId: string; userId: string; target: number; count: number; kept: boolean }[];
  jar: { habitId: string; favourId: string; owedBy: string; owedTo: string }[];
  /** Both partners kept every habit that counts toward the Dream, and each has at least one. */
  good: boolean;
};

/** What a week ends with. `members` holds one or two people; someone on their own owes nothing. */
export function settleWeek(o: { members: string[]; habits: HabitWeek[] }): WeekResult {
  const habits = o.habits.map(({ habitId, userId, target, count }) => ({
    habitId, userId, target, count, kept: count >= target,
  }));

  const jar: WeekResult['jar'] = [];
  for (const h of o.habits) {
    const partner = o.members.find((m) => m !== h.userId);
    if (partner && h.favourId && h.count < h.target) {
      jar.push({ habitId: h.habitId, favourId: h.favourId, owedBy: h.userId, owedTo: partner });
    }
  }

  const good = o.members.length === 2 && o.members.every((m) => {
    const counting = o.habits.filter((h) => h.userId === m && h.counts);
    return counting.length > 0 && counting.every((h) => h.count >= h.target);
  });

  return { habits, jar, good };
}
