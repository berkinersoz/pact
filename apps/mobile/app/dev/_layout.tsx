import { Redirect, Stack } from 'expo-router';

/** Screens for building the app. A release build leaves them at once. */
export default function DevLayout() {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="gallery" />
      <Stack.Screen name="sheet" options={{ presentation: 'formSheet', sheetGrabberVisible: true, sheetAllowedDetents: [0.6, 1], sheetCornerRadius: 36 }} />
    </Stack>
  );
}
