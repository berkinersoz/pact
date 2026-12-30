// Gestures and motion: no native side in tests. Mocking the runtime holder keeps Gesture Handler from asking for one.
require('react-native-gesture-handler/jestSetup');
require('react-native-reanimated').setUpTests();
jest.mock('react-native-worklets', () => ({
  ...jest.requireActual('react-native-worklets'),
  getUIRuntimeHolder: () => ({}),
}));

// Test env: fixed Supabase settings and an in-memory AsyncStorage. No network.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
