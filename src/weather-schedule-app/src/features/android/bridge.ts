import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { Schedule } from '../schedules/model';

export type NativeStatus = { notifications: boolean; exact: boolean; fullScreen: boolean; debug: boolean; scheduled: number; nextAlarmAt?: number; chooseSmsRecipient: boolean };
export type ReservationOutcome = 'scheduled' | 'blocked' | 'failed' | 'unconfirmed' | 'notNeeded';
export type AlarmSyncResult = NativeStatus & {
  reservations?: { id: string; date: string; due: number; outcome: ReservationOutcome }[];
};
export type AlarmAction = { key: string; id: string; date: string; due?: number; character?: string; action: 'before' | 'confirm' | 'photo' | 'skip' | 'call' };
export type ProofPhoto = { id: string; uri: string; capturedAt?: number };
type AccountScope = { accountId?: string };
type AllitEvents = {
  changed: undefined;
  voiceOutputChanged: undefined;
  recognitionProgress: { key: string; phase: 'listening' | 'partial' | 'processing'; text?: string };
  speechProgress: { key: string; phase: 'start' | 'range'; start?: number; end?: number };
};
type AllitEvent = keyof AllitEvents;
type ListenerHandle = PluginListenerHandle & { ready?: Promise<void> };

export type AndroidBridge = {
  status(): Promise<NativeStatus>;
  diagnostics(options: AccountScope): Promise<{ originAllowed: boolean; accountMatches: boolean }>;
  sync(options: AccountScope & { schedules: Schedule[]; force?: boolean; characterId?: string }): Promise<AlarmSyncResult>;
  requestNotifications(): Promise<NativeStatus>;
  openSettings(options: { kind: 'exact' | 'fullScreen' | 'notifications' }): Promise<void>;
  actions(options: AccountScope): Promise<{ items: AlarmAction[] }>;
  resolveVideoCall(options: AccountScope & { key: string; decision: 'photo' | 'skip' }): Promise<void>;
  acknowledge(options: AccountScope & { key: string }): Promise<void>;
  pickContact(options: AccountScope): Promise<{ name?: string; phone?: string }>;
  takePhoto(options: AccountScope & { facing: 'front' | 'back' }): Promise<Partial<ProofPhoto>>;
  photo(options: AccountScope & { id: string }): Promise<ProofPhoto>;
  restorePhoto(options: { accountId: string; id: string; base64: string }): Promise<ProofPhoto>;
  importLegacyPhoto(options: { accountId: string; sourceId: string; id: string }): Promise<{ copied: boolean }>;
  removePhoto(options: AccountScope & { id: string }): Promise<void>;
  compose(options: AccountScope & { id: string; phone: string; body: string }): Promise<{ opened: boolean }>;
  share(options: AccountScope & { id: string; body: string }): Promise<void>;
  recognize(): Promise<{ text?: string }>;
  voicePlaybackAllowed(): Promise<{ allowed: boolean }>;
  homeMicrophoneStatus(): Promise<{ granted: boolean }>;
  requestHomeMicrophone(): Promise<{ granted: boolean }>;
  recognizeOnHome(options: { key: string }): Promise<{ text?: string }>;
  stopHomeRecognition(options: { key: string }): Promise<void>;
  speak(options: { text: string; key?: string }): Promise<void>;
  stopVoice(options?: { key: string }): Promise<void>;
  testAlarm(options: { cancel: boolean }): Promise<NativeStatus>;
  addListener<K extends AllitEvent>(event: K, listener: (payload?: AllitEvents[K]) => void): Promise<ListenerHandle>;
  authGet(options: { key: string }): Promise<{ value?: string }>;
  authSet(options: { key: string; value?: string }): Promise<void>;
  authLaunch(options: { url: string }): Promise<void>;
  authRedirect(): Promise<{ redirect: string }>;
  authCallback(): Promise<{ url?: string }>;
  accountScope(options: { id?: string }): Promise<void>;
  purgeAccountFiles(options: { id: string }): Promise<void>;
};

// Capacitor captures the native method table at registration. Wait for the table before registering.
export function createAndroidBridge(platform: string, available: () => boolean,
  register: () => AndroidBridge, delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))) {
  if (platform !== 'android') return null;
  // Capacitor's proxy synthesizes a `then` method. A Promise must only resolve the wrapper.
  let allit: { bridge: AndroidBridge } | undefined;
  let connecting: Promise<{ bridge: AndroidBridge }> | undefined;
  type Payload = AllitEvents[AllitEvent];
  type Subscriber = (data?: Payload) => void;
  const listeners = new Map<AllitEvent, {
    callbacks: Set<Subscriber>; connecting: boolean; attached: boolean;
    ready: Promise<void>; markReady: () => void;
  }>();

  function connect() {
    if (allit) return Promise.resolve(allit);
    return connecting ??= (async () => {
      for (let attempt = 0; !available() && attempt < 20; attempt++) await delay(100);
      if (!available()) {
        console.warn('[AllitBridge] PLUGIN_UNAVAILABLE');
        throw new Error('Android 네이티브 연결을 열지 못했어요. (PLUGIN_UNAVAILABLE)');
      }
      return allit = { bridge: register() };
    })().finally(() => { connecting = undefined; });
  }

  async function addListener<K extends AllitEvent>(event: K, callback: (data?: AllitEvents[K]) => void): Promise<ListenerHandle> {
    let markReady = () => {};
    const entry = listeners.get(event) ?? {
      callbacks: new Set<Subscriber>(), connecting: false, attached: false,
      ready: new Promise<void>(resolve => { markReady = resolve; }), markReady,
    };
    listeners.set(event, entry);
    // Each subscription owns its cleanup, even when callers share the same callback.
    const subscriber = (data?: Payload) => callback(data as AllitEvents[K]);
    entry.callbacks.add(subscriber);
    if (!entry.connecting && !entry.attached) {
      entry.connecting = true;
      let recovered = !available();
      const emit = (data?: Payload) => {
        for (const listener of [...entry.callbacks]) {
          if (!entry.callbacks.has(listener)) continue;
          try { listener(data); }
          catch (error) { console.warn('[AllitBridge] Event callback failed', error instanceof Error ? error.name : 'Error'); }
        }
      };
      void (async () => {
        try {
          while (entry.callbacks.size) {
            try {
              const { bridge } = await connect();
              if (!entry.callbacks.size) return;
              // The native listener is shared for the WebView lifetime. Screen cleanup removes JS callbacks.
              await bridge.addListener(event, emit);
              entry.attached = true;
            entry.markReady();
              if (recovered) emit();
              return;
            } catch {
              recovered = true;
              if (entry.callbacks.size) await delay(1000);
            }
          }
        } finally { entry.connecting = false; }
      })();
    }
    return { ready: entry.ready, remove: async () => { entry.callbacks.delete(subscriber); } };
  }

  return new Proxy({ addListener } as AndroidBridge, {
    get(target, property: keyof AndroidBridge) {
      if (property === 'addListener') return target.addListener;
      return async (...args: unknown[]) => {
        const { bridge } = await connect();
        return Reflect.apply(bridge[property], bridge, args);
      };
    },
  });
}

export const android = createAndroidBridge(Capacitor.getPlatform(), () => Capacitor.isPluginAvailable('Allit'),
  () => registerPlugin<AndroidBridge>('Allit'));

export function photoSource(uri: string) { return Capacitor.convertFileSrc(uri); }
