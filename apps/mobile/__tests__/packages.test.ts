import lock from '../../../package-lock.json';

// Two copies of a package with native code crash the app at launch. The root package.json pins these with `overrides`.
test.each(['react-native-reanimated', 'react-native-worklets', 'react-native-gesture-handler'])(
  '%s is installed once, in the version Expo Go has',
  (name) => {
    const copies = Object.entries(lock.packages as Record<string, { version?: string }>)
      .filter(([path]) => path.endsWith(`node_modules/${name}`))
      .map(([, p]) => p.version);
    const wanted: string = require('expo/bundledNativeModules.json')[name];
    expect(copies).toHaveLength(1);
    expect(copies[0]!.split('.').slice(0, 2)).toEqual(wanted.replace(/^[~^]/, '').split('.').slice(0, 2));
  },
);
