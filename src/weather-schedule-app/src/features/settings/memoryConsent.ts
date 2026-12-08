/*
 * 대화 기억 동의 상태와 설정 화면을 잇는 연결 지점.
 * 상태 다섯 가지는 허소윤 님 모듈(conversationMemoryPolicy.ts의 MemoryConsent)과 같다.
 * 저장·철회 기능은 그 모듈이 맡는다. 그 작업이 integration에 들어오면 memoryConsentLink에 연결하고,
 * 그전에는 화면이 '준비 중'으로 보여서 실제로 꺼지지 않는 스위치를 보여 주지 않는다.
 */
export type MemoryState = 'confirmed' | 'denied' | 'undecided' | 'withdrawn' | 'lookup-failed';
export type MemoryView = MemoryState | 'unavailable';

export interface MemoryConsentLink {
  read(accountId: string): Promise<MemoryState>;
  /** 'granted' = 동의하고 켜기, 'withdrawn' = 동의 철회 */
  set(accountId: string, decision: 'granted' | 'withdrawn'): Promise<void>;
}

/** 통합 때 허소윤 님 모듈(createConversationRpc의 setConsent 등)로 채운다. */
export const memoryConsentLink: MemoryConsentLink | null = null;

/** 설정 목록 옆에 붙는 짧은 상태 */
export function memoryMenuDetail(view: MemoryView) {
  if (view === 'unavailable') return '준비 중';
  if (view === 'confirmed') return '켜짐';
  if (view === 'lookup-failed') return '확인 필요';
  return '꺼짐';
}

export const MEMORY_POLICY = ['대화 원문은 30일 동안 보관해요', '요약 기억은 동의하는 동안 보관해요', '언제든 끄거나 다시 켤 수 있어요'];

export const MEMORY_TEXT: Record<MemoryView, { title: string; sub: string; status: string }> = {
  confirmed: { title: '대화를 기억하고 있어요', sub: '캐릭터가 지난 이야기를 기억해서\n더 자연스럽게 대화해요.', status: '기억 기능 켜짐' },
  undecided: { title: '대화를 기억하지 않아요', sub: '켜면 캐릭터가 지난 이야기를\n기억해서 대화할 수 있어요.', status: '기억 기능 꺼짐' },
  denied: { title: '대화를 기억하지 않아요', sub: '켜면 캐릭터가 지난 이야기를\n기억해서 대화할 수 있어요.', status: '기억 기능 꺼짐' },
  withdrawn: { title: '대화를 기억하지 않아요', sub: '동의를 철회했어요. 언제든\n다시 켤 수 있어요.', status: '기억 기능 꺼짐' },
  'lookup-failed': { title: '상태를 확인하지 못했어요', sub: '인터넷 연결을 확인하고\n다시 시도해 주세요.', status: '상태 확인 필요' },
  unavailable: { title: '대화 기억 준비 중이에요', sub: '기능이 연결되면 이 화면에서\n켜고 끌 수 있어요.', status: '연결 준비 중' },
};
