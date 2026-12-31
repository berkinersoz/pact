import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '../../copy';
import { artFor } from '../../ui/art/favourArt';
import { AmberCard } from '../../ui/AmberCard';
import { BlankInput } from '../../ui/BlankInput';
import { Bubble } from '../../ui/Bubble';
import { Button } from '../../ui/Button';
import { sealsFit } from '../../ui/carousel';
import type { HabitRow as HabitRecord } from '../../types';
import { ChoicePair } from '../../ui/ChoicePair';
import { Chip } from '../../ui/Chip';
import { DaySeal } from '../../ui/DaySeal';
import { CountingHabits } from '../../ui/CountingHabits';
import { Steps } from '../../ui/Steps';
import { DreamCard } from '../../ui/DreamCard';
import { DreamPath, type Picture } from '../../ui/DreamPath';
import { Empty } from '../../ui/Empty';
import { Face } from '../../ui/Face';
import { Pair } from '../../ui/Pair';
import { HabitCarousel, type HabitView } from '../../ui/HabitCarousel';
import { HabitRow } from '../../ui/HabitRow';
import { FavourPicker } from '../../ui/FavourPicker';
import { HoldSeal } from '../../ui/HoldSeal';
import { Icon } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import { InviteCard } from '../../ui/InviteCard';
import { Jar, Shelf, type JarItem } from '../../ui/Jar';
import { MemoryCard } from '../../ui/MemoryCard';
import { NightScreen } from '../../ui/NightScreen';
import { Offline } from '../../ui/Offline';
import { PhotoFrame } from '../../ui/PhotoFrame';
import { PicturePicker } from '../../ui/PicturePicker';
import { PlacePhoto } from '../../ui/PlacePhoto';
import { Postcard } from '../../ui/Postcard';
import { Seal } from '../../ui/Seal';
import { Segmented } from '../../ui/Segmented';
import { LinkButton } from '../../ui/LinkButton';
import { ReminderField } from '../../ui/ReminderField';
import { RepeatField } from '../../ui/RepeatField';
import { SealPromise } from '../../ui/SealPromise';
import { Sentence, type SentencePart } from '../../ui/Sentence';
import { StepReceipt } from '../../ui/StepReceipt';
import { NumberRow, Stepper } from '../../ui/Stepper';
import { Switch } from '../../ui/Switch';
import { Text } from '../../ui/Text';
import { screenMargin, spacing, useTheme } from '../../ui/theme';
import { Toast } from '../../ui/Toast';
import { HalfRing, WeekRing } from '../../ui/WeekRing';
import { Wipe } from '../../ui/Wipe';
import { Loading } from '../../ui/Loading';
import { LoadFailed } from '../../ui/LoadFailed';
import { NightMoment } from '../../ui/NightMoment';
import { Problem } from '../../ui/Problem';
import { Group, Row as Line } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import { TextField } from '../../ui/TextField';
import { TimeField } from '../../ui/TimeField';
import { WeekdayPicker } from '../../ui/WeekdayPicker';
import { samplePhoto } from './photo';

// Every component of the design with its states, to try on a real phone. Never in a release build,
// so its sample words stay here and not in copy.ts.

const LONG = 'Read a whole chapter before going to bed'; // 40 letters, the most a habit may have
const start: HabitView[] = [
  { id: 'walk', name: 'Morning walk', who: 'someone who moves', count: 1, target: 3, doneToday: false },
  { id: 'read', name: LONG, who: 'someone who always finishes what I start', count: 4, target: 5, doneToday: false, note: 'Short first week' },
  { id: 'yoga', name: 'Yoga', who: 'someone calm', count: 2, target: 2, doneToday: true },
  {
    id: 'new', name: 'Cook together', who: 'a better cook', count: 0, target: 1, doneToday: false,
    waiting: { line: 'Waiting for Sam', detail: 'It starts when you have both sealed it', action: 'Take it back' },
  },
];
const lisbon: Picture = { kind: 'postcard', postcard: 'lisbon' };
const pictures: { value: string; label: string; picture: Picture }[] = [
  { value: 'lisbon', label: 'Lisbon', picture: lisbon },
  { value: 'photo', label: 'Photo', picture: { kind: 'photo', uri: samplePhoto, x: 0.5, y: 0.5, zoom: 1 } },
  { value: 'other', label: 'Unknown', picture: { kind: 'postcard', postcard: 'not-in-this-version' } },
];
const todo: JarItem[] = [
  { id: 'a', text: '20-minute massage', from: 'you' }, { id: 'b', text: 'Plan our next date', from: 'partner' },
  { id: 'c', text: 'Breakfast in bed', from: 'partner' },
];
const done: JarItem[] = ['Cook dinner tonight', 'Write a love note', 'Make the morning coffee all week', 'Run a bath', 'Breakfast in bed', 'Foot rub']
  .map((text, i) => ({ id: String(i), text, from: i % 2 ? 'partner' : 'you' }));
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const nothing = () => {};

