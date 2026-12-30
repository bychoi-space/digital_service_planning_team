import type {
  PublicAccessConfig,
  PublicAccessTabKey,
  PublicPageAccessRule,
  User,
} from '../types';
import { canManageUserPermissions } from '../constants/departments';
import { getSupabaseClient, isSupabaseEnabled } from './supabase';

export const PUBLIC_ACCESS_CLOUD_RECORD_ID = 'sys-public-access-store-v1';
export const PUBLIC_ACCESS_CLOUD_TITLE = 'PUBLIC_ACCESS_STORE';
export const PUBLIC_ACCESS_CACHE_KEY = 'ds_planning_public_access_v1';
export const PUBLIC_EDITOR_NAME_KEY = 'ds_planning_public_editor_name_v1';
export const PUBLIC_ACCESS_UPDATED_EVENT = 'ds-portal-public-access-updated';

export interface PublicPageDefinition {
  key: PublicAccessTabKey;
  label: string;
  hash: string;
  description: string;
  supportsEditToggle: boolean;
  defaultRule: PublicPageAccessRule;
}

export const PUBLIC_PAGE_DEFINITIONS: PublicPageDefinition[] = [
  {
    key: 'roadmap',
    label: '2027 연간 로드맵',
    hash: '#/roadmap',
    description: '2027년 핵심 과제 리스트, 52주 타임라인, 담당자별 투입 현황',
    supportsEditToggle: true,
    defaultRule: { enabled: true, allowEdit: true },
  },
  {
    key: 'overview',
    label: '서비스기획팀 안내',
    hash: '#/overview',
    description: '팀 비전·미션, 파트별 R&R, 핵심 업무 프로세스 소개',
    supportsEditToggle: false,
    defaultRule: { enabled: false },
  },
  {
    key: 'ojt',
    label: '유관부서 협업 OJT',
    hash: '#/ojt',
    description: '유관부서 대상 업무 요청 절차, 협업 트랙 및 사례 가이드',
    supportsEditToggle: false,
    defaultRule: { enabled: false },
  },
  {
    key: 'policy',
    label: '시선닷컴 정책서',
    hash: '#/policy',
    description: '상품·회원·주문·전시·클레임·알림톡 프론트 운영 정책 기준',
    supportsEditToggle: false,
    defaultRule: { enabled: false },
  },
  {
    key: 'tasks',
    label: '서비스기획 업무 관리',
    hash: '#/tasks',
    description: '기획·디자인·퍼블리싱 파트별 과제 진행 현황 및 산출물 링크',
    supportsEditToggle: false,
    defaultRule: { enabled: false },
  },
  {
    key: 'vacations',
    label: '팀 통합 일정',
    hash: '#/schedule',
    description: '팀 업무 일정 및 휴가 캘린더 (KPI 일정 제외)',
    supportsEditToggle: false,
    defaultRule: { enabled: false },
  },
  {
    key: 'onboarding',
    label: '신규 입사자 온보딩',
    hash: '#/onboarding',
    description: '입사 1일차~4주차 서비스기획팀 온보딩 체크리스트',
    supportsEditToggle: false,
    defaultRule: { enabled: false },
  },
];

export const LOCKED_PRIVATE_PAGE_DEFINITIONS: Array<{
  key: string;
  label: string;
  hash: string;
  reason: string;
}> = [
  {
    key: 'work_info',
    label: '업무 관련 정보',
    hash: '#/work-info',
    reason: '사내 계정·와이파이·어드민 접속 정보 포함',
  },
  {
    key: 'kpi',
    label: 'KPI 목표 및 평가',
    hash: '#/kpi',
    reason: '개인 목표·다면평가·임원 평가 점수 포함',
  },
  {
    key: 'audit',
    label: '권한 설정 및 감사 로그',
    hash: '#/audit',
    reason: '계정 권한·비밀번호 관리·시스템 변경 이력 포함',
  },
  {
    key: 'design_vote',
    label: '디자인 시안 투표 관리',
    hash: '#/design-vote',
    reason: '투표 생성·마감·응답 관리 화면 (참여 페이지 #/vote는 상시 공개)',
  },
];

