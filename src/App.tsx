import { useState, useEffect, useRef } from 'react';
import type { User } from './types';
import { PlanningStorageService } from './services/storage';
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
  LogOut,
  KeyRound,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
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
  const cleanHash = hash.replace(/^#\/?/, '').toLowerCase().trim();
  return cleanHash === 'login' || cleanHash === 'register' || cleanHash === 'signup';
}

function parseAuthModeFromHash(hash: string = typeof window !== 'undefined' ? window.location.hash : ''): AuthMode {
  const cleanHash = hash.replace(/^#\/?/, '').toLowerCase().trim();
  if (cleanHash === 'register' || cleanHash === 'signup') return 'register';
  return 'login';
}

// URL 해시로부터 현재 탭 파싱 (새로고침, 서브라우트 및 쿼리 파라미터 지원)
function parseTabFromHash(hash: string = typeof window !== 'undefined' ? window.location.hash : ''): NavTab {
  if (typeof window === 'undefined') return 'overview';
  const cleanHash = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase().trim();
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
  return 'overview';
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
  const [publicVoteRoute, setPublicVoteRoute] = useState<{
    isVoteRoute: boolean;
    pollId: string;
  }>(() => parsePublicVoteFromHash());
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('ds_portal_sidebar_collapsed_v1') === '1';
  });
  const pendingDeepHashRef = useRef<string | null>(null);

  const handleToggleDesktopSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('ds_portal_sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const isViewer = currentUser.role === 'viewer';

  // URL Hash 변경 함수 (브라우저 히스토리 및 타이틀 동기화)
  const navigateTo = (tab: NavTab) => {
    const targetHash = tabToHash(tab);
    setPublicVoteRoute({ isVoteRoute: false, pollId: '' });
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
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

  // 인증 상태 및 브라우저 뒤로가기/앞으로가기/URL 직접 입력(F5) 감지
  useEffect(() => {
    const syncRouteWithAuth = () => {
      const currentHash = window.location.hash;
      const pubVote = parsePublicVoteFromHash(currentHash);
      setPublicVoteRoute(pubVote);

      // 비로그인·로그인 여부와 무관하게 공개 투표 경로(#/vote, #/vote/:id)는 리다이렉트 없이 그대로 열람 허용
      if (pubVote.isVoteRoute) {
        return;
      }

      if (!isAuthenticated) {
        if (isAuthHash(currentHash)) {
          const mode = parseAuthModeFromHash(currentHash);
          setAuthMode(mode);
          document.title = AUTH_TITLES[mode];
        } else {
          // 비로그인 상태에서 딥링크(#/kpi/detail/..., #/tasks/..., #/policy/... 등) 접근 시 전체 해시 보존 후 #/login으로 이동
          if (currentHash && currentHash !== '#' && currentHash !== '#/') {
            pendingDeepHashRef.current = currentHash;
            setActiveTabState(parseTabFromHash(currentHash));
          }
          window.history.replaceState(null, '', '#/login');
          setAuthMode('login');
          document.title = AUTH_TITLES.login;
        }
      } else {
        if (!currentHash || currentHash === '#' || currentHash === '#/' || isAuthHash(currentHash)) {
          const targetHash = tabToHash(activeTab);
          window.history.replaceState(null, '', targetHash);
          document.title = TAB_TITLES[activeTab] || '서비스기획팀 업무포털';
        } else {
          const parsed = parseTabFromHash(currentHash);
          setActiveTabState(parsed);
          document.title = TAB_TITLES[parsed] || '서비스기획팀 업무포털';
        }
      }
    };

    syncRouteWithAuth();

    window.addEventListener('hashchange', syncRouteWithAuth);
    return () => window.removeEventListener('hashchange', syncRouteWithAuth);
  }, [isAuthenticated, activeTab]);

  // 마운트 시 Supabase 원격 DB와 1회 온디맨드 동기화 (전체 컨텐츠 강제 리마운트 제거)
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
    // 비로그인 공개 투표 페이지 단독 접근 시에는 내부 포털 데이터 전체 동기화를 생략하여 격리성 강화
    if (PlanningStorageService.isLoggedIn() || !parsePublicVoteFromHash().isVoteRoute) {
      void PlanningStorageService.syncFromSupabase().then(() => {
        refreshCurrentUserFromStore();
      });
    }

    return () => {
      window.removeEventListener('ds-portal-users-updated', refreshCurrentUserFromStore);
    };
  }, []);

  // 토스트 메시지 관리
  const [toasts, setToasts] = useState<{ id: string; msg: string; type: 'success' | 'error' | 'info' }[]>([]);

  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now().toString();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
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
      window.location.hash = savedDeepHash;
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