function Section({ title, wide = false, children }: { title: string; wide?: boolean; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="heading" accessibilityRole="header" style={styles.margin}>{title}</Text>
      {wide ? children : <View style={[styles.margin, styles.stack]}>{children}</View>}
    </View>
  );
}

const Row = ({ children }: { children: ReactNode }) => <View style={styles.row}>{children}</View>;

export function Gallery({ onSheet }: { onSheet: () => void }) {
  const p = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [scene, setScene] = useState<'none' | 'wipe' | 'night'>('none');
  const [toast, setToast] = useState<'none' | 'plain' | 'retry'>('none');
  return (
    <View style={[styles.all, { backgroundColor: p.bg }]}>
      <ScrollView contentContainerStyle={{ paddingTop: top + spacing.xl, paddingBottom: bottom + 120, gap: spacing.huge }}>
        <Text variant="hero" accessibilityRole="header" style={styles.margin}>Gallery</Text>
        <Basics />
        <Controls onSheet={onSheet} />
        <Forms />
        <Section title="Hold">
          <View style={styles.centre}>
            <HoldSeal size={200} label="Seal it. Double-tap to seal." onDone={() => setScene('wipe')}>
              {(tone) => <Text variant="item" tone={tone}>Hold to seal</Text>}
            </HoldSeal>
          </View>
          <Button label="Play the seal" kind="light" onPress={() => setScene('wipe')} />
        </Section>
        <Habits />
        <Week />
        <Dream />
        <Words />
        <HabitForms />
        <Favours />
        <Section title="States">
          <Problem message="That code has already been used." />
          <View style={styles.small}><LoadFailed onRetry={nothing} /></View>
          <View style={styles.small}><Loading /></View>
          <View style={styles.tall}><SealPromise title="Seal it" heading="Make it a promise" what="read 10 pages" cue="after dinner" identity="a reader" who="you"
            problem={null} onClose={nothing} onSeal={async () => false} onCovered={nothing} /></View>
          <View style={styles.tall}><NightMoment title="Paired" heading="You and Sam are in this together" line="Next, choose something worth walking towards."
            art={<Face who="you" size={100} />} actions={<Button label="Choose our Dream" kind="onNight" onPress={nothing} />} /></View>
          <Offline message="You're offline. Check-ins need a connection." />
          <Row>
            <Button label="Toast" kind="pill" onPress={() => setToast('plain')} />
            <Button label="Toast to tap" kind="pill" onPress={() => setToast('retry')} />
          </Row>
          <Empty title="Nothing owed" line="When a week slips, its favour lands here. Until then, look at you two."
            action="Look through the favour menu" onAction={nothing} art={<Row><Face who="you" size={76} /><Face who="partner" size={76} /></Row>} />
        </Section>
      </ScrollView>
      {toast !== 'none' && (
        <View style={[styles.toast, { bottom: bottom + spacing.xl }]}>
          <Toast message={toast === 'plain' ? 'Saved' : "Couldn't save. Tap to try again."} onHide={() => setToast('none')}
            onPress={toast === 'retry' ? () => setToast('none') : undefined} />
        </View>
      )}
      {scene === 'wipe' && (
        <View testID="wipe" style={StyleSheet.absoluteFill}>
          <Wipe from={{ x: width / 2, y: height / 2 }} size={200} onCovered={() => setScene('night')} />
        </View>
      )}
      {scene === 'night' && (
        <View style={StyleSheet.absoluteFill}>
          <NightScreen>
            <View style={styles.night}>
              <Text variant="hero" tone="onDark" style={styles.middle}>Sealed</Text>
              <Button label="Back to the gallery" kind="dark" onPress={() => setScene('none')} />
            </View>
          </NightScreen>
        </View>
      )}
    </View>
  );
}