const CONFIGURABLE_TAB_SET = new Set<string>(
  PUBLIC_PAGE_DEFINITIONS.map((def) => def.key)
);

export function isConfigurablePublicTab(tab: string): tab is PublicAccessTabKey {
  return CONFIGURABLE_TAB_SET.has(tab);
}

export function buildDefaultPublicAccessConfig(): PublicAccessConfig {
  const pages = {} as Record<PublicAccessTabKey, PublicPageAccessRule>;
  PUBLIC_PAGE_DEFINITIONS.forEach((def) => {
    pages[def.key] = {
      enabled: def.defaultRule.enabled,
      ...(def.supportsEditToggle
        ? { allowEdit: Boolean(def.defaultRule.allowEdit) }
        : {}),
    };
  });
  return { pages };
}

export function normalizePublicAccessConfig(raw: unknown): PublicAccessConfig {
  const defaults = buildDefaultPublicAccessConfig();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const obj = raw as Record<string, unknown>;
  const rawPages =
    obj.pages && typeof obj.pages === 'object'
      ? (obj.pages as Record<string, unknown>)
      : {};

  const pages = { ...defaults.pages };
  PUBLIC_PAGE_DEFINITIONS.forEach((def) => {
    const entry = rawPages[def.key];
    if (entry && typeof entry === 'object') {
      const rec = entry as Record<string, unknown>;
      const enabled =
        typeof rec.enabled === 'boolean' ? rec.enabled : def.defaultRule.enabled;
      if (def.supportsEditToggle) {
        const allowEdit =
          typeof rec.allowEdit === 'boolean'
            ? rec.allowEdit
            : Boolean(def.defaultRule.allowEdit);
        pages[def.key] = { enabled, allowEdit };
      } else {
        pages[def.key] = { enabled };
      }
    }
  });

  return {
    pages,
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : undefined,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

export function buildPublicPageUrl(hash: string): string {
  const normalizedHash = hash.startsWith('#') ? hash : `#/${hash.replace(/^\/+/, '')}`;
  if (typeof window === 'undefined') {
    return normalizedHash;
  }
  return `${window.location.origin}${window.location.pathname}${normalizedHash}`;
}

export function getStoredPublicEditorName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(PUBLIC_EDITOR_NAME_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredPublicEditorName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = name.trim();
    if (clean) {
      window.localStorage.setItem(PUBLIC_EDITOR_NAME_KEY, clean);
    } else {
      window.localStorage.removeItem(PUBLIC_EDITOR_NAME_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function buildPublicGuestUser(editorName?: string): User {
  const cleanName = (editorName ?? getStoredPublicEditorName()).trim();
  return {
    id: 'guest-public',
    name: cleanName || '시선 구성원',
    role: 'viewer',
    department: '비로그인 접속',
    position: '시선인터내셔널 구성원',
    email: '',
    avatarColor: '#2563eb',
  };
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export class PublicAccessService {
  private static inflightFetch: Promise<PublicAccessConfig> | null = null;
  private static lastFetchedAt = 0;

  public static getCachedConfig(): PublicAccessConfig {
    if (typeof window === 'undefined') {
      return buildDefaultPublicAccessConfig();
    }
    try {
      const raw = window.localStorage.getItem(PUBLIC_ACCESS_CACHE_KEY);
      if (!raw) return buildDefaultPublicAccessConfig();
      return normalizePublicAccessConfig(JSON.parse(raw));
    } catch {
      return buildDefaultPublicAccessConfig();
    }
  }

  private static writeCachedConfig(config: PublicAccessConfig): void {
    if (typeof window === 'undefined') return;
    try {
      const nextSerialized = JSON.stringify(config);
      const prevSerialized = window.localStorage.getItem(PUBLIC_ACCESS_CACHE_KEY);
      if (prevSerialized !== nextSerialized) {
        window.localStorage.setItem(PUBLIC_ACCESS_CACHE_KEY, nextSerialized);
        window.dispatchEvent(new CustomEvent(PUBLIC_ACCESS_UPDATED_EVENT));
      }
    } catch {
      // ignore storage errors
    }
  }

  public static async fetchRemoteConfig(options?: {
    force?: boolean;
  }): Promise<PublicAccessConfig> {
    const now = Date.now();
    if (!options?.force && this.lastFetchedAt > 0 && now - this.lastFetchedAt < 15000) {
      return this.getCachedConfig();
    }

    if (this.inflightFetch) {
      return this.inflightFetch;
    }

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      return this.getCachedConfig();
    }

    this.inflightFetch = (async () => {
      try {
        const { data, error } = await client
          .from('audit_logs')
          .select('summary, actor_name, timestamp')
          .eq('id', PUBLIC_ACCESS_CLOUD_RECORD_ID)
          .maybeSingle();

        if (error) {
          console.warn('[PublicAccessService] fetch error:', error.message);
          return this.getCachedConfig();
        }

        if (!data || typeof data.summary !== 'string') {
          const defaults = buildDefaultPublicAccessConfig();
          this.lastFetchedAt = Date.now();
          this.writeCachedConfig(defaults);
          return defaults;
        }

        const parsed = JSON.parse(data.summary);
        const normalized = normalizePublicAccessConfig({
          ...parsed,
          updatedBy: parsed?.updatedBy || data.actor_name || undefined,
          updatedAt: parsed?.updatedAt || data.timestamp || undefined,
        });
        this.lastFetchedAt = Date.now();
        this.writeCachedConfig(normalized);
        return normalized;
      } catch (err) {
        console.warn('[PublicAccessService] parse error:', err);
        return this.getCachedConfig();
      } finally {
        this.inflightFetch = null;
      }
    })();

    return this.inflightFetch;
  }

  public static async saveConfig(params: {
    pages: Record<PublicAccessTabKey, PublicPageAccessRule>;
    actor: User;
    changeSummary: string;
  }): Promise<{ success: boolean; config: PublicAccessConfig; message: string }> {
    const { pages, actor, changeSummary } = params;
    const current = this.getCachedConfig();

    if (!canManageUserPermissions(actor)) {
      return {
        success: false,
        config: current,
        message: '비로그인 공개 화면 설정은 권한 관리자(최범열)만 변경할 수 있습니다.',
      };
    }

    const nowIso = new Date().toISOString();
    const nextConfig = normalizePublicAccessConfig({
      pages,
      updatedBy: actor.name,
      updatedAt: nowIso,
    });

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      this.writeCachedConfig(nextConfig);
      return {
        success: true,
        config: nextConfig,
        message: '비로그인 공개 설정을 로컬에 반영했습니다.',
      };
    }

    const { error } = await client.from('audit_logs').upsert({
      id: PUBLIC_ACCESS_CLOUD_RECORD_ID,
      entity_type: 'auth',
      entity_id: 'sys-public-access',
      entity_title: PUBLIC_ACCESS_CLOUD_TITLE,
      action: 'UPDATE',
      actor_id: actor.id || 'admin',
      actor_name: actor.name,
      actor_role: actor.role,
      timestamp: nowIso,
      summary: JSON.stringify(nextConfig),
    });

    if (error) {
      return {
        success: false,
        config: current,
        message: `공개 설정 저장 실패: ${error.message}`,
      };
    }

    this.lastFetchedAt = Date.now();
    this.writeCachedConfig(nextConfig);

    // 실제 감사 로그에도 변경 이력 기록
    try {
      await client.from('audit_logs').insert({
        id: generateId('audit'),
        entity_type: 'auth',
        entity_id: 'public-access-config',
        entity_title: '비로그인 공개 화면 설정',
        action: 'UPDATE',
        actor_id: actor.id || 'admin',
        actor_name: actor.name,
        actor_role: actor.role,
        timestamp: nowIso,
        summary: changeSummary,
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ds-portal-audit-updated'));
      }
    } catch (logErr) {
      console.warn('[PublicAccessService] audit log write skipped:', logErr);
    }

    return {
      success: true,
      config: nextConfig,
      message: changeSummary,
    };
  }
}
