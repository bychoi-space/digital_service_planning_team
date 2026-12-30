import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { PublicAccessConfig, PublicAccessTabKey, User } from './types';
import { PlanningStorageService } from './services/storage';
import {
  PUBLIC_ACCESS_UPDATED_EVENT,
  PUBLIC_PAGE_DEFINITIONS,
  PublicAccessService,
  buildPublicGuestUser,
  buildPublicPageUrl,
  getStoredPublicEditorName,
  isConfigurablePublicTab,
  setStoredPublicEditorName,
} from './services/publicAccessService';
import {
  applySidebarParamToHash,
  parseSidebarParamFromHash,
  preserveSidebarParamOnHash,
  resolveSidebarCollapsed,
  stripHashQuery,
  writeStoredSidebarCollapsed,
} from './utils/hashUrl';
import {
  resolveViewerModeBadgeText,
  resolveMobileViewerBadgeText,
} from './constants/departments';
import { LoginPage } from './components/auth/LoginPage';
import { OverviewView } from './components/OverviewView';
import { RoadmapView } from './components/RoadmapView';
import { TasksView } from './components/TasksView';
import { VacationsView } from './components/VacationsView';
import { KpiView } from './components/KpiView';
import { WorkInfoView } from './components/WorkInfoView';
import { OnboardingView } from './components/OnboardingView';
import { OjtGuideView } from './components/OjtGuideView';
import { PolicyView } from './components/PolicyView';
import { DesignVoteView } from './components/DesignVoteView';
import { PublicDesignVotePage } from './components/vote/PublicDesignVotePage';
import { AuditLogsView } from './components/AuditLogsView';
import { PdfExportModal } from './components/pdf/PdfExportModal';
import {
  Compass,
  CalendarRange,
  CheckSquare,
  Calendar,
  Target,
  BookOpen,
  UserPlus,
  Handshake,
  BookMarked,
  Vote,
  ShieldAlert,
  Eye,
  Check,
  AlertTriangle,
  Info,
  FileDown,
  LogIn,
  LogOut,
  KeyRound,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Copy,
  Loader2,
  User as UserIcon,
  X,
} from 'lucide-react';

type NavTab =
  | 'overview'
  | 'roadmap'
  | 'tasks'
  | 'vacations'
  | 'kpi'
  | 'work_info'
  | 'onboarding'
  | 'ojt'
  | 'policy'
  | 'design_vote'
  | 'audit';
type AuthMode = 'login' | 'register';

