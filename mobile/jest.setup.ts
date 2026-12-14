// Native modules do not exist in Node: replace them with their official mocks.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// Reanimated runs its animations on the JS thread in tests (react-native-reanimated docs).
require('react-native-reanimated').setUpTests();
