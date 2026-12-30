export const SIDEBAR_STORAGE_KEY = 'ds_portal_sidebar_collapsed_v1';
export const SIDEBAR_QUERY_PARAM = 'sidebar';

export type SidebarUrlState = 'closed' | 'open' | null;

// 해시 문자열에서 쿼리 스트링을 제외한 순수 경로만 추출 (예: '#/policy/order?sidebar=closed' -> 'policy/order')
export function stripHashQuery(
  hash: string = typeof window !== 'undefined' ? window.location.hash : ''
): string {
  return hash.replace(/^#\/?/, '').split('?')[0].trim();
}

// URL 해시 쿼리에서 sidebar 파라미터 파싱 (?sidebar=closed | ?sidebar=open)
export function parseSidebarParamFromHash(
  hash: string = typeof window !== 'undefined' ? window.location.hash : ''
): SidebarUrlState {
  const queryIdx = hash.indexOf('?');
  if (queryIdx === -1) return null;
  const params = new URLSearchParams(hash.slice(queryIdx + 1));
  const raw = (params.get(SIDEBAR_QUERY_PARAM) || '').trim().toLowerCase();
  if (
    raw === 'closed' ||
    raw === 'close' ||
    raw === 'collapsed' ||
    raw === '0' ||
    raw === 'false'
  ) {
    return 'closed';
  }
  if (
    raw === 'open' ||
    raw === 'opened' ||
    raw === 'expanded' ||
    raw === '1' ||
    raw === 'true'
  ) {
    return 'open';
  }
  return null;
}

// 브라우저 localStorage에 저장된 개인 마지막 사이드바 접힘 상태 조회 (기본값 false = 펼침)
export function readStoredSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

// 브라우저 localStorage에 개인 사이드바 접힘 상태 저장
export function writeStoredSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

// 방식 2 (개인 기억 병행): URL에 ?sidebar=closed / ?sidebar=open이 명시되면 URL 우선, 없으면 localStorage 개인 상태 유지
export function resolveSidebarCollapsed(
  hash: string = typeof window !== 'undefined' ? window.location.hash : ''
): boolean {
  const urlState = parseSidebarParamFromHash(hash);
  if (urlState === 'closed') return true;
  if (urlState === 'open') return false;
  return readStoredSidebarCollapsed();
}

// 대상 해시에 sidebar 파라미터 반영 (접힘이면 ?sidebar=closed 추가, 펼침이면 sidebar 파라미터 제거)
export function applySidebarParamToHash(
  targetHash: string,
  collapsed: boolean
): string {
  const normalized = targetHash.startsWith('#')
    ? targetHash
    : `#/${targetHash.replace(/^\/+/, '')}`;
  const queryIdx = normalized.indexOf('?');
  const pathPart = queryIdx === -1 ? normalized : normalized.slice(0, queryIdx);
  const params = new URLSearchParams(
    queryIdx === -1 ? '' : normalized.slice(queryIdx + 1)
  );

  if (collapsed) {
    params.set(SIDEBAR_QUERY_PARAM, 'closed');
  } else {
    params.delete(SIDEBAR_QUERY_PARAM);
  }

  const nextQuery = params.toString();
  return nextQuery ? `${pathPart}?${nextQuery}` : pathPart;
}

// 현재 URL의 sidebar 파라미터(?sidebar=closed 또는 ?sidebar=open)를 이동할 대상 해시에도 그대로 보존
export function preserveSidebarParamOnHash(
  targetHash: string,
  currentHash: string = typeof window !== 'undefined' ? window.location.hash : ''
): string {
  const normalized = targetHash.startsWith('#')
    ? targetHash
    : `#/${targetHash.replace(/^\/+/, '')}`;
  if (parseSidebarParamFromHash(normalized) !== null) {
    return normalized;
  }
  const currentSidebar = parseSidebarParamFromHash(currentHash);
  if (!currentSidebar) {
    return normalized;
  }
  const queryIdx = normalized.indexOf('?');
  const pathPart = queryIdx === -1 ? normalized : normalized.slice(0, queryIdx);
  const params = new URLSearchParams(
    queryIdx === -1 ? '' : normalized.slice(queryIdx + 1)
  );
  params.set(SIDEBAR_QUERY_PARAM, currentSidebar);
  const nextQuery = params.toString();
  return nextQuery ? `${pathPart}?${nextQuery}` : pathPart;
}
