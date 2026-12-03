// Lets the app's stores and data modules load in plain Node.
import Module from 'module';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

const noopStorage = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
  clear: async () => undefined,
  getAllKeys: async () => [],
  multiGet: async () => [],
};

type Loader = (request: string, parent: unknown, isMain: boolean) => unknown;
const moduleWithLoad = Module as unknown as { _load: Loader };
const originalLoad = moduleWithLoad._load;
moduleWithLoad._load = function (request, parent, isMain) {
  if (request === '@react-native-async-storage/async-storage') {
    return { __esModule: true, default: noopStorage };
  }
  if (request.endsWith('.png')) return 0;
  return originalLoad.call(this, request, parent, isMain);
};
