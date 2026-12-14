jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

import { useSettingsStore } from '../settingsStore';

describe('settingsStore', () => {
  beforeEach(() => {
    useSettingsStore.setState({ soundEnabled: true, whatsNewSeenVersion: null });
  });

  test('defaults soundEnabled to true', () => {
    const state = useSettingsStore.getState();
    expect(state.soundEnabled).toBe(true);
  });

  test('setSoundEnabled updates sound setting', () => {
    useSettingsStore.getState().setSoundEnabled(false);
    expect(useSettingsStore.getState().soundEnabled).toBe(false);

    useSettingsStore.getState().setSoundEnabled(true);
    expect(useSettingsStore.getState().soundEnabled).toBe(true);
  });

  test('records the release whose What\'s New was seen', () => {
    useSettingsStore.getState().setWhatsNewSeenVersion('1.1');
    expect(useSettingsStore.getState().whatsNewSeenVersion).toBe('1.1');
  });

  describe('merge from saved state', () => {
    const merge = (saved: unknown) =>
      useSettingsStore.persist.getOptions().merge!(saved, useSettingsStore.getState()) as ReturnType<typeof useSettingsStore.getState>;

    test('a Hideout bought with gold counts as its intro seen, and the old key is dropped', () => {
      const merged = merge({ hideoutPurchased: true });
      expect(merged.hideoutIntroSeen).toBe(true);
      expect('hideoutPurchased' in merged).toBe(false);
    });

    test('a save that never bought the Hideout has not seen the intro', () => {
      expect(merge({ hideoutPurchased: false }).hideoutIntroSeen).toBe(false);
      expect(merge(undefined).hideoutIntroSeen).toBe(false);
    });

    test('a save from before What\'s New has not seen it', () => {
      expect(merge({ hideoutIntroSeen: true }).whatsNewSeenVersion).toBeNull();
    });

    test('a newer save keeps its own intro flag', () => {
      expect(merge({ hideoutIntroSeen: true }).hideoutIntroSeen).toBe(true);
    });
  });
});
