import type { AndroidBridge, NativeStatus } from '../android/bridge';

type PermissionBridge = Pick<AndroidBridge, 'status' | 'requestNotifications' | 'homeMicrophoneStatus' | 'openSettings'>;
type RequestMicrophone = (accountId: string, signal: AbortSignal) => Promise<boolean>;
type PermissionStatus = { alarms: NativeStatus; microphone?: boolean };

export function createAccessPermissions(bridge: PermissionBridge | null, requestMicrophone: RequestMicrophone) {
  let requesting: Promise<PermissionStatus | undefined> | undefined;
  let pending: Promise<PermissionStatus | undefined> | undefined;

  function singleFlight(task: () => Promise<PermissionStatus | undefined>) {
    return pending ??= task().finally(() => { pending = undefined; });
  }

  async function snapshot(includeMicrophone: boolean) {
    if (!bridge) return;
    const alarms = await bridge.status();
    const microphone = includeMicrophone ? (await bridge.homeMicrophoneStatus()).granted : undefined;
    return { alarms, microphone };
  }

  return {
    refresh: (includeMicrophone = false) => requesting ?? singleFlight(() => snapshot(includeMicrophone)),
    request(accountId: string | undefined, signal: AbortSignal) {
      return requesting ??= (async () => {
        await pending?.catch(() => {});
        if (!bridge || signal.aborted) return;
        const before = await bridge.status();
        if (signal.aborted) return;
        // Native also checks the runtime permission separately from app/channel settings.
        if (!before.notifications) await bridge.requestNotifications();
        if (signal.aborted) return;
        if (accountId && !(await bridge.homeMicrophoneStatus()).granted && !signal.aborted) {
          await requestMicrophone(accountId, signal);
        }
        if (!signal.aborted) return snapshot(!!accountId);
      })().finally(() => { requesting = undefined; });
    },
    openExactSettings: async () => {
      if (bridge && !(await bridge.status()).exact) await bridge.openSettings({ kind: 'exact' });
    },
  };
}
