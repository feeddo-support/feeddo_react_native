const Module = require('node:module');

const nativeListeners = new Map();
const storageMap = new Map();
const openedUrls = [];
const wsInstances = [];

const defaultHarness = {
  platformOS: 'ios',
  platformVersion: '17.4',
  dimensions: { width: 390, height: 844 },
  fetchHandler: null,
  nativeCore: {
    getDeviceInfo: async () => ({
      platform: 'ios',
      deviceModel: 'iPhone16,1',
      osVersion: '17.4',
      appVersion: '2.1.0',
      appBuildNumber: '42',
      packageName: 'dev.feeddo.example',
      locale: 'en_US',
      countryCode: 'US',
    }),
    pickImage: async () => ({
      uri: 'file:///tmp/photo.jpg',
      name: 'photo.jpg',
      type: 'image/jpeg',
    }),
    openVideoPlayer: async () => true,
    createNotificationChannel: async () => true,
    getInitialNotification: async () => null,
  },
  nativeApns: {
    initialize: async () => ({
      token: 'apns-token-123',
      initialNotification: null,
    }),
    requestNotificationPermissions: async () => ({ granted: true, error: null }),
    getNotificationSettings: async () => ({
      authorizationStatus: 'authorized',
      soundEnabled: true,
      badgeEnabled: true,
      alertEnabled: true,
    }),
    getDeviceToken: async () => 'apns-token-123',
    getInitialNotification: async () => null,
    registerForRemoteNotifications: async () => 'apns-token-123',
    unregisterForRemoteNotifications: async () => true,
    setForegroundNotificationPresentationOptions: async () => true,
    addListener: () => {},
    removeListeners: () => {},
  },
};

const harness = {
  ...defaultHarness,
  openedUrls,
  wsInstances,
  storageMap,
  emitApnsEvent(eventName, payload) {
    const callbacks = nativeListeners.get(eventName) || [];
    for (const cb of callbacks) {
      cb(payload);
    }
  },
  reset() {
    this.platformOS = 'ios';
    this.platformVersion = '17.4';
    this.dimensions = { width: 390, height: 844 };
    this.fetchHandler = null;
    openedUrls.length = 0;
    wsInstances.length = 0;
    storageMap.clear();
    nativeListeners.clear();
    this.nativeCore = { ...defaultHarness.nativeCore };
    this.nativeApns = { ...defaultHarness.nativeApns };
  },
};

globalThis.__feeddoTestHarness = harness;

class MockNativeEventEmitter {
  addListener(eventName, listener) {
    if (!nativeListeners.has(eventName)) {
      nativeListeners.set(eventName, new Set());
    }
    nativeListeners.get(eventName).add(listener);
    return {
      remove: () => {
        const set = nativeListeners.get(eventName);
        if (set) set.delete(listener);
      },
    };
  }

  removeAllListeners(eventName) {
    if (eventName) {
      nativeListeners.delete(eventName);
    } else {
      nativeListeners.clear();
    }
  }
}

const nativeCoreProxy = new Proxy(
  {},
  {
    get(_target, prop) {
      return (...args) => harness.nativeCore[prop](...args);
    },
  }
);

const nativeApnsProxy = new Proxy(
  {},
  {
    get(_target, prop) {
      return (...args) => harness.nativeApns[prop](...args);
    },
  }
);

const reactNativeMock = {
  Platform: {
    get OS() {
      return harness.platformOS;
    },
    get Version() {
      return harness.platformVersion;
    },
    select(spec) {
      if (harness.platformOS in spec) return spec[harness.platformOS];
      return spec.default;
    },
  },
  NativeModules: {
    FeeddoReactNative: nativeCoreProxy,
    FeeddoReactNativeApns: nativeApnsProxy,
  },
  NativeEventEmitter: MockNativeEventEmitter,
  Dimensions: {
    get: () => harness.dimensions,
  },
  Linking: {
    canOpenURL: async () => true,
    openURL: async (url) => {
      openedUrls.push(url);
      return true;
    },
  },
  StyleSheet: {
    create: (styles) => styles,
    flatten: (style) => style,
  },
  Appearance: {
    getColorScheme: () => 'light',
  },
  Alert: {
    alert: () => {},
  },
  AppState: {
    currentState: 'active',
    addEventListener: () => ({ remove: () => {} }),
  },
  View: 'View',
  Text: 'Text',
  TouchableOpacity: 'TouchableOpacity',
  ScrollView: 'ScrollView',
  ActivityIndicator: 'ActivityIndicator',
  Modal: 'Modal',
  SafeAreaView: 'SafeAreaView',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
};

const asyncStorageMock = {
  default: {
    getItem: async (key) => (storageMap.has(key) ? storageMap.get(key) : null),
    setItem: async (key, value) => {
      storageMap.set(key, String(value));
    },
    removeItem: async (key) => {
      storageMap.delete(key);
    },
  },
};

class MockWebSocket {
  constructor(url) {
    this.url = url;
    this.readyState = MockWebSocket.CONNECTING;
    this.sentMessages = [];
    this.onopen = null;
    this.onmessage = null;
    this.onerror = null;
    this.onclose = null;
    wsInstances.push(this);
  }
  send(data) {
    this.sentMessages.push(data);
  }
  close(code = 1000, reason = 'normal') {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) this.onclose({ code, reason });
  }
  triggerOpen() {
    this.readyState = MockWebSocket.OPEN;
    if (this.onopen) this.onopen({});
  }
  triggerMessage(data) {
    if (this.onmessage) {
      this.onmessage({ data: typeof data === 'string' ? data : JSON.stringify(data) });
    }
  }
}
MockWebSocket.CONNECTING = 0;
MockWebSocket.OPEN = 1;
MockWebSocket.CLOSING = 2;
MockWebSocket.CLOSED = 3;

globalThis.WebSocket = MockWebSocket;
globalThis.fetch = async (url, init = {}) => {
  if (!harness.fetchHandler) {
    throw new Error(`Unexpected fetch call to ${url} without harness.fetchHandler`);
  }
  const res = await harness.fetchHandler(String(url), init);
  return {
    ok: res.status >= 200 && res.status < 300,
    status: res.status ?? 200,
    json: async () => res.body,
    text: async () => (typeof res.body === 'string' ? res.body : JSON.stringify(res.body)),
  };
};

const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'react-native') {
    return reactNativeMock;
  }
  if (request === '@react-native-async-storage/async-storage') {
    return asyncStorageMock;
  }
  if (
    request === 'react-native-device-info' ||
    request === 'expo-device' ||
    request === 'expo-application' ||
    request === 'react-native-image-picker' ||
    request === 'expo-image-picker'
  ) {
    const err = new Error(`Cannot find module '${request}'`);
    err.code = 'MODULE_NOT_FOUND';
    throw err;
  }
  return originalLoad.call(this, request, parent, isMain);
};
