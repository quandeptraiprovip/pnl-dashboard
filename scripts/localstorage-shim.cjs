const storageShim = {
  getItem() {
    return null;
  },
  setItem() {},
  removeItem() {},
  clear() {},
  key() {
    return null;
  },
  get length() {
    return 0;
  },
};

try {
  Object.defineProperty(globalThis, 'localStorage', {
    value: storageShim,
    configurable: true,
    writable: true,
  });
} catch {
  globalThis.localStorage = storageShim;
}
