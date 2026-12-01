/*
 * 웹(브라우저)에서 폰 기능 대신 쓰는 부품. 시연용 웹 링크와 웹으로 들어온 사용자를 위한 것이다.
 * 안드로이드 앱(APK)에서는 쓰지 않는다. 앱은 허소윤 님 android 브리지(카메라·정시 알람·전화번호부)를 그대로 쓴다.
 *
 * - 사진 인증: 카메라 대신 갤러리에서 사진 고르기 (pickPhotoFromGallery)
 * - 알람: 앱을 열어 둔 동안에만 정해진 시각에 화면 알람 (startForegroundAlarms)
 * - 가족 공유: 공유하기 창으로 카톡·문자에 사진 보내기 (sharePhoto)
 *
 * 모양은 브리지의 ProofPhoto({ id, uri, capturedAt })와 같게 맞춰서, 통합 때 브리지 자리에 바로 끼울 수 있다.
 */

export type WebPhoto = { id: string; uri: string; capturedAt: number };
export type WebAlarm = { key: string; at: number };

/** 웹에서 이 부품을 쓸 수 있는지 (브라우저 화면일 때만) */
export const webDeviceAvailable = () => typeof document !== 'undefined' && typeof window !== 'undefined';

const photos = new Map<string, WebPhoto>();
let sequence = 0;

/** 갤러리(또는 폰 브라우저에서는 카메라·갤러리 선택 창)에서 사진 한 장 고르기. 취소하면 undefined */
export function pickPhotoFromGallery(now: () => number = Date.now): Promise<WebPhoto | undefined> {
  if (!webDeviceAvailable()) return Promise.resolve(undefined);
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    let settled = false;
    const finish = (photo?: WebPhoto) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(photo);
    };
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return finish();
      void shrink(file).then(dataUrl).then(uri => {
        const photo = { id: `web-${now()}-${++sequence}`, uri, capturedAt: now() };
        photos.set(photo.id, photo);
        keep(photo);
        finish(photo);
      }).catch(() => finish());
    });
    input.addEventListener('cancel', () => finish());
    document.body.appendChild(input);
    input.click();
  });
}

/** 서버 사진 한도(1MB) 안으로 줄인다. 큰 쪽을 1600px 이하로, 화질을 조금씩 낮춰 본다. 실패하면 원본 그대로 */
async function shrink(file: Blob, limit = 1_000_000): Promise<Blob> {
  if (file.size <= limit || typeof createImageBitmap === 'undefined') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    for (const quality of [0.85, 0.7, 0.55, 0.4]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (blob && blob.size <= limit) return blob;
    }
  } catch { /* 원본을 쓴다 */ }
  return file;
}

/** 사진을 글자(data URL)로 바꿔 둔다. 새로 고침해도 달력·기록에서 다시 볼 수 있게 브라우저에 보관한다. */
function dataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
const storeKey = (id: string) => `allit-web-photo:${id}`;
function keep(photo: WebPhoto) {
  // 브라우저 저장 공간이 꽉 차면 이번 화면에서만 쓴다.
  try { localStorage.setItem(storeKey(photo.id), JSON.stringify(photo)); } catch { /* 보관 생략 */ }
}

/** 고른 사진 다시 불러오기 (브리지의 photo({ id })와 같은 역할) */
export function webPhoto(id: string): WebPhoto | undefined {
  const cached = photos.get(id);
  if (cached) return cached;
  try {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(storeKey(id)) : null;
    if (!stored) return undefined;
    const photo = JSON.parse(stored) as WebPhoto;
    photos.set(id, photo);
    return photo;
  } catch { return undefined; }
}

/** 고른 사진 지우기 */
export function removeWebPhoto(id: string) {
  const photo = photos.get(id);
  if (photo?.uri.startsWith('blob:') && typeof URL !== 'undefined') URL.revokeObjectURL(photo.uri);
  photos.delete(id);
  try { if (typeof localStorage !== 'undefined') localStorage.removeItem(storeKey(id)); } catch { /* 없음 */ }
}