function Basics() {
  const p = useTheme();
  return (
    <Section title="Seal, face, text, icon">
      <Row>
        {(['white', 'you', 'partner', 'dark', 'next', 'ahead'] as const).map((fill) => <Seal key={fill} size={44} fill={fill} />)}
      </Row>
      <Row>
        <Face who="you" size={76} /><Face who="partner" size={76} />
        <Face who="you" mood="wink" size={42} /><Face who="partner" mood="smile" size={42} /><Face who="you" mood="big" size={30} /><Pair size={42} alone={false} /><Pair size={42} alone />
      </Row>
      {(['display', 'sentence', 'heading', 'item', 'body', 'bodyStrong', 'small', 'tab'] as const).map((v) => (
        <Text key={v} variant={v}>{`${v}: Şule, İpek and Łukasz`}</Text>
      ))}
      <Text variant="body" tone="muted">muted</Text>
      <Text variant="body" tone="danger">danger</Text>
      <Row>
        {(['plus', 'minus', 'undo', 'close', 'back', 'next', 'down', 'check', 'camera', 'collapse', 'expand', 'today', 'dream', 'jar', 'us'] as const)
          .map((name) => <Icon key={name} name={name} color={p.ink} />)}
      </Row>
    </Section>
  );
}

function Controls({ onSheet }: { onSheet: () => void }) {
  const [chip, setChip] = useState('Mon');
  const [on, setOn] = useState(true);
  const [jar, setJar] = useState('todo');
  const [steps, setSteps] = useState(8);
  const [times, setTimes] = useState(3);
  return (
    <Section title="Controls">
      <Button label="Open a sheet" kind="primary" onPress={onSheet} />
      <Button label="Not now" kind="light" onPress={nothing} />
      <Button label="On a dark screen" kind="dark" onPress={nothing} />
      <Button label="Saving" kind="primary" loading onPress={nothing} />
      <Button label="Not yet" kind="primary" disabled onPress={nothing} />
      <Row>
        <Button label="Done" kind="pill" on="you" onPress={nothing} />
        <Button label="Undo" kind="pill" icon="undo" onPress={nothing} />
        <Button label="Edit" kind="pill" on="surface" onPress={nothing} />
        <IconButton icon="plus" label="Add" onPress={nothing} />
        <IconButton icon="next" label="Next" tone="ink" onPress={nothing} />
        <IconButton icon="back" label="Back" tone="ink" disabled onPress={nothing} />
      </Row>
      <Row>{['Mon', 'Wed', 'Fri'].map((d) => <Chip key={d} label={d} selected={chip === d} onPress={() => setChip(d)} />)}</Row>
      <Switch label="Counts toward the Dream" value={on} onChange={setOn} />
      <Segmented label="Which jar" value={jar} onChange={setJar} options={[{ value: 'todo', label: 'To do, 3' }, { value: 'done', label: 'Done, 6' }]} />
      <Stepper label="Steps" value={steps} min={4} max={12} say={(n) => `${n} steps`} less="Fewer steps" more="More steps" onChange={setSteps} />
      <NumberRow label="Times a week" value={times} min={1} max={7} say={(n) => `${n} times a week`} onChange={setTimes} />
    </Section>
  );
}

function Forms() {
  const [email, setEmail] = useState('alex@example');
  const [day, setDay] = useState(0);
  const [time, setTime] = useState('18:00');
  const [side, setSide] = useState<'yours' | 'theirs'>('theirs');
  return (
    <Section title="Forms and lists">
      <TextField label="Your email" value={email} onChange={setEmail} error={email.includes('.') ? undefined : 'Check the address'} />
      <WeekdayPicker value={day} onChange={setDay} />
      <TimeField label="Time" detail="London time" value={time} step={15} onChange={setTime} />
      <Group>
        <Line label="Settle-up" value="Sun 18:00" onPress={nothing} />
        <Line label="Sam checked in" detail="When they mark a habit done" end={<Switch label="Sam checked in" value onChange={nothing} />} />
        <Line label="Delete my account" tone="danger" onPress={nothing} />
      </Group>
      <ChoicePair label="Steps" partner="Sam" value={side} onChange={setSide} yoursLabel="8 steps" theirsLabel="6 steps"
        yours={<Text variant="item">8 steps</Text>} theirs={<Text variant="item">6 steps</Text>} />
      <Button label="Delete for good" kind="danger" onPress={nothing} />
      <View style={styles.small}><Screen title="A screen" onBack={nothing} onClose={nothing}><Text variant="body">Its content</Text></Screen></View>
    </Section>
  );
}