// 비로그인 외부 참여자도 접근 가능한 공개 디자인 투표 해시(#/vote 또는 #/vote/:pollId) 파싱
function parsePublicVoteFromHash(
  hash: string = typeof window !== 'undefined' ? window.location.hash : ''
): { isVoteRoute: boolean; pollId: string } {
  const raw = hash.replace(/^#\/?/, '').split('?')[0].trim();
  const lower = raw.toLowerCase();
  if (lower === 'vote') {
    return { isVoteRoute: true, pollId: '' };
  }
  if (lower.startsWith('vote/')) {
    const rawId = raw.slice(5).replace(/^\/+|\/+$/g, '').trim();
    try {
      return { isVoteRoute: true, pollId: decodeURIComponent(rawId) };
    } catch {
      return { isVoteRoute: true, pollId: rawId };
    }
  }
  return { isVoteRoute: false, pollId: '' };
}

function isAuthHash(hash: string = typeof window !== 'undefined' ? window.location.hash : ''): boolean {
  const cleanHash = stripHashQuery(hash).toLowerCase();
  return cleanHash === 'login' || cleanHash === 'register' || cleanHash === 'signup';
}

function parseAuthModeFromHash(hash: string = typeof window !== 'undefined' ? window.location.hash : ''): AuthMode {
  const cleanHash = stripHashQuery(hash).toLowerCase();
  if (cleanHash === 'register' || cleanHash === 'signup') return 'register';
  return 'login';
}

// URL 해시로부터 명시된 탭만 파싱 (빈 해시·로그인·회원가입 해시는 null 반환)
function parseExplicitTabFromHash(
  hash: string = typeof window !== 'undefined' ? window.location.hash : ''
): NavTab | null {
  if (typeof window === 'undefined') return null;
  const cleanHash = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase().trim();
  if (!cleanHash || cleanHash === 'login' || cleanHash === 'register' || cleanHash === 'signup') {
    return null;
  }
  if (cleanHash === 'overview' || cleanHash.startsWith('overview/')) return 'overview';
  if (cleanHash === 'roadmap' || cleanHash.startsWith('roadmap/')) return 'roadmap';
  if (cleanHash === 'tasks' || cleanHash.startsWith('tasks/')) return 'tasks';
  if (cleanHash === 'schedule' || cleanHash === 'vacations' || cleanHash.startsWith('schedule/')) return 'vacations';
  if (cleanHash === 'kpi' || cleanHash === 'kpis' || cleanHash.startsWith('kpi/')) return 'kpi';
  if (
    cleanHash === 'work-info' ||
    cleanHash === 'work_info' ||
    cleanHash === 'info' ||
    cleanHash.startsWith('work-info/')
  ) {
    return 'work_info';
  }
  if (cleanHash === 'onboarding' || cleanHash.startsWith('onboarding/')) {
    return 'onboarding';
  }
  if (
    cleanHash === 'ojt' ||
    cleanHash === 'collab-ojt' ||
    cleanHash.startsWith('ojt/')
  ) {
    return 'ojt';
  }
  if (
    cleanHash === 'policy' ||
    cleanHash === 'policies' ||
    cleanHash.startsWith('policy/')
  ) {
    return 'policy';
  }
  if (
    cleanHash === 'design-vote' ||
    cleanHash === 'design_vote' ||
    cleanHash.startsWith('design-vote/')
  ) {
    return 'design_vote';
  }
  if (cleanHash === 'audit' || cleanHash === 'logs' || cleanHash.startsWith('audit/')) return 'audit';
  return null;
}

// URL 해시로부터 현재 탭 파싱 (새로고침, 서브라우트 및 쿼리 파라미터 지원)
function parseTabFromHash(hash: string = typeof window !== 'undefined' ? window.location.hash : ''): NavTab {
  return parseExplicitTabFromHash(hash) ?? 'overview';
}

function tabToHash(tab: NavTab): string {
  if (tab === 'vacations') return '#/schedule';
  if (tab === 'work_info') return '#/work-info';
  if (tab === 'design_vote') return '#/design-vote';
  return `#/${tab}`;
}

const NAV_LABELS: Record<NavTab, string> = {
  overview: '서비스기획팀 안내',
  roadmap: '2027 연간 로드맵',
  tasks: '서비스기획 업무 관리',
  vacations: '팀 통합 일정',
  kpi: 'KPI 목표 및 평가',
  work_info: '업무 관련 정보',
  onboarding: '신규 입사자 온보딩',
  ojt: '유관부서 협업 OJT',
  policy: '시선닷컴 정책서',
  design_vote: '디자인 시안 투표',
  audit: '권한 설정 및 감사 로그',
};

const TAB_TITLES: Record<NavTab, string> = {
  overview: NAV_LABELS.overview,
  roadmap: NAV_LABELS.roadmap,
  tasks: NAV_LABELS.tasks,
  vacations: NAV_LABELS.vacations,
  kpi: NAV_LABELS.kpi,
  work_info: NAV_LABELS.work_info,
  onboarding: NAV_LABELS.onboarding,
  ojt: NAV_LABELS.ojt,
  policy: NAV_LABELS.policy,
  design_vote: NAV_LABELS.design_vote,
  audit: NAV_LABELS.audit,
};

const AUTH_TITLES: Record<AuthMode, string> = {
  login: '서비스기획팀 업무포털 | 로그인',
  register: '서비스기획팀 업무포털 | 회원가입',
};

export function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    PlanningStorageService.initialize();
    return PlanningStorageService.isLoggedIn();
  });

  const [currentUser, setCurrentUser] = useState<User>(() => {
    PlanningStorageService.initialize();
    return PlanningStorageService.getCurrentUser();
  });

  const [activeTab, setActiveTabState] = useState<NavTab>(() => parseTabFromHash());
  const [authMode, setAuthMode] = useState<AuthMode>(() => parseAuthModeFromHash());
  const [currentHash, setCurrentHash] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.hash : ''
  );
  const [publicVoteRoute, setPublicVoteRoute] = useState<{
    isVoteRoute: boolean;
    pollId: string;
  }>(() => parsePublicVoteFromHash());
  const [publicAccessConfig, setPublicAccessConfig] = useState<PublicAccessConfig>(() =>
    PublicAccessService.getCachedConfig()
  );
  const [hasResolvedPublicConfig, setHasResolvedPublicConfig] = useState<boolean>(false);
  const [publicEditorName, setPublicEditorName] = useState<string>(() =>
    getStoredPublicEditorName()
  );
  const [copiedPublicUrl, setCopiedPublicUrl] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return resolveSidebarCollapsed(window.location.hash);
  });
  const pendingDeepHashRef = useRef<string | null>(null);

  const handlePublicEditorNameChange = useCallback((nextName: string) => {
    setPublicEditorName(nextName);
    setStoredPublicEditorName(nextName);
  }, []);

  const publicGuestUser = useMemo<User>(
    () => buildPublicGuestUser(publicEditorName),
    [publicEditorName]
  );

  // 현재 해시가 비로그인 공개 허용 화면인지 계산
  const explicitHashTab = useMemo(
    () => parseExplicitTabFromHash(currentHash),
    [currentHash]
  );

  const isCheckingPublicAccess = useMemo(() => {
    if (isAuthenticated || publicVoteRoute.isVoteRoute) return false;
    if (!explicitHashTab || !isConfigurablePublicTab(explicitHashTab)) return false;
    if (publicAccessConfig.pages[explicitHashTab]?.enabled) return false;
    return !hasResolvedPublicConfig;
  }, [
    isAuthenticated,
    publicVoteRoute.isVoteRoute,
    explicitHashTab,
    publicAccessConfig,
    hasResolvedPublicConfig,
  ]);

  const activePublicTab: PublicAccessTabKey | null = useMemo(() => {
    if (isAuthenticated || publicVoteRoute.isVoteRoute) return null;
    if (!explicitHashTab || !isConfigurablePublicTab(explicitHashTab)) return null;
    return publicAccessConfig.pages[explicitHashTab]?.enabled ? explicitHashTab : null;
  }, [isAuthenticated, publicVoteRoute.isVoteRoute, explicitHashTab, publicAccessConfig]);

  const enabledPublicTabs = useMemo(
    () =>
      PUBLIC_PAGE_DEFINITIONS.filter((def) => publicAccessConfig.pages[def.key]?.enabled),
    [publicAccessConfig]
  );

  const handleToggleDesktopSidebar = () => {
    const nextCollapsed = !isSidebarCollapsed;
    setIsSidebarCollapsed(nextCollapsed);
    writeStoredSidebarCollapsed(nextCollapsed);
    if (typeof window !== 'undefined' && isAuthenticated && !publicVoteRoute.isVoteRoute) {
      const current = window.location.hash || tabToHash(activeTab);
      const nextHash = applySidebarParamToHash(current, nextCollapsed);
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
      setCurrentHash(nextHash);
    }
  };

  const isViewer = currentUser.role === 'viewer';

  // URL Hash 변경 함수 (브라우저 히스토리, 사이드바 파라미터 및 타이틀 동기화)
  const navigateTo = (tab: NavTab) => {
    const baseHash = tabToHash(tab);
    const targetHash = isSidebarCollapsed
      ? applySidebarParamToHash(baseHash, true)
      : preserveSidebarParamOnHash(baseHash, window.location.hash);
    setPublicVoteRoute({ isVoteRoute: false, pollId: '' });
    if (window.location.hash !== targetHash) {
      window.location.assign(targetHash);
    }
    setActiveTabState(tab);
    setIsMobileMenuOpen(false);
    document.title = TAB_TITLES[tab] || '서비스기획팀 업무포털';
  };

  // 로그인/회원가입 모드 전환 시 URL 해시 동기화
  const handleAuthModeChange = (mode: AuthMode) => {
    setAuthMode(mode);
    const targetHash = `#/${mode}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    document.title = AUTH_TITLES[mode];
  };

  // 비로그인 공개 화면 설정 원격 동기화 및 변경 이벤트 구독
  useEffect(() => {
    let active = true;
    const syncLocalConfig = () => {
      setPublicAccessConfig(PublicAccessService.getCachedConfig());
    };
    window.addEventListener(PUBLIC_ACCESS_UPDATED_EVENT, syncLocalConfig);

    void PublicAccessService.fetchRemoteConfig()
      .then((remoteConfig) => {
        if (active) {
          setPublicAccessConfig(remoteConfig);
        }
      })
      .finally(() => {
        if (active) {
          setHasResolvedPublicConfig(true);
        }
      });

    return () => {
      active = false;
      window.removeEventListener(PUBLIC_ACCESS_UPDATED_EVENT, syncLocalConfig);
    };
  }, []);

  // 인증 상태 및 브라우저 뒤로가기/앞으로가기/URL 직접 입력(F5) 감지
  useEffect(() => {
    const syncRouteWithAuth = () => {
      const hashNow = window.location.hash;
      setCurrentHash(hashNow);
      const pubVote = parsePublicVoteFromHash(hashNow);
      setPublicVoteRoute(pubVote);

      // 비로그인·로그인 여부와 무관하게 공개 투표 경로(#/vote, #/vote/:id)는 리다이렉트 없이 그대로 열람 허용
      if (pubVote.isVoteRoute) {
        return;
      }

      if (!isAuthenticated) {
        const explicitTab = parseExplicitTabFromHash(hashNow);
        if (explicitTab && isConfigurablePublicTab(explicitTab)) {
          const isEnabled = Boolean(publicAccessConfig.pages[explicitTab]?.enabled);
          if (isEnabled) {
            setActiveTabState(explicitTab);
            document.title = TAB_TITLES[explicitTab] || '서비스기획팀 업무포털';
            return;
          }
          if (!hasResolvedPublicConfig) {
            // 원격 공개 설정 확인 중에는 해시를 유지한 채 대기
            return;
          }
        }

        if (isAuthHash(hashNow)) {
          const mode = parseAuthModeFromHash(hashNow);
          setAuthMode(mode);
          document.title = AUTH_TITLES[mode];
        } else {
          // 비로그인 상태에서 비공개 딥링크(#/kpi/detail/..., #/work-info 등) 접근 시 전체 해시 보존 후 #/login으로 이동
          if (hashNow && hashNow !== '#' && hashNow !== '#/') {
            pendingDeepHashRef.current = hashNow;
            setActiveTabState(parseTabFromHash(hashNow));
          }
          window.history.replaceState(null, '', '#/login');
          setCurrentHash('#/login');
          setAuthMode('login');
          document.title = AUTH_TITLES.login;
        }
      } else {
        const urlSidebarState = parseSidebarParamFromHash(hashNow);
        const nextCollapsed = resolveSidebarCollapsed(hashNow);
        setIsSidebarCollapsed(nextCollapsed);

        if (!hashNow || hashNow === '#' || hashNow === '#/' || isAuthHash(hashNow)) {
          const baseHash = tabToHash(activeTab);
          const targetHash =
            urlSidebarState === 'open'
              ? preserveSidebarParamOnHash(baseHash, hashNow)
              : nextCollapsed
                ? applySidebarParamToHash(baseHash, true)
                : baseHash;
          window.history.replaceState(null, '', targetHash);
          setCurrentHash(targetHash);
          document.title = TAB_TITLES[activeTab] || '서비스기획팀 업무포털';
        } else {
          const parsed = parseTabFromHash(hashNow);
          setActiveTabState(parsed);
          // 방식 2: URL에 명시 파라미터가 없고 개인 기억이 접힘 상태라면 URL에도 ?sidebar=closed 동기화
          if (urlSidebarState === null && nextCollapsed) {
            const syncedHash = applySidebarParamToHash(hashNow, true);
            if (window.location.hash !== syncedHash) {
              window.history.replaceState(null, '', syncedHash);
            }
            setCurrentHash(syncedHash);
          }
          document.title = TAB_TITLES[parsed] || '서비스기획팀 업무포털';
        }
      }
    };

    syncRouteWithAuth();

    window.addEventListener('hashchange', syncRouteWithAuth);
    return () => window.removeEventListener('hashchange', syncRouteWithAuth);
  }, [isAuthenticated, activeTab, publicAccessConfig, hasResolvedPublicConfig]);

  // 비로그인 공개 화면 진입 시 해당 화면에 필요한 최소 데이터만 격리 동기화
  useEffect(() => {
    if (isAuthenticated || !activePublicTab) return;
    void PlanningStorageService.syncPublicSliceForTab(activePublicTab);
  }, [isAuthenticated, activePublicTab]);

  // 로그인 상태이거나 로그인 화면에 있을 때만 Supabase 전체 동기화 수행 (공개 페이지 단독 접근 시 내부 데이터 완전 격리)
  const shouldRunFullPortalSync =
    isAuthenticated ||
    (!publicVoteRoute.isVoteRoute && !activePublicTab && !isCheckingPublicAccess);

  useEffect(() => {
    const refreshCurrentUserFromStore = () => {
      if (PlanningStorageService.isLoggedIn()) {
        const syncedUser = PlanningStorageService.getCurrentUser();
        if (syncedUser.id && syncedUser.name) {
          setCurrentUser((prev) =>
            prev.id === syncedUser.id &&
            prev.name === syncedUser.name &&
            prev.role === syncedUser.role &&
            prev.kpiRole === syncedUser.kpiRole &&
            prev.department === syncedUser.department &&
            prev.position === syncedUser.position
              ? prev
              : syncedUser
          );
        } else {
          PlanningStorageService.logout();
          setIsAuthenticated(false);
        }
      }
    };

    window.addEventListener('ds-portal-users-updated', refreshCurrentUserFromStore);
    if (shouldRunFullPortalSync) {
      void PlanningStorageService.syncFromSupabase().then(() => {
        refreshCurrentUserFromStore();
      });
    }

    return () => {
      window.removeEventListener('ds-portal-users-updated', refreshCurrentUserFromStore);
    };
  }, [shouldRunFullPortalSync]);

  // 토스트 메시지 관리
  const [toasts, setToasts] = useState<{ id: string; msg: string; type: 'success' | 'error' | 'info' }[]>([]);

  const showToast = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const handleOpenPortalLoginFromPublic = () => {
    if (activePublicTab) {
      pendingDeepHashRef.current = window.location.hash || tabToHash(activePublicTab);
    }
    setAuthMode('login');
    window.location.hash = '#/login';
    document.title = AUTH_TITLES.login;
  };

  const handleCopyCurrentPublicLink = async () => {
    if (!activePublicTab) return;
    const shareUrl = buildPublicPageUrl(tabToHash(activePublicTab));
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedPublicUrl(true);
      showToast(`${NAV_LABELS[activePublicTab]} 공유 링크를 복사했습니다.`, 'success');
      window.setTimeout(() => setCopiedPublicUrl(false), 2000);
    } catch {
      window.prompt('아래 링크를 복사해 주세요.', shareUrl);
    }
  };

  const handleNavigatePublicTab = (tab: PublicAccessTabKey) => {
    if (!publicAccessConfig.pages[tab]?.enabled) {
      showToast('해당 메뉴는 포털 로그인 후 이용할 수 있습니다.', 'info');
      return;
    }
    const targetHash = tabToHash(tab);
    if (window.location.hash !== targetHash) {
      window.location.assign(targetHash);
    }
    setActiveTabState(tab);
  };

  // 내 비밀번호 변경 모달 상태 (초기값 항상 빈 값 유지)
  const [isPwChangeModalOpen, setIsPwChangeModalOpen] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [newPasswordConfirmInput, setNewPasswordConfirmInput] = useState('');

  const handleOpenPwChangeModal = () => {
    setCurrentPasswordInput('');
    setNewPasswordInput('');
    setNewPasswordConfirmInput('');
    setIsMobileMenuOpen(false);
    setIsPwChangeModalOpen(true);
  };

  const handleSavePwChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPasswordInput) {
      showToast('현재 비밀번호를 입력해 주세요.', 'error');
      return;
    }
    if (!newPasswordInput) {
      showToast('새 비밀번호를 입력해 주세요.', 'error');
      return;
    }
    if (newPasswordInput !== newPasswordConfirmInput) {
      showToast('새 비밀번호와 비밀번호 확인이 일치하지 않습니다.', 'error');
      return;
    }

    const result = await PlanningStorageService.changeMyPassword({
      userId: currentUser.id,
      currentPassword: currentPasswordInput,
      newPassword: newPasswordInput,
    });

    if (result.success) {
      setCurrentUser(PlanningStorageService.getCurrentUser());
      setIsPwChangeModalOpen(false);
      showToast(result.message, 'success');
    } else {
      showToast(result.message, 'error');
    }
  };

  // 로그인 성공 콜백 (비로그인 중 진입했던 딥링크가 있으면 그대로 복원)
  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    const savedDeepHash = pendingDeepHashRef.current;
    pendingDeepHashRef.current = null;
    if (savedDeepHash && !isAuthHash(savedDeepHash)) {
      const targetTab = parseTabFromHash(savedDeepHash);
      const nextCollapsed = resolveSidebarCollapsed(savedDeepHash);
      const urlSidebarState = parseSidebarParamFromHash(savedDeepHash);
      const restoredHash =
        urlSidebarState === null && nextCollapsed
          ? applySidebarParamToHash(savedDeepHash, true)
          : savedDeepHash;
      setIsSidebarCollapsed(nextCollapsed);
      window.location.assign(restoredHash);
      setActiveTabState(targetTab);
      document.title = TAB_TITLES[targetTab] || '서비스기획팀 업무포털';
    } else {
      navigateTo(activeTab);
    }
    showToast(`${user.name}님 환영합니다! (${user.department})`, 'success');
  };

  // 로그아웃 처리
  const handleLogout = () => {
    PlanningStorageService.logout();
    setCurrentUser(PlanningStorageService.getCurrentUser());
    setIsAuthenticated(false);
    setIsMobileMenuOpen(false);
    setActiveTabState('overview');
    setAuthMode('login');
    window.location.hash = '#/login';
    document.title = AUTH_TITLES.login;
    showToast('안전하게 로그아웃되었습니다.', 'info');
  };

  // 0. 누구나 접근 가능한 공개 디자인 투표 경로 (#/vote 또는 #/vote/:pollId)
  if (publicVoteRoute.isVoteRoute) {
    return (
      <PublicDesignVotePage
        pollId={publicVoteRoute.pollId}
        isPortalAuthenticated={isAuthenticated}
        onBackToPortal={() => navigateTo('design_vote')}
        onSelectPollId={(id) => {
          window.location.hash = `#/vote/${encodeURIComponent(id)}`;
        }}
      />
    );
  }

  // 0-B. 비로그인 상태에서 원격 공개 설정을 확인 중인 경우 (신규 공개 화면 딥링크 깜빡임 방지)
  if (isCheckingPublicAccess) {
    return (
      <div className="public-page-shell">
        <div className="public-page-checking">
          <Loader2 size={28} className="roadmap-spin" />
          <span>화면 접근 권한을 확인하는 중입니다...</span>
        </div>
      </div>
    );
  }

  // 0-C. 관리자가 비로그인 공개 ON으로 설정한 화면 (독립 쉘 — 내부 메뉴·민감 데이터 완전 격리)
  if (!isAuthenticated && activePublicTab) {
    const roadmapPublicEditable = Boolean(
      publicAccessConfig.pages.roadmap?.allowEdit ?? true
    );

    return (
      <div className="public-page-shell">
        <header className="public-page-topbar">
          <div className="public-page-topbar-inner">
            <div className="public-page-brand-group">
              <div className="dv-brand-row">
                <span className="dv-team-pill">서비스기획팀</span>
                <span className="dv-brand-divider" />
                <h1 className="page-title public-page-title">
                  {NAV_LABELS[activePublicTab]}
                </h1>
              </div>

              {enabledPublicTabs.length > 1 && (
                <nav className="public-page-nav-pills" aria-label="공개 화면 전환">
                  {enabledPublicTabs.map((def) => (
                    <button
                      key={def.key}
                      type="button"
                      className={`public-page-nav-pill ${
                        activePublicTab === def.key ? 'is-active' : ''
                      }`}
                      onClick={() => handleNavigatePublicTab(def.key)}
                    >
                      {def.label}
                    </button>
                  ))}
                </nav>
              )}
            </div>

            <div className="public-page-actions">
              {activePublicTab === 'roadmap' && roadmapPublicEditable && (
                <label className="public-editor-name-box" title="수정 이력에 표시될 작성자 성명 (선택 입력)">
                  <UserIcon size={15} className="public-editor-name-icon" />
                  <input
                    type="text"
                    value={publicEditorName}
                    onChange={(e) => handlePublicEditorNameChange(e.target.value)}
                    placeholder="작성자명 (선택)"
                    className="public-editor-name-input"
                    aria-label="작성자명 선택 입력"
                  />
                </label>
              )}

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void handleCopyCurrentPublicLink()}
              >
                {copiedPublicUrl ? <Check size={15} /> : <Copy size={15} />}
                <span>{copiedPublicUrl ? '링크 복사됨' : '링크 복사'}</span>
              </button>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleOpenPortalLoginFromPublic}
              >
                <LogIn size={15} />
                <span>포털 로그인</span>
              </button>
            </div>
          </div>
        </header>

        <main className="public-page-main">
          {activePublicTab === 'roadmap' && (
            <RoadmapView
              currentUser={publicGuestUser}
              onShowToast={showToast}
              isPublicAccess
              canEdit={roadmapPublicEditable}
              publicEditorName={publicEditorName}
              onPublicEditorNameChange={handlePublicEditorNameChange}
            />
          )}
          {activePublicTab === 'overview' && <OverviewView />}
          {activePublicTab === 'ojt' && (
            <OjtGuideView
              onNavigate={(tab) => handleNavigatePublicTab(tab)}
            />
          )}
          {activePublicTab === 'policy' && (
            <PolicyView
              currentUser={publicGuestUser}
              isViewer
              onShowToast={showToast}
            />
          )}
          {activePublicTab === 'tasks' && (
            <TasksView
              currentUser={publicGuestUser}
              isViewer
              onShowToast={showToast}
            />
          )}
          {activePublicTab === 'vacations' && (
            <VacationsView
              currentUser={publicGuestUser}
              isViewer
              isPublicAccess
              onShowToast={showToast}
              onNavigateToTasks={() => handleNavigatePublicTab('tasks')}
            />
          )}
          {activePublicTab === 'onboarding' && (
            <OnboardingView
              currentUser={publicGuestUser}
              isViewer
              onShowToast={showToast}
            />
          )}
        </main>

        {/* 플로팅 토스트 알림 */}
        <div className="toast-container">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`toast ${
                toast.type === 'success'
                  ? 'toast-success'
                  : toast.type === 'error'
                  ? 'toast-error'
                  : 'toast-info'
              }`}
            >
              {toast.type === 'success' && <Check size={16} />}
              {toast.type === 'error' && <AlertTriangle size={16} />}
              {toast.type === 'info' && <Info size={16} />}
              <span>{toast.msg}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 1. 인증되지 않은 상태이면 독립된 로그인/회원가입 페이지 표시 (#/login 또는 #/register)
  if (!isAuthenticated) {
    return (
      <>
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          initialMode={authMode}
          onModeChange={handleAuthModeChange}
        />
        {/* 플로팅 토스트 알림 */}
        <div className="toast-container">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`toast ${
                toast.type === 'success'
                  ? 'toast-success'
                  : toast.type === 'error'
                  ? 'toast-error'
                  : 'toast-info'
              }`}
            >
              {toast.type === 'success' && <Check size={16} />}
              {toast.type === 'error' && <AlertTriangle size={16} />}
              {toast.type === 'info' && <Info size={16} />}
              <span>{toast.msg}</span>
            </div>
          ))}
        </div>
      </>
    );
  }

  // 2. 인증 완료 시 메인 포털 대시보드 표시
  return (
    <div className={`app-container ${isSidebarCollapsed ? 'is-sidebar-collapsed' : ''}`}>
      {/* 모바일 드로어 오픈 시 배경 딤드 오버레이 */}
      {isMobileMenuOpen && (
        <div
          className="mobile-sidebar-backdrop"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* 1. 사이드바 내비게이션 (모바일에서는 좌측 슬라이드 드로어로 동작) */}
      <aside className={`app-sidebar ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand-group">
            <div className="brand-title">
              서비스기획팀 업무포털
            </div>
          </div>
          <button
            type="button"
            className="mobile-drawer-close-btn"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="메뉴 닫기"
            title="메뉴 닫기"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <a
            href="#/overview"
            className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('overview');
            }}
          >
            <Compass size={18} />
            <span>{NAV_LABELS.overview}</span>
          </a>

          <a
            href="#/roadmap"
            className={`nav-item ${activeTab === 'roadmap' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('roadmap');
            }}
          >
            <CalendarRange size={18} />
            <span>{NAV_LABELS.roadmap}</span>
          </a>

          <a
            href="#/tasks"
            className={`nav-item ${activeTab === 'tasks' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('tasks');
            }}
          >
            <CheckSquare size={18} />
            <span>{NAV_LABELS.tasks}</span>
          </a>

          <a
            href="#/schedule"
            className={`nav-item ${activeTab === 'vacations' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('vacations');
            }}
          >
            <Calendar size={18} />
            <span>{NAV_LABELS.vacations}</span>
          </a>

          <a
            href="#/kpi"
            className={`nav-item ${activeTab === 'kpi' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('kpi');
            }}
          >
            <Target size={18} />
            <span>{NAV_LABELS.kpi}</span>
          </a>

          <a
            href="#/work-info"
            className={`nav-item ${activeTab === 'work_info' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('work_info');
            }}
          >
            <BookOpen size={18} />
            <span>{NAV_LABELS.work_info}</span>
          </a>

          <a
            href="#/onboarding"
            className={`nav-item ${activeTab === 'onboarding' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('onboarding');
            }}
          >
            <UserPlus size={18} />
            <span>{NAV_LABELS.onboarding}</span>
          </a>

          <a
            href="#/ojt"
            className={`nav-item ${activeTab === 'ojt' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('ojt');
            }}
          >
            <Handshake size={18} />
            <span>{NAV_LABELS.ojt}</span>
          </a>

          <a
            href="#/policy"
            className={`nav-item ${activeTab === 'policy' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('policy');
            }}
          >
            <BookMarked size={18} />
            <span>{NAV_LABELS.policy}</span>
          </a>

          <a
            href="#/design-vote"
            className={`nav-item ${activeTab === 'design_vote' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('design_vote');
            }}
          >
            <Vote size={18} />
            <span>{NAV_LABELS.design_vote}</span>
          </a>

          <div className="sidebar-divider" />

          <a
            href="#/audit"
            className={`nav-item ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              navigateTo('audit');
            }}
          >
            <ShieldAlert size={18} />
            <span>{NAV_LABELS.audit}</span>
          </a>
        </nav>

        <div className="sidebar-mobile-footer">
          <div className="sidebar-mobile-user">
            <strong>{currentUser.name}</strong> ({currentUser.department})
          </div>
          {isViewer && (
            <div className="sidebar-mobile-viewer-badge">
              <Eye size={14} /> {resolveMobileViewerBadgeText(currentUser)}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              setIsPdfModalOpen(true);
            }}
            className="btn btn-primary sidebar-mobile-pdf-btn"
          >
            <FileDown size={14} /> PDF 다운로드
          </button>
          <button
            type="button"
            onClick={handleOpenPwChangeModal}
            className="btn btn-secondary sidebar-mobile-pw-btn"
          >
            <KeyRound size={14} /> 내 비밀번호 변경
          </button>
        </div>
      </aside>

      {/* 2. 메인 컨텐츠 영역 */}
      <main className="app-main">
        {/* 상단 탑바 (모바일: 좌측 햄버거 / 중앙 페이지명 / 우측 로그아웃 3열 대칭 구조) */}
        <header className="app-topbar">
          <div className="topbar-mobile-left">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="mobile-hamburger-btn"
              aria-label="메뉴 열기"
              title="메뉴 열기"
            >
              <Menu size={20} />
            </button>
          </div>

          <div className="topbar-left">
            <button
              type="button"
              onClick={handleToggleDesktopSidebar}
              className="desktop-sidebar-toggle-btn"
              aria-label={isSidebarCollapsed ? '사이드바 펼치기' : '사이드바 접기'}
              title={isSidebarCollapsed ? '사이드바 펼치기' : '사이드바 접기'}
            >
              {isSidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <h1 className="page-title">{NAV_LABELS[activeTab]}</h1>
            {isViewer && activeTab !== 'roadmap' && (
              <div className="viewer-mode-alert">
                <Eye size={14} /> {resolveViewerModeBadgeText(currentUser)}
              </div>
            )}
          </div>

          <div className="topbar-right">
            <span className="topbar-user-info">
              <strong className="topbar-user-name">{currentUser.name}</strong> ({currentUser.department})
            </span>
            <button
              type="button"
              onClick={() => setIsPdfModalOpen(true)}
              className="btn btn-primary topbar-pdf-btn"
              title="포털 화면 PDF 다운로드"
            >
              <FileDown size={15} />
              <span className="topbar-pdf-btn-text">PDF 다운로드</span>
            </button>
            <button
              type="button"
              onClick={handleOpenPwChangeModal}
              className="btn btn-secondary topbar-pw-btn"
              title="내 비밀번호 변경"
            >
              <KeyRound size={14} /> 비밀번호 변경
            </button>
            <button
              onClick={handleLogout}
              className="btn btn-secondary topbar-logout-btn"
              title="로그아웃"
            >
              <LogOut size={14} /> 로그아웃
            </button>
          </div>
        </header>

        {/* 본문 화면 렌더링 */}
        <div className="content-body">
          {activeTab === 'overview' && <OverviewView />}
          {activeTab === 'roadmap' && (
            <RoadmapView
              currentUser={currentUser}
              onShowToast={showToast}
              isPublicShareEnabled={Boolean(publicAccessConfig.pages.roadmap?.enabled)}
            />
          )}
          {activeTab === 'tasks' && (
            <TasksView
              currentUser={currentUser}
              isViewer={isViewer}
              onShowToast={showToast}
            />
          )}
          {activeTab === 'vacations' && (
            <VacationsView
              currentUser={currentUser}
              isViewer={isViewer}
              onShowToast={showToast}
              onNavigateToTasks={() => navigateTo('tasks')}
            />
          )}
          {activeTab === 'kpi' && (
            <KpiView
              currentUser={currentUser}
              isViewer={isViewer}
              onShowToast={showToast}
            />
          )}
          {activeTab === 'work_info' && (
            <WorkInfoView
              currentUser={currentUser}
              isViewer={isViewer}
              onShowToast={showToast}
            />
          )}
          {activeTab === 'onboarding' && (
            <OnboardingView
              currentUser={currentUser}
              isViewer={isViewer}
              onShowToast={showToast}
            />
          )}
          {activeTab === 'ojt' && (
            <OjtGuideView
              onNavigate={(tab) => navigateTo(tab)}
            />
          )}
          {activeTab === 'policy' && (
            <PolicyView
              currentUser={currentUser}
              isViewer={isViewer}
              onShowToast={showToast}
            />
          )}
          {activeTab === 'design_vote' && (
            <DesignVoteView
              currentUser={currentUser}
              isViewer={isViewer}
              onShowToast={showToast}
            />
          )}
          {activeTab === 'audit' && (
            <AuditLogsView
              currentUser={currentUser}
              onShowToast={showToast}
              onUserUpdated={(updatedUser) => setCurrentUser(updatedUser)}
            />
          )}
        </div>
      </main>

      {/* 내 비밀번호 변경 모달 */}
      {isPwChangeModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsPwChangeModalOpen(false)}
        >
          <div
            className="modal-box app-pw-modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title">내 비밀번호 변경</h3>
              <button
                type="button"
                onClick={() => setIsPwChangeModalOpen(false)}
                className="tasks-modal-close-btn"
                aria-label="모달 닫기"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSavePwChange}
              autoComplete="off"
              className="tasks-modal-form"
            >
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label login-form-label">
                    <Lock size={14} className="login-label-icon" /> 현재 비밀번호 *
                  </label>
                  <input
                    type="password"
                    required
                    readOnly
                    onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                    autoComplete="new-password"
                    placeholder="현재 비밀번호 입력"
                    value={currentPasswordInput}
                    onChange={(e) => setCurrentPasswordInput(e.target.value)}
                    className="form-input"
                  />
                </div>

                <div className="tasks-form-grid-2">
                  <div className="form-group">
                    <label className="form-label login-form-label">
                      <KeyRound size={14} className="login-label-icon" /> 새 비밀번호 *
                    </label>
                    <input
                      type="password"
                      required
                      readOnly
                      onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                      autoComplete="new-password"
                      placeholder="새 비밀번호 입력"
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      className="form-input"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label login-form-label">
                      <Check size={14} className="login-label-icon" /> 새 비밀번호 확인 *
                    </label>
                    <input
                      type="password"
                      required
                      readOnly
                      onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
                      autoComplete="new-password"
                      placeholder="새 비밀번호 재입력"
                      value={newPasswordConfirmInput}
                      onChange={(e) => setNewPasswordConfirmInput(e.target.value)}
                      className="form-input"
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => setIsPwChangeModalOpen(false)}
                  className="btn btn-secondary"
                >
                  취소
                </button>
                <button type="submit" className="btn btn-primary">
                  비밀번호 변경 저장
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 포털 화면 선택형 PDF 다운로드 모달 */}
      <PdfExportModal
        key={currentUser.id}
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        currentUser={currentUser}
        isViewer={isViewer}
        activeTab={activeTab}
        onShowToast={showToast}
      />

      {/* 3. 플로팅 토스트 알림 컨테이너 */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast ${
              toast.type === 'success'
                ? 'toast-success'
                : toast.type === 'error'
                ? 'toast-error'
                : 'toast-info'
            }`}
          >
            {toast.type === 'success' && <Check size={16} />}
            {toast.type === 'error' && <AlertTriangle size={16} />}
            {toast.type === 'info' && <Info size={16} />}
            <span>{toast.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
