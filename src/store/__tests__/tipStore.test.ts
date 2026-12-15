jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

import { useTipStore } from '../tipStore';

function resetStore(overrides = {}) {
  useTipStore.setState({ tip: null, upcoming: null, heistsSinceTip: 0, ...overrides });
}

describe('tipStore', () => {
  beforeEach(() => resetStore());

  test('afterHeist rolls an upcoming tip once the gap has passed, live after the next heist', () => {
    resetStore({ heistsSinceTip: 5 });
    useTipStore.getState().afterHeist(5, true, [], () => 0);
    expect(useTipStore.getState().upcoming).toEqual({ locationId: 'bank', bonus: 1_500 });
    expect(useTipStore.getState().tip).toBeNull();
    useTipStore.getState().afterHeist(5, true, [], () => 0);
    expect(useTipStore.getState().tip).toEqual({ locationId: 'bank', bonus: 1_500 });
  });

  test('afterHeist expires an active tip', () => {
    resetStore({ tip: { locationId: 'bank', bonus: 1_500 }, heistsSinceTip: 4 });
    useTipStore.getState().afterHeist(5, true, [], () => 0);
    expect(useTipStore.getState()).toMatchObject({ tip: null, heistsSinceTip: 0 });
  });

  test('resetTips clears everything', () => {
    resetStore({ tip: { locationId: 'bank', bonus: 1_500 }, heistsSinceTip: 4 });
    useTipStore.getState().resetTips();
    expect(useTipStore.getState()).toMatchObject({ tip: null, heistsSinceTip: 0 });
  });
});