function Habits() {
  const fit = sealsFit(useWindowDimensions());
  const [habits, setHabits] = useState(start);
  const [index, setIndex] = useState(0);
  const set = (id: string, doneToday: boolean) =>
    setHabits((all) => all.map((h) => (h.id === id ? { ...h, doneToday, count: h.count + (doneToday ? 1 : -1) } : h)));
  return (
    <Section title="Habits" wide>
      {fit && <HabitCarousel habits={habits} index={index} onIndex={setIndex} onDone={(id) => set(id, true)} onUndo={(id) => set(id, false)} onTakeBack={nothing} />}
      <View style={[styles.margin, styles.tight]}>
        {habits.map((h) => <HabitRow key={h.id} habit={h} onDone={(id) => set(id, true)} onUndo={(id) => set(id, false)} />)}
      </View>
    </Section>
  );
}

function Week() {
  const [day, setDay] = useState(3);
  return (
    <Section title="Week and days">
      <Row>
        {[[0, 3], [1, 3], [3, 3], [4, 3], [0, 1], [5, 7]].map(([count, target]) => (
          <WeekRing key={`${count}/${target}`} count={count!} target={target!} size={76} label={`${count} of ${target}`}>
            <Text variant="smallStrong" maxFontSizeMultiplier={1.2}>{`${count}/${target}`}</Text>
          </WeekRing>
        ))}
        <HalfRing you partner={false} size={76} />
        <HalfRing you partner size={76} />
      </Row>
      <View style={styles.week}>
        {days.map((d, i) => (
          <DaySeal key={d} day={i + 1} label={`${d} ${i + 1}`} you={i % 2 === 0} partner={i < 3} future={i > 4} selected={day === i + 1}
            onPress={() => setDay(i + 1)} />
        ))}
      </View>
    </Section>
  );
}

const sampleHabits: HabitRecord[] = [{
  id: 'h1', couple_id: 'c1', user_id: 'u1', what: 'go for a run', cue: '', identity: '', target: 3, favour_id: null, reminder_time: null,
  counts_toward_dream: true, status: 'active', sealed: true, active_from: null, ended_on: null, created_at: '',
}];

function Dream() {
  const [which, setWhich] = useState('lisbon');
  const [steps, setSteps] = useState(8);
  const [taken, setTaken] = useState(2);
  const [chosen, setChosen] = useState('lisbon');
  const [spot, setSpot] = useState({ x: 0.5, y: 0.5, zoom: 1.4 });
  const picture = pictures.find((x) => x.value === which)!.picture;
  const name = which === 'photo' ? 'A slow train through the mountains and a week by the lake too' : 'A weekend in Lisbon';
  return (
    <Section title="Dream" wide>
      <View style={[styles.margin, styles.stack]}>
        <Segmented label="Picture" value={which} onChange={setWhich} options={pictures} />
        <NumberRow label="Steps" value={steps} min={4} max={12} say={(n) => `${n} steps`} onChange={(n) => { setSteps(n); setTaken(Math.min(taken, n)); }} />
        <Row>
          <Button label="Take a step" kind="pill" on="you" onPress={() => setTaken(Math.min(steps, taken + 1))} />
          <Button label="From the start" kind="pill" onPress={() => setTaken(0)} />
        </Row>
        <DreamCard label={`${name}, ${taken} of ${steps} steps taken`} steps={steps} taken={taken} picture={picture} onPress={nothing}
          line={<><Text variant="item" tone="onDark">{name}</Text><Text variant="small" tone="onDark">{`${taken} of ${steps} steps`}</Text></>} />
      </View>
      <DreamPath name={name} steps={steps} taken={taken} picture={picture} onStep={nothing} />
      <View style={[styles.margin, styles.stack]}>
        <View style={styles.pairs}>
          {[['lisbon', 'A weekend in Lisbon'], ['concert', 'See them live'], ['dinner', 'A long dinner out'], ['sofa', 'A new sofa']].map(([postcard, title], i) => (
            <View key={postcard} style={styles.half}>
              <Postcard postcard={postcard!} title={title!} selected={chosen === postcard} tilt={i % 2 ? 'right' : 'left'} onPress={() => setChosen(postcard!)} />
            </View>
          ))}
        </View>
        <Steps at={2} of={4} />
        <CountingHabits busy={null} onToggle={nothing} habits={sampleHabits} />
        <InviteCard onPress={nothing} />
        <PicturePicker picture={{ kind: 'postcard', postcard: 'dinner' }} onPhoto={nothing} onPostcard={nothing}
          photo={{ choose: async () => {}, denied: false, problem: null }} />
        <PlacePhoto photo={{ kind: 'photo', uri: samplePhoto, ...spot }} partner="Sam" onChange={({ x, y, zoom }) => setSpot({ x, y, zoom })} onAnother={nothing} />
        <PhotoFrame uri={samplePhoto} {...spot} zoomLabel="Zoom" onChange={setSpot} />
        <StepReceipt step={2} dates="Dec 21 to 27" you="7 of 7" partner={{ name: 'Sam', count: '8 of 8' }} best="the long Sunday walk" />
      </View>
    </Section>
  );
}