/** 공유하기 창으로 사진과 글 보내기. 공유 창을 못 열면 false */
export async function sharePhoto(id: string, text: string): Promise<boolean> {
  const photo = webPhoto(id);
  const nav = typeof navigator !== 'undefined' ? navigator as Navigator & { canShare?(data: ShareData): boolean } : undefined;
  if (!photo || !nav?.share) return false;
  try {
    const blob = await (await fetch(photo.uri)).blob();
    const file = new File([blob], '인증사진.jpg', { type: blob.type || 'image/jpeg' });
    const data: ShareData = nav.canShare?.({ files: [file] }) ? { files: [file], text } : { text };
    await nav.share(data);
    return true;
  } catch { return false; }
}

/** 지금부터 울릴 알람만 남기고 시각 순서로 정리 (이미 지난 알람은 graceMs 안이면 바로 울린다) */
export function upcomingAlarms(alarms: WebAlarm[], now: number, graceMs = 10 * 60_000) {
  return alarms.filter(alarm => alarm.at >= now - graceMs).sort((a, b) => a.at - b.at);
}

type Timers = { set(fn: () => void, ms: number): unknown; clear(handle: unknown): void };
const browserTimers: Timers = { set: (fn, ms) => setTimeout(fn, ms), clear: handle => clearTimeout(handle as ReturnType<typeof setTimeout>) };
/** setTimeout은 약 24.8일보다 길면 바로 실행되어 버리므로 하루 단위로 나눠 기다린다 */
const MAX_WAIT = 24 * 60 * 60_000;

/**
 * 앱(브라우저 탭)을 열어 둔 동안 정해진 시각에 onRing을 부른다. 같은 알람은 한 번만 울린다.
 * 화면을 껐다 켜면(탭이 다시 보이면) 그사이 지난 알람을 확인한다. 반환값을 부르면 모두 멈춘다.
 */
export function startForegroundAlarms(alarms: WebAlarm[], onRing: (key: string) => void,
  now: () => number = Date.now, timers: Timers = browserTimers, graceMs = 10 * 60_000) {
  const rung = new Set<string>();
  const handles = new Map<string, unknown>();
  const ring = (key: string) => {
    handles.delete(key);
    if (rung.has(key)) return;
    rung.add(key);
    onRing(key);
  };
  const arm = () => {
    const current = now();
    for (const alarm of upcomingAlarms(alarms, current, graceMs)) {
      if (rung.has(alarm.key) || handles.has(alarm.key)) continue;
      const wait = Math.max(0, alarm.at - current);
      handles.set(alarm.key, timers.set(() => {
        if (wait > MAX_WAIT) { handles.delete(alarm.key); arm(); }
        else ring(alarm.key);
      }, Math.min(wait, MAX_WAIT)));
    }
  };
  const recheck = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    for (const handle of handles.values()) timers.clear(handle);
    handles.clear();
    arm();
  };
  arm();
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', recheck);
  return () => {
    for (const handle of handles.values()) timers.clear(handle);
    handles.clear();
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', recheck);
  };
}

/**
 * 사진 인증 화면에서 브리지 카메라 자리에 끼우는 웹용 카메라.
 * take = 갤러리(폰 브라우저에서는 카메라 선택 가능)에서 고르기, remove = 지우기, share = 공유하기 창.
 */
export const webCamera = {
  take: () => pickPhotoFromGallery(),
  remove: async (id: string) => removeWebPhoto(id),
  share: (id: string, text: string) => sharePhoto(id, text),
  photo: async (id: string) => {
    const photo = webPhoto(id);
    if (!photo) throw new Error('이 브라우저에 남아 있는 사진이 없어요. 앱을 새로 열면 웹에서 고른 사진은 사라져요.');
    return photo;
  },
};

/** 일정 목록에서 오늘·내일 울릴 웹 알람 만들기 (알림 켠 일정, 아직 완료하지 않은 것만). 시각은 한국 시간 기준 */
export function webAlarmsFor<S extends { id: string; hour: number; minute: number; notificationsEnabled: boolean; completedDates: string[] }>(
  schedules: S[], days: string[], occurs: (schedule: S, day: string) => boolean) {
  const alarms: (WebAlarm & { schedule: S; date: string })[] = [];
  for (const date of days) for (const schedule of schedules) {
    if (!schedule.notificationsEnabled || schedule.completedDates.includes(date) || !occurs(schedule, date)) continue;
    const at = Date.parse(`${date}T${String(schedule.hour).padStart(2, '0')}:${String(schedule.minute).padStart(2, '0')}:00+09:00`);
    alarms.push({ key: `web-${schedule.id}@${date}`, at, schedule, date });
  }
  return alarms;
}