function Words() {
  const [active, setActive] = useState('what');
  const [values, setValues] = useState<Record<string, string>>({ what: 'take a walk', cue: '', who: 'someone who moves' });
  const order = ['what', 'cue', 'who'];
  const at = order.indexOf(active);
  const blank = (id: string, placeholder: string) => ({ id, value: values[id]!, placeholder });
  const parts: SentencePart[] = [
    { text: 'I will ' }, blank('what', 'do something'), { text: ', ' }, blank('cue', 'after what?'),
    { text: ', ' }, { text: `${copy.habit.become} ` }, blank('who', 'who?'), { text: '.' },
  ];
  return (
    <Section title="Sentence" wide>
      <View style={styles.margin}><Sentence parts={parts} active={active} onPart={setActive} /></View>
      <BlankInput label={active} value={values[active]!} placeholder="Type here" hint="Yours to word"
        canBack={at > 0} canNext={at < 2 && values[active] !== ''} backLabel="Previous blank" nextLabel="Next blank"
        onChange={(v) => setValues((all) => ({ ...all, [active]: v }))} onBack={() => setActive(order[at - 1]!)} onNext={() => setActive(order[at + 1]!)} />
    </Section>
  );
}

function HabitForms() {
  const [favour, setFavour] = useState('Foot rub');
  const [times, setTimes] = useState(4);
  const [reminder, setReminder] = useState<string | null>('20:30');
  return (
    <Section title="Habit forms">
      <RepeatField value={times} onChange={setTimes} />
      <ReminderField value={reminder} usual="20:30" onChange={setReminder} />
      <FavourPicker value={favour} menu={[]} partner={null} onChange={setFavour} />
      <AmberCard><Text variant="body" tone="onFill">There it is.</Text></AmberCard>
      <Bubble words="Start with 3 and see?" />
      <LinkButton label="Tap instead" onPress={nothing} />
    </Section>
  );
}

function Favours() {
  const [open, setOpen] = useState<'todo' | 'done'>('todo');
  const [shaking, setShaking] = useState(false);
  const shake = () => {
    setShaking(true);
    setTimeout(() => setShaking(false), 600);
  };
  return (
    <Section title="Jar" wide>
      <View style={styles.jars}>
        <View style={styles.shelf}><Shelf /></View>
        <View style={[styles.jar, { left: open === 'todo' ? 22 : 8 }]}>
          <Jar kind="todo" items={todo} open={open === 'todo'} label="To do, 3 favours" onPress={() => setOpen('todo')} />
        </View>
        <View style={[styles.jar, { left: open === 'todo' ? 264 : 136 }]}>
          <Jar kind="done" items={done} open={open === 'done'} shaking={shaking} label="Done, 6 favours" onPress={() => setOpen('done')} />
        </View>
      </View>
      <View style={[styles.margin, styles.stack]}>
        <Button label="Shake out a memory" kind="primary" disabled={open !== 'done' || shaking} onPress={shake} />
        <View style={styles.pairs}>
          {done.map((d, i) => (
            <View key={d.id} style={styles.half}>
              <MemoryCard title={d.text} caption="From Sam, Nov 14" art={artFor(d.text)} size="small" tilt={i % 2 ? 'right' : 'left'} onPress={nothing} />
            </View>
          ))}
        </View>
        <MemoryCard title="Breakfast in bed" line="Pancakes, and nobody looked at the clock." caption="From you, Nov 10" art="breakfast" size="large" photoUri={samplePhoto} />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  margin: { marginHorizontal: screenMargin },
  section: { gap: spacing.lg },
  stack: { gap: spacing.lg },
  tight: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  centre: { alignItems: 'center' },
  small: { height: 220 },
  tall: { height: 620 },
  middle: { textAlign: 'center' },
  toast: { position: 'absolute', left: screenMargin, right: screenMargin },
  night: { flex: 1, justifyContent: 'center', gap: spacing.xxxl, padding: screenMargin },
  pairs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.lg },
  half: { width: '48%' },
  jars: { height: 300 },
  shelf: { position: 'absolute', left: 0, right: 0, bottom: 8 },
  jar: { position: 'absolute', bottom: 24 },
});
