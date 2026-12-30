import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  RoadmapCategory,
  RoadmapItem,
  RoadmapPhaseKey,
  RoadmapPriority,
  RoadmapStatus,
  User,
} from '../types';
import {
  ROADMAP_MONTHS,
  ROADMAP_PHASE_KEYS,
  ROADMAP_PHASE_META,
  ROADMAP_PURPOSE_OPTIONS,
  ROADMAP_STATUS_META,
  ROADMAP_TARGET_QUARTER_OPTIONS,
  ROADMAP_WEEKS,
  RoadmapService,
  computeOwnerMonthlyLoads,
  computePlannedCompletion,
  computeRoadmapTotalScore,
  computeWaitingWeekIndices,
  formatWeekRange,
  getDevGroupWeeks,
  getPlanningGroupWeeks,
  getTodayWeekIndexIn2027,
  normalizeWeekIndices,
  resolveWeekPhase,
  togglePhaseWeek,
  type RoadmapItemInput,
  type RoadmapPhaseWeeks,
} from '../services/roadmapService';
import { buildPublicPageUrl } from '../services/publicAccessService';
import { preserveSidebarParamOnHash } from '../utils/hashUrl';
import {
  AlertCircle,
  Briefcase,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Edit2,
  ExternalLink,
  Eye,
  FileText,
  Layers,
  Link2,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Table2,
  Trash2,
  Users,
  X,
} from 'lucide-react';

interface RoadmapViewProps {
  currentUser: User;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  isPublicAccess?: boolean;
  canEdit?: boolean;
  isPublicShareEnabled?: boolean;
  publicEditorName?: string;
  onPublicEditorNameChange?: (name: string) => void;
}

type ViewMode = 'gantt' | 'table';
type GanttZoomMode = 'fit' | 'detail';
type GanttBrushMode = 'view' | RoadmapPhaseKey;

interface RoadmapFormState extends RoadmapPhaseWeeks {
  id?: string;
  itemNo: number;
  notionId: string;
  notionUrl: string;
  category: RoadmapCategory;
  domain: string;
  title: string;
  note: string;
  origin: string;
  targetQuarter: string;
  priority: RoadmapPriority;
  isRequired: boolean;
  purpose: string;
  expectedEffect: string;
  relatedTask: string;
  scoreSales: number;
  scoreUx: number;
  scoreEfficiency: number;
  scoreCost: number;
  scoreRisk: number;
  scoreUrgency: number;
  planOwner: string;
  planWeeks: number;
  devOwner: string;
  devWeeks: number;
  pmOwner: string;
  pmWeeks: number;
  status: RoadmapStatus;
  memo: string;
}

const QUARTER_START_WEEK: Record<'1Q' | '2Q' | '3Q' | '4Q', number> = {
  '1Q': 0,
  '2Q': 13,
  '3Q': 26,
  '4Q': 39,
};

function buildEmptyForm(nextNo: number): RoadmapFormState {
  return {
    itemNo: nextNo,
    notionId: '',
    notionUrl: '',
    category: '프로젝트',
    domain: '',
    title: '',
    note: '',
    origin: '',
    targetQuarter: '27년 1Q',
    priority: '상',
    isRequired: false,
    purpose: '시선닷컴 서비스 강화',
    expectedEffect: '업무 효율',
    relatedTask: '',
    scoreSales: 0,
    scoreUx: 0,
    scoreEfficiency: 0,
    scoreCost: 0,
    scoreRisk: 0,
    scoreUrgency: 0,
    planOwner: '',
    planWeeks: 0,
    devOwner: '',
    devWeeks: 0,
    pmOwner: '임태준',
    pmWeeks: 0,
    planWeekIndices: [],
    designWeekIndices: [],
    publishWeekIndices: [],
    devWeekIndices: [],
    qaWeekIndices: [],
    status: 'planned',
    memo: '',
  };
}

function itemToFormState(item: RoadmapItem): RoadmapFormState {
  return {
    id: item.id,
    itemNo: item.itemNo,
    notionId: item.notionId,
    notionUrl: item.notionUrl,
    category: item.category,
    domain: item.domain,
    title: item.title,
    note: item.note,
    origin: item.origin,
    targetQuarter: item.targetQuarter,
    priority: item.priority,
    isRequired: item.isRequired,
    purpose: item.purpose,
    expectedEffect: item.expectedEffect,
    relatedTask: item.relatedTask,
    scoreSales: item.scoreSales,
    scoreUx: item.scoreUx,
    scoreEfficiency: item.scoreEfficiency,
    scoreCost: item.scoreCost,
    scoreRisk: item.scoreRisk,
    scoreUrgency: item.scoreUrgency,
    planOwner: item.planOwner,
    planWeeks: item.planWeeks,
    devOwner: item.devOwner,
    devWeeks: item.devWeeks,
    pmOwner: item.pmOwner,
    pmWeeks: item.pmWeeks,
    planWeekIndices: normalizeWeekIndices(item.planWeekIndices),
    designWeekIndices: normalizeWeekIndices(item.designWeekIndices),
    publishWeekIndices: normalizeWeekIndices(item.publishWeekIndices),
    devWeekIndices: normalizeWeekIndices(item.devWeekIndices),
    qaWeekIndices: normalizeWeekIndices(item.qaWeekIndices),
    status: item.status,
    memo: item.memo,
  };
}

function formatWeeks(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0W';
  return Number.isInteger(value) ? `${value}W` : `${value.toFixed(1)}W`;
}

function formatUpdatedAt(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}.${mm}.${dd} ${hh}:${mi}`;
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  currentUser,
  onShowToast,
  isPublicAccess = false,
  canEdit = true,
  isPublicShareEnabled = false,
  publicEditorName = '',
  onPublicEditorNameChange,
}) => {
  const [items, setItems] = useState<RoadmapItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [copiedShareLink, setCopiedShareLink] = useState<boolean>(false);
  const onShowToastRef = useRef(onShowToast);

  useEffect(() => {
    onShowToastRef.current = onShowToast;
  }, [onShowToast]);

  // 뷰, 줌, 풀스크린, 필터 상태
  const [viewMode, setViewMode] = useState<ViewMode>('gantt');
  const [ganttZoom, setGanttZoom] = useState<GanttZoomMode>('fit');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterQuarter, setFilterQuarter] = useState<string>('all');
  const [filterRequired, setFilterRequired] = useState<'all' | 'required' | 'optional'>('all');
  const [filterOwner, setFilterOwner] = useState<string>('all');
  const [filterPurpose, setFilterPurpose] = useState<string>('all');

  // 간트 5단계 직접 주차 편집 상태
  const [ganttBrush, setGanttBrush] = useState<GanttBrushMode>('view');
  const [pendingWeekEdits, setPendingWeekEdits] = useState<Record<string, RoadmapPhaseWeeks>>({});
  const [isSavingGantt, setIsSavingGantt] = useState<boolean>(false);

  // 마우스 드래그 스와이프(Grab & Pan) 상태
  const ganttScrollRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const [isPanning, setIsPanning] = useState<boolean>(false);

  // 등록 · 수정 모달 상태
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingMeta, setEditingMeta] = useState<RoadmapItem | null>(null);
  const [form, setForm] = useState<RoadmapFormState>(() => buildEmptyForm(1));
  const [pickerBrush, setPickerBrush] = useState<RoadmapPhaseKey>('plan');
  const [isSavingForm, setIsSavingForm] = useState<boolean>(false);

  const todayWeekIdx = useMemo(() => getTodayWeekIndexIn2027(), []);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isModalOpen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, isModalOpen]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const list = await RoadmapService.listItems(2027);
      setItems(list);
      onShowToast('2027 연간 로드맵을 새로고침했습니다.', 'info');
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : '로드맵 데이터를 불러오지 못했습니다.',
        'error'
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    RoadmapService.listItems(2027)
      .then((list) => {
        if (active) setItems(list);
      })
      .catch((err) => {
        if (active) {
          onShowToastRef.current(
            err instanceof Error ? err.message : '로드맵 데이터를 불러오지 못했습니다.',
            'error'
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyRoadmapLink = async () => {
    const shareUrl = buildPublicPageUrl(preserveSidebarParamOnHash('#/roadmap'));
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShareLink(true);
      onShowToast('2027 연간 로드맵 공유 링크를 복사했습니다.', 'success');
      window.setTimeout(() => setCopiedShareLink(false), 2000);
    } catch {
      window.prompt('아래 링크를 복사해 주세요.', shareUrl);
    }
  };

  const effectiveItems = useMemo<RoadmapItem[]>(() => {
    const keys = Object.keys(pendingWeekEdits);
    if (keys.length === 0) return items;
    return items.map((item) => {
      const patch = pendingWeekEdits[item.id];
      if (!patch) return item;
      return {
        ...item,
        ...patch,
      };
    });
  }, [items, pendingWeekEdits]);

  const quarterOptions = useMemo(() => {
    const set = new Set<string>();
    effectiveItems.forEach((i) => {
      if (i.targetQuarter) set.add(i.targetQuarter);
    });
    return Array.from(set);
  }, [effectiveItems]);

  const ownerOptions = useMemo(() => {
    const set = new Set<string>();
    effectiveItems.forEach((i) => {
      if (i.planOwner) set.add(i.planOwner);
      if (i.devOwner) set.add(i.devOwner);
    });
    return Array.from(set);
  }, [effectiveItems]);

  const purposeOptions = useMemo(() => {
    const set = new Set<string>();
    effectiveItems.forEach((i) => {
      if (i.purpose) set.add(i.purpose);
    });
    return Array.from(set);
  }, [effectiveItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectiveItems.filter((item) => {
      if (filterQuarter !== 'all' && item.targetQuarter !== filterQuarter) return false;
      if (filterRequired === 'required' && !item.isRequired) return false;
      if (filterRequired === 'optional' && item.isRequired) return false;
      if (
        filterOwner !== 'all' &&
        item.planOwner !== filterOwner &&
        item.devOwner !== filterOwner
      ) {
        return false;
      }
      if (filterPurpose !== 'all' && item.purpose !== filterPurpose) return false;
      if (q) {
        const hay = [
          String(item.itemNo),
          item.notionId,
          item.title,
          item.note,
          item.domain,
          item.origin,
          item.purpose,
          item.planOwner,
          item.devOwner,
          item.memo,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    effectiveItems,
    searchQuery,
    filterQuarter,
    filterRequired,
    filterOwner,
    filterPurpose,
  ]);

  const hasActiveFilter =
    searchQuery.trim().length > 0 ||
    filterQuarter !== 'all' ||
    filterRequired !== 'all' ||
    filterOwner !== 'all' ||
    filterPurpose !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterQuarter('all');
    setFilterRequired('all');
    setFilterOwner('all');
    setFilterPurpose('all');
  };

  const summaryStats = useMemo(() => {
    const target = filteredItems;
    const totalCount = target.length;
    const requiredCount = target.filter((i) => i.isRequired).length;
    const notionCount = target.filter((i) => i.notionUrl.trim().length > 0).length;
    const totalPlanW = Number(
      target.reduce((acc, i) => acc + i.planWeeks, 0).toFixed(1)
    );
    const totalDevW = Number(
      target.reduce((acc, i) => acc + i.devWeeks, 0).toFixed(1)
    );
    const totalPmW = Number(
      target.reduce((acc, i) => acc + i.pmWeeks, 0).toFixed(1)
    );

    const planByOwner = new Map<string, number>();
    const devByOwner = new Map<string, number>();
    target.forEach((i) => {
      if (i.planOwner && i.planWeeks > 0) {
        planByOwner.set(
          i.planOwner,
          Number(((planByOwner.get(i.planOwner) || 0) + i.planWeeks).toFixed(1))
        );
      }
      if (i.devOwner && i.devWeeks > 0) {
        devByOwner.set(
          i.devOwner,
          Number(((devByOwner.get(i.devOwner) || 0) + i.devWeeks).toFixed(1))
        );
      }
    });

    const formatBreakdown = (map: Map<string, number>) =>
      Array.from(map.entries())
        .map(([name, w]) => `${name} ${formatWeeks(w)}`)
        .join(' · ') || '배정 없음';

    return {
      totalCount,
      requiredCount,
      optionalCount: totalCount - requiredCount,
      notionCount,
      totalPlanW,
      totalDevW,
      totalPmW,
      planBreakdown: formatBreakdown(planByOwner),
      devBreakdown: formatBreakdown(devByOwner),
    };
  }, [filteredItems]);

  const ownerMonthlyLoads = useMemo(
    () => computeOwnerMonthlyLoads(filteredItems),
    [filteredItems]
  );

  const pendingEditCount = Object.keys(pendingWeekEdits).length;

  const scrollToQuarter = (quarter: '1Q' | '2Q' | '3Q' | '4Q') => {
    const performScroll = () => {
      const container = ganttScrollRef.current;
      if (!container) return;
      const weekWidth = 38;
      container.scrollTo({
        left: QUARTER_START_WEEK[quarter] * weekWidth,
        behavior: 'smooth',
      });
    };

    if (ganttZoom === 'fit') {
      setGanttZoom('detail');
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(performScroll);
      });
    } else {
      performScroll();
    }
  };

  const swipeTimelineBy = (direction: -1 | 1) => {
    const container = ganttScrollRef.current;
    if (!container) return;
    const step = Math.max(320, Math.round(container.clientWidth * 0.55));
    container.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleGanttMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (ganttBrush !== 'view' || ganttZoom !== 'detail') return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, select')) return;
    const container = ganttScrollRef.current;
    if (!container) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: container.scrollLeft,
      moved: false,
    };
    setIsPanning(true);
  };

  const handleGanttMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const container = ganttScrollRef.current;
    if (!container) return;
    const delta = e.clientX - dragStateRef.current.startX;
    if (Math.abs(delta) > 4) {
      dragStateRef.current.moved = true;
    }
    container.scrollLeft = dragStateRef.current.startScrollLeft - delta;
  };

  const handleGanttMouseEnd = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setIsPanning(false);
  };

  const handleSelectBrush = (mode: GanttBrushMode) => {
    if (!canEdit) return;
    setGanttBrush(mode);
    if (mode !== 'view' && ganttZoom === 'fit') {
      setGanttZoom('detail');
    }
  };

  const handleToggleGanttCell = (item: RoadmapItem, weekIdx: number) => {
    if (!canEdit || ganttBrush === 'view') return;
    setPendingWeekEdits((prev) => {
      const base: RoadmapPhaseWeeks = prev[item.id] ?? {
        planWeekIndices: item.planWeekIndices,
        designWeekIndices: item.designWeekIndices,
        publishWeekIndices: item.publishWeekIndices,
        devWeekIndices: item.devWeekIndices,
        qaWeekIndices: item.qaWeekIndices,
      };
      return {
        ...prev,
        [item.id]: togglePhaseWeek(base, ganttBrush, weekIdx),
      };
    });
  };

  const handleDiscardGanttEdits = () => {
    setPendingWeekEdits({});
    setGanttBrush('view');
  };

  const handleSaveGanttEdits = async () => {
    if (!canEdit) return;
    const entries = Object.entries(pendingWeekEdits);
    if (entries.length === 0 || isSavingGantt) return;

    setIsSavingGantt(true);
    try {
      const updatedMap = new Map<string, RoadmapItem>();
      for (const [id, patch] of entries) {
        const original = items.find((i) => i.id === id);
        if (!original) continue;
        const saved = await RoadmapService.updateWeeks(original, patch, currentUser);
        updatedMap.set(saved.id, saved);
      }
      setItems((prev) => prev.map((i) => updatedMap.get(i.id) ?? i));
      setPendingWeekEdits({});
      setGanttBrush('view');
      onShowToast(`${updatedMap.size}건의 연간 일정 변경을 저장했습니다.`, 'success');
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : '일정 저장 중 오류가 발생했습니다.',
        'error'
      );
    } finally {
      setIsSavingGantt(false);
    }
  };

  const handleOpenCreateModal = () => {
    if (!canEdit) return;
    const maxNo = items.reduce((m, i) => (i.itemNo > m ? i.itemNo : m), 0);
    setEditingMeta(null);
    setForm(buildEmptyForm(maxNo + 1));
    setPickerBrush('plan');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: RoadmapItem) => {
    setEditingMeta(item);
    setForm(itemToFormState(item));
    setPickerBrush(item.planOwner ? 'plan' : 'dev');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (isSavingForm) return;
    setIsModalOpen(false);
    setEditingMeta(null);
  };

  const handleToggleModalWeek = (weekIdx: number) => {
    if (!canEdit) return;
    setForm((prev) => ({
      ...prev,
      ...togglePhaseWeek(prev, pickerBrush, weekIdx),
    }));
  };

  const handleSyncGroupWeeksFromGantt = (group: 'planning' | 'dev') => {
    if (!canEdit) return;
    setForm((prev) => {
      if (group === 'planning') {
        return { ...prev, planWeeks: getPlanningGroupWeeks(prev).length };
      }
      return { ...prev, devWeeks: getDevGroupWeeks(prev).length };
    });
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || isSavingForm) return;

    if (!form.title.trim()) {
      onShowToast('과제명을 입력해 주세요.', 'error');
      return;
    }

    setIsSavingForm(true);
    try {
      const payload: RoadmapItemInput = {
        ...form,
        year: 2027,
      };
      const saved = await RoadmapService.saveItem(payload, currentUser);
      setItems((prev) => {
        const exists = prev.some((i) => i.id === saved.id);
        const next = exists
          ? prev.map((i) => (i.id === saved.id ? saved : i))
          : [...prev, saved];
        return next.sort((a, b) => a.itemNo - b.itemNo);
      });
      setPendingWeekEdits((prev) => {
        if (!prev[saved.id]) return prev;
        const copy = { ...prev };
        delete copy[saved.id];
        return copy;
      });
      setIsModalOpen(false);
      setEditingMeta(null);
      onShowToast(
        form.id
          ? `#${saved.itemNo} ${saved.title} 과제를 수정했습니다.`
          : `#${saved.itemNo} ${saved.title} 과제를 등록했습니다.`,
        'success'
      );
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : '과제 저장 중 오류가 발생했습니다.',
        'error'
      );
    } finally {
      setIsSavingForm(false);
    }
  };

  const handleDeleteItem = async (item: RoadmapItem) => {
    if (!canEdit) return;
    if (
      !window.confirm(
        `정말 '#${item.itemNo} ${item.title}' 과제를 2027 연간 로드맵에서 삭제하시겠습니까?`
      )
    ) {
      return;
    }

    try {
      await RoadmapService.deleteItem(item, currentUser);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setPendingWeekEdits((prev) => {
        if (!prev[item.id]) return prev;
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
      if (editingMeta?.id === item.id) {
        setIsModalOpen(false);
        setEditingMeta(null);
      }
      onShowToast(`#${item.itemNo} ${item.title} 과제를 삭제했습니다.`, 'info');
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : '과제 삭제 중 오류가 발생했습니다.',
        'error'
      );
    }
  };

  const modalTotalScore = computeRoadmapTotalScore(form);
  const modalPreviewCompletion = useMemo(() => {
    const previewItem: RoadmapItem = {
      id: form.id || 'preview',
      year: 2027,
      createdBy: currentUser.name,
      createdAt: '',
      updatedBy: currentUser.name,
      updatedAt: '',
      ...form,
    };
    return computePlannedCompletion(previewItem);
  }, [form, currentUser.name]);

  return (
    <div className="roadmap-page">
      {/* 상단 액션 헤더 */}
      <div className="roadmap-header-bar">
        <div className="roadmap-header-left">
          {canEdit ? (
            <div className="roadmap-collab-badge">
              <Users size={15} />
              <span>서비스기획 · 커머스정보 · 유관부서 공동 편집</span>
            </div>
          ) : (
            <div className="roadmap-readonly-badge">
              <Eye size={15} />
              <span>조회 전용</span>
            </div>
          )}
          <span className="roadmap-criteria-chip">
            가중치: 매출×5 · 고객편의×3 · 업무효율×3 · 비용×1 · 리스크×1 · 긴급×3 (80점 만점)
          </span>
        </div>

        <div className="roadmap-header-actions">
          {!isPublicAccess && isPublicShareEnabled && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void handleCopyRoadmapLink()}
            >
              {copiedShareLink ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedShareLink ? '링크 복사됨' : '공개 링크 복사'}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
          >
            <RefreshCw size={15} className={isRefreshing ? 'roadmap-spin' : ''} />
            <span>새로고침</span>
          </button>
          {canEdit && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleOpenCreateModal}
            >
              <Plus size={16} />
              <span>과제 등록</span>
            </button>
          )}
        </div>
      </div>

      {/* 상단 4열 요약 KPI 카드 */}
      <div className="roadmap-summary-grid">
        <div className="card roadmap-summary-card">
          <div className="roadmap-summary-label">
            <Layers size={16} className="roadmap-icon-blue" />
            <span>확정 핵심 과제</span>
          </div>
          <div className="roadmap-summary-value">{summaryStats.totalCount}건</div>
          <div className="roadmap-summary-sub">
            필수(Y) {summaryStats.requiredCount}건 · 일반 {summaryStats.optionalCount}건
          </div>
        </div>

        <div className="card roadmap-summary-card">
          <div className="roadmap-summary-label">
            <FileText size={16} className="roadmap-icon-indigo" />
            <span>서비스기획 예상 공수</span>
          </div>
          <div className="roadmap-summary-value">{formatWeeks(summaryStats.totalPlanW)}</div>
          <div className="roadmap-summary-sub">{summaryStats.planBreakdown}</div>
        </div>

        <div className="card roadmap-summary-card">
          <div className="roadmap-summary-label">
            <Code2 size={16} className="roadmap-icon-rose" />
            <span>커머스정보 예상 공수</span>
          </div>
          <div className="roadmap-summary-value">{formatWeeks(summaryStats.totalDevW)}</div>
          <div className="roadmap-summary-sub">{summaryStats.devBreakdown}</div>
        </div>

        <div className="card roadmap-summary-card">
          <div className="roadmap-summary-label">
            <Briefcase size={16} className="roadmap-icon-amber" />
            <span>PM 공수 · Notion 연결</span>
          </div>
          <div className="roadmap-summary-value">{formatWeeks(summaryStats.totalPmW)}</div>
          <div className="roadmap-summary-sub">
            Notion 연동 {summaryStats.notionCount} / {summaryStats.totalCount}건
          </div>
        </div>
      </div>

      {/* 필터 및 뷰 전환 툴바 */}
      <div className="card roadmap-toolbar-card">
        <div className="roadmap-toolbar-row">
          <div className="roadmap-search-wrap">
            <Search size={16} className="roadmap-search-icon" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="과제명 · 도메인 · 발의처 · 담당자 · Notion 번호 검색"
              className="form-input roadmap-search-input"
            />
          </div>

          <div className="roadmap-filter-group">
            <select
              value={filterQuarter}
              onChange={(e) => setFilterQuarter(e.target.value)}
              className="form-select roadmap-filter-select"
              aria-label="목표 분기 필터"
            >
              <option value="all">목표 분기 전체</option>
              {quarterOptions.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>

            <select
              value={filterRequired}
              onChange={(e) =>
                setFilterRequired(e.target.value as 'all' | 'required' | 'optional')
              }
              className="form-select roadmap-filter-select"
              aria-label="필수 여부 필터"
            >
              <option value="all">필수/일반 전체</option>
              <option value="required">필수(Y)만</option>
              <option value="optional">일반 과제만</option>
            </select>

            <select
              value={filterOwner}
              onChange={(e) => setFilterOwner(e.target.value)}
              className="form-select roadmap-filter-select"
              aria-label="담당자 필터"
            >
              <option value="all">담당자 전체</option>
              {ownerOptions.map((owner) => (
                <option key={owner} value={owner}>
                  {owner}
                </option>
              ))}
            </select>

            <select
              value={filterPurpose}
              onChange={(e) => setFilterPurpose(e.target.value)}
              className="form-select roadmap-filter-select"
              aria-label="추진 목적 필터"
            >
              <option value="all">추진 목적 전체</option>
              {purposeOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                className="btn btn-secondary roadmap-reset-btn"
                onClick={handleResetFilters}
              >
                <RotateCcw size={14} />
                <span>초기화</span>
              </button>
            )}
          </div>

          <div className="roadmap-view-toggle" role="tablist" aria-label="보기 모드 전환">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'gantt'}
              className={`roadmap-toggle-btn ${viewMode === 'gantt' ? 'is-active' : ''}`}
              onClick={() => setViewMode('gantt')}
            >
              <CalendarRange size={16} />
              <span>연간 타임라인</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'table'}
              className={`roadmap-toggle-btn ${viewMode === 'table' ? 'is-active' : ''}`}
              onClick={() => {
                setIsFullscreen(false);
                setViewMode('table');
              }}
            >
              <Table2 size={16} />
              <span>과제 목록 표</span>
            </button>
          </div>
        </div>
      </div>

      {/* 본문 영역 */}
      {isLoading ? (
        <div className="card roadmap-empty-state">
          <RefreshCw size={22} className="roadmap-spin" />
          <span>2027 연간 로드맵을 불러오는 중입니다...</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card roadmap-empty-state">
          <AlertCircle size={22} />
          <span>조건에 맞는 로드맵 과제가 없습니다.</span>
        </div>
      ) : viewMode === 'gantt' ? (
        /* [뷰 1] 52주 연간 타임라인 (5단계 엑셀 컬러 블록) */
        <div className={`card roadmap-gantt-card ${isFullscreen ? 'is-fullscreen' : ''}`}>
          <div className="roadmap-gantt-topbar">
            <div className="roadmap-gantt-topbar-left">
              {isFullscreen && (
                <span className="roadmap-fullscreen-title">2027 연간 로드맵</span>
              )}
              <div className="roadmap-legend-list">
                {ROADMAP_PHASE_KEYS.map((key) => {
                  const meta = ROADMAP_PHASE_META[key];
                  return (
                    <span key={key} className="roadmap-legend-item">
                      <span className={`roadmap-legend-swatch ${meta.classKey}`} />
                      <span>{meta.label}</span>
                    </span>
                  );
                })}
                <span className="roadmap-legend-item">
                  <span className="roadmap-legend-swatch is-wait" />
                  <span>대기</span>
                </span>
                <span className="roadmap-legend-item">
                  <span className="roadmap-legend-swatch is-required-no" />
                  <span>필수(No)</span>
                </span>
              </div>
            </div>

            <div className="roadmap-gantt-topbar-right">
              <div className="roadmap-zoom-group" role="group" aria-label="타임라인 배율">
                <button
                  type="button"
                  className={`roadmap-zoom-btn ${ganttZoom === 'fit' ? 'is-active' : ''}`}
                  onClick={() => setGanttZoom('fit')}
                >
                  1~12월 한눈에
                </button>
                <button
                  type="button"
                  className={`roadmap-zoom-btn ${ganttZoom === 'detail' ? 'is-active' : ''}`}
                  onClick={() => setGanttZoom('detail')}
                >
                  주차 상세
                </button>
              </div>

              {ganttZoom === 'detail' && (
                <div className="roadmap-swipe-nav" role="group" aria-label="분기 빠른 이동">
                  <button
                    type="button"
                    className="roadmap-swipe-arrow-btn"
                    onClick={() => swipeTimelineBy(-1)}
                    aria-label="이전 구간으로 이동"
                    title="이전 구간"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  {(['1Q', '2Q', '3Q', '4Q'] as const).map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="roadmap-quarter-jump-btn"
                      onClick={() => scrollToQuarter(q)}
                    >
                      {q}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="roadmap-swipe-arrow-btn"
                    onClick={() => swipeTimelineBy(1)}
                    aria-label="다음 구간으로 이동"
                    title="다음 구간"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}

              {/* 5단계 직접 편집 브러시 */}
              {canEdit && (
                <div className="roadmap-brush-group" role="group" aria-label="타임라인 직접 편집">
                  <button
                    type="button"
                    className={`roadmap-brush-btn ${ganttBrush === 'view' ? 'is-active' : ''}`}
                    onClick={() => handleSelectBrush('view')}
                  >
                    조회
                  </button>
                  {ROADMAP_PHASE_KEYS.map((key) => {
                    const meta = ROADMAP_PHASE_META[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`roadmap-brush-btn is-${key}-brush ${
                          ganttBrush === key ? 'is-active' : ''
                        }`}
                        onClick={() => handleSelectBrush(key)}
                      >
                        {meta.shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              {canEdit && pendingEditCount > 0 && (
                <div className="roadmap-pending-actions">
                  <button
                    type="button"
                    className="btn btn-secondary roadmap-compact-btn"
                    onClick={handleDiscardGanttEdits}
                    disabled={isSavingGantt}
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary roadmap-compact-btn"
                    onClick={() => void handleSaveGanttEdits()}
                    disabled={isSavingGantt}
                  >
                    <Save size={15} />
                    <span>{isSavingGantt ? '저장 중...' : `저장 (${pendingEditCount})`}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                className="btn btn-secondary roadmap-fullscreen-btn"
                onClick={() => setIsFullscreen((prev) => !prev)}
                title={isFullscreen ? '원래 크기로 축소 (ESC)' : '타임라인 전체 확대보기'}
              >
                {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                <span>{isFullscreen ? '축소하기' : '전체 확대보기'}</span>
              </button>
            </div>
          </div>

          <div
            ref={ganttScrollRef}
            className={`roadmap-gantt-scroll ${
              ganttZoom === 'detail' && ganttBrush === 'view' ? 'is-pannable' : ''
            } ${isPanning ? 'is-panning' : ''}`}
            onMouseDown={handleGanttMouseDown}
            onMouseMove={handleGanttMouseMove}
            onMouseUp={handleGanttMouseEnd}
            onMouseLeave={handleGanttMouseEnd}
          >
            <table
              className={`roadmap-gantt-table ${
                ganttZoom === 'fit' ? 'is-zoom-fit' : 'is-zoom-detail'
              } ${ganttBrush !== 'view' ? 'is-brush-editing' : ''}`}
            >
              <colgroup>
                <col className="rm-gantt-col-no" />
                <col className="rm-gantt-col-title" />
                <col className="rm-gantt-col-notion" />
                <col className="rm-gantt-col-owners" />
                {ROADMAP_WEEKS.map((w) => (
                  <col key={w.index} className="rm-gantt-col-week" />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th
                    rowSpan={ganttZoom === 'detail' ? 2 : 1}
                    className="roadmap-col-sticky-no"
                  >
                    No
                  </th>
                  <th
                    rowSpan={ganttZoom === 'detail' ? 2 : 1}
                    className="roadmap-col-sticky-title"
                  >
                    과제명
                  </th>
                  <th
                    rowSpan={ganttZoom === 'detail' ? 2 : 1}
                    className="roadmap-col-sticky-notion"
                  >
                    Notion
                  </th>
                  <th
                    rowSpan={ganttZoom === 'detail' ? 2 : 1}
                    className="roadmap-col-sticky-owners"
                  >
                    담당 · 공수
                  </th>
                  {ROADMAP_MONTHS.map((m) => (
                    <th
                      key={m.shortName}
                      colSpan={m.weekCount}
                      className={`roadmap-month-th q-${m.quarter.toLowerCase()} is-month-start`}
                    >
                      {ganttZoom === 'fit' ? m.krLabel : `${m.krLabel} (${m.quarter})`}
                    </th>
                  ))}
                </tr>
                {ganttZoom === 'detail' && (
                  <tr>
                    {ROADMAP_WEEKS.map((w) => (
                      <th
                        key={w.index}
                        className={`roadmap-week-th q-${w.quarter.toLowerCase()} ${
                          w.weekOfMonth === 1 ? 'is-month-start' : ''
                        } ${w.index === todayWeekIdx ? 'is-today-col' : ''}`}
                      >
                        {w.shortLabel}
                      </th>
                    ))}
                  </tr>
                )}
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const completion = computePlannedCompletion(item);
                  const waitSet = new Set(computeWaitingWeekIndices(item));
                  const isDirty = Boolean(pendingWeekEdits[item.id]);

                  return (
                    <tr
                      key={item.id}
                      className={`roadmap-gantt-row ${isDirty ? 'is-dirty-row' : ''}`}
                    >
                      <td className="roadmap-col-sticky-no">
                        <span
                          className={`roadmap-no-pill ${
                            item.isRequired ? 'is-required-no' : ''
                          }`}
                          title={item.isRequired ? '필수 과제 (Y)' : '일반 과제'}
                        >
                          {item.itemNo}
                        </span>
                      </td>

                      <td className="roadmap-col-sticky-title">
                        <button
                          type="button"
                          className="roadmap-title-link-btn is-slim"
                          onClick={() => handleOpenEditModal(item)}
                          title={`${item.title} (${item.origin || '-'} · 착수 ${
                            item.targetQuarter
                          } / 완료 ${completion.quarterLabel} ${completion.weekLabel})`}
                        >
                          {item.title}
                        </button>
                      </td>

                      <td className="roadmap-col-sticky-notion">
                        {item.notionUrl ? (
                          <a
                            href={item.notionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="roadmap-notion-icon-link"
                            onClick={(e) => e.stopPropagation()}
                            title={`Notion #${item.notionId || '열기'}`}
                            aria-label={`${item.title} Notion 열기`}
                          >
                            <ExternalLink size={14} />
                          </a>
                        ) : (
                          <span className="roadmap-notion-empty-dash">-</span>
                        )}
                      </td>

                      <td className="roadmap-col-sticky-owners">
                        <div className="roadmap-owners-stack">
                          {item.planOwner && (
                            <div className="roadmap-owner-line">
                              <span className="roadmap-role-dot is-plan" />
                              <span>
                                {item.planOwner} {formatWeeks(item.planWeeks)}
                              </span>
                            </div>
                          )}
                          {item.devOwner && (
                            <div className="roadmap-owner-line">
                              <span className="roadmap-role-dot is-dev" />
                              <span>
                                {item.devOwner} {formatWeeks(item.devWeeks)}
                              </span>
                            </div>
                          )}
                          {!item.planOwner && !item.devOwner && (
                            <div className="roadmap-owner-line is-muted">미배정</div>
                          )}
                        </div>
                      </td>

                      {ROADMAP_WEEKS.map((w) => {
                        const phase = resolveWeekPhase(item, w.index);
                        const prevPhase =
                          w.index > 0 ? resolveWeekPhase(item, w.index - 1) : null;
                        const nextPhase =
                          w.index < 51 ? resolveWeekPhase(item, w.index + 1) : null;
                        const isWait = !phase && waitSet.has(w.index);
                        const isCarryoverEdge =
                          w.index === 51 && completion.carryoverWeeks > 0;
                        const phaseMeta = phase ? ROADMAP_PHASE_META[phase] : null;

                        return (
                          <td
                            key={w.index}
                            className={`roadmap-week-td ${
                              w.weekOfMonth === 1 ? 'is-month-start' : ''
                            } ${w.index === todayWeekIdx ? 'is-today-col' : ''} ${
                              ganttBrush !== 'view' ? 'is-clickable' : ''
                            }`}
                            onClick={() => handleToggleGanttCell(item, w.index)}
                            title={`${item.title} · ${w.label}${
                              phaseMeta
                                ? ` (${phaseMeta.label}${
                                    isCarryoverEdge
                                      ? `, 28년 이월 +${completion.carryoverWeeks}W`
                                      : ''
                                  })`
                                : isWait
                                  ? ' (개발 대기)'
                                  : ''
                            }`}
                          >
                            {phaseMeta ? (
                              <span
                                className={`roadmap-gantt-bar ${phaseMeta.classKey} ${
                                  !prevPhase ? 'is-bar-start' : ''
                                } ${!nextPhase ? 'is-bar-end' : ''} ${
                                  prevPhase && prevPhase !== phase ? 'is-phase-join' : ''
                                } ${isCarryoverEdge ? 'is-carryover-edge' : ''}`}
                              />
                            ) : isWait ? (
                              <span className="roadmap-gantt-wait-line" />
                            ) : null}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* [뷰 2] 과제 목록 표 */
        <div className="card roadmap-table-card">
          <div className="roadmap-table-scroll">
            <table className="roadmap-list-table">
              <thead>
                <tr>
                  <th className="rm-th-center">No</th>
                  <th>과제명</th>
                  <th>발의처</th>
                  <th className="rm-th-center">Notion</th>
                  <th>목표 (착수)</th>
                  <th>완료 (간트)</th>
                  <th>담당 · 공수</th>
                  <th className="rm-th-center">점수</th>
                  <th className="rm-th-center">상태</th>
                  <th className="rm-th-center">관리</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const completion = computePlannedCompletion(item);
                  const totalScore = computeRoadmapTotalScore(item);
                  const statusMeta = ROADMAP_STATUS_META[item.status];

                  return (
                    <tr key={item.id}>
                      <td className="rm-td-center">
                        <span
                          className={`roadmap-no-pill ${
                            item.isRequired ? 'is-required-no' : ''
                          }`}
                        >
                          {item.itemNo}
                        </span>
                      </td>

                      <td>
                        <div className="roadmap-list-title-wrap">
                          <div className="roadmap-list-title-row">
                            {item.isRequired && (
                              <span className="roadmap-badge is-required">필수</span>
                            )}
                            <button
                              type="button"
                              className="roadmap-title-link-btn"
                              onClick={() => handleOpenEditModal(item)}
                            >
                              {item.title}
                            </button>
                          </div>
                          {item.memo && (
                            <div className="roadmap-list-memo">{item.memo}</div>
                          )}
                        </div>
                      </td>

                      <td className="rm-td-nowrap">{item.origin || '-'}</td>

                      <td className="rm-td-center">
                        {item.notionUrl ? (
                          <a
                            href={item.notionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="roadmap-notion-chip is-linked"
                          >
                            <ExternalLink size={13} />
                            <span>{item.notionId || '열기'}</span>
                          </a>
                        ) : (
                          <span className="roadmap-sub-muted">-</span>
                        )}
                      </td>

                      <td className="rm-td-nowrap">
                        <span className="roadmap-quarter-pill is-target">
                          {item.targetQuarter}
                        </span>
                      </td>

                      <td className="rm-td-nowrap">
                        <div className="roadmap-cell-stack">
                          <span
                            className={`roadmap-quarter-pill is-complete-${completion.tone}`}
                          >
                            {completion.quarterLabel}
                          </span>
                          <span className="roadmap-sub-muted">{completion.weekLabel}</span>
                        </div>
                      </td>

                      <td className="rm-td-nowrap">
                        <div className="roadmap-owners-stack">
                          {item.planOwner && (
                            <div className="roadmap-owner-line">
                              <span className="roadmap-role-dot is-plan" />
                              <span>
                                {item.planOwner} {formatWeeks(item.planWeeks)}
                              </span>
                            </div>
                          )}
                          {item.devOwner && (
                            <div className="roadmap-owner-line">
                              <span className="roadmap-role-dot is-dev" />
                              <span>
                                {item.devOwner} {formatWeeks(item.devWeeks)}
                              </span>
                            </div>
                          )}
                          {!item.planOwner && !item.devOwner && (
                            <span className="roadmap-sub-muted">미배정</span>
                          )}
                        </div>
                      </td>

                      <td className="rm-td-center">
                        <strong className="roadmap-score-num">{totalScore}점</strong>
                      </td>

                      <td className="rm-td-center">
                        <span className={`roadmap-status-pill ${statusMeta.classKey}`}>
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="rm-td-center">
                        <div className="roadmap-row-actions">
                          <button
                            type="button"
                            className="btn btn-secondary roadmap-icon-btn"
                            onClick={() => handleOpenEditModal(item)}
                            title={canEdit ? '수정' : '상세 보기'}
                            aria-label={`${item.title} ${canEdit ? '수정' : '상세 보기'}`}
                          >
                            {canEdit ? <Edit2 size={15} /> : <Eye size={15} />}
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              className="btn btn-secondary roadmap-icon-btn is-danger"
                              onClick={() => void handleDeleteItem(item)}
                              title="삭제"
                              aria-label={`${item.title} 삭제`}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="roadmap-table-footer-row">
                  <td colSpan={6}>
                    합계 ({summaryStats.totalCount}건 · 필수 {summaryStats.requiredCount}건)
                  </td>
                  <td colSpan={4}>
                    기획 {formatWeeks(summaryStats.totalPlanW)} · 개발{' '}
                    {formatWeeks(summaryStats.totalDevW)} · PM{' '}
                    {formatWeeks(summaryStats.totalPmW)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* 모바일 전용 카드 리스트 */}
          <div className="roadmap-mobile-cards">
            {filteredItems.map((item) => {
              const completion = computePlannedCompletion(item);
              const totalScore = computeRoadmapTotalScore(item);
              const statusMeta = ROADMAP_STATUS_META[item.status];
              return (
                <div key={item.id} className="roadmap-mobile-card">
                  <div className="roadmap-mobile-card-top">
                    <div className="roadmap-mobile-badges">
                      <span
                        className={`roadmap-no-pill ${
                          item.isRequired ? 'is-required-no' : ''
                        }`}
                      >
                        {item.itemNo}
                      </span>
                      {item.isRequired && (
                        <span className="roadmap-badge is-required">필수</span>
                      )}
                      <span className="roadmap-badge is-score">{totalScore}점</span>
                      <span className={`roadmap-status-pill ${statusMeta.classKey}`}>
                        {statusMeta.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary roadmap-icon-btn"
                      onClick={() => handleOpenEditModal(item)}
                      aria-label={canEdit ? '수정' : '상세 보기'}
                    >
                      {canEdit ? <Edit2 size={15} /> : <Eye size={15} />}
                    </button>
                  </div>

                  <div className="roadmap-mobile-title">{item.title}</div>

                  <div className="roadmap-mobile-meta-grid">
                    <div>
                      <span className="roadmap-sub-muted">발의처: </span>
                      <strong>{item.origin || '-'}</strong>
                    </div>
                    <div>
                      <span className="roadmap-sub-muted">목표(착수): </span>
                      <strong>{item.targetQuarter}</strong>
                    </div>
                    <div>
                      <span className="roadmap-sub-muted">완료(간트): </span>
                      <strong className={`is-complete-${completion.tone}`}>
                        {completion.quarterLabel} · {completion.weekLabel}
                      </strong>
                    </div>
                    {item.planOwner && (
                      <div>
                        <span className="roadmap-sub-muted">기획팀: </span>
                        <strong>
                          {item.planOwner} {formatWeeks(item.planWeeks)} (
                          {formatWeekRange(getPlanningGroupWeeks(item))})
                        </strong>
                      </div>
                    )}
                    {item.devOwner && (
                      <div>
                        <span className="roadmap-sub-muted">개발팀: </span>
                        <strong>
                          {item.devOwner} {formatWeeks(item.devWeeks)} (
                          {formatWeekRange(getDevGroupWeeks(item))})
                        </strong>
                      </div>
                    )}
                  </div>

                  {item.notionUrl && (
                    <a
                      href={item.notionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="roadmap-notion-chip is-linked"
                    >
                      <ExternalLink size={13} />
                      <span>Notion #{item.notionId || '바로가기'}</span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 하단 담당자별 월간 투입 현황 테이블 */}
      {!isLoading && ownerMonthlyLoads.length > 0 && (
        <div className="card roadmap-load-card">
          <div className="roadmap-load-header">
            <h2 className="roadmap-section-title">담당자별 월간 투입 현황 (간트 기준)</h2>
            <div className="roadmap-load-legend">
              <span className="roadmap-load-pill is-normal">1건 진행</span>
              <span className="roadmap-load-pill is-parallel">2건 병렬</span>
              <span className="roadmap-load-pill is-overload">3건 이상 과부하</span>
            </div>
          </div>

          <div className="roadmap-load-scroll">
            <table className="roadmap-load-table">
              <colgroup>
                <col className="rm-load-col-owner" />
                <col className="rm-load-col-total" />
                {ROADMAP_MONTHS.map((m) => (
                  <col key={m.shortName} className="rm-load-col-month" />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th className="rm-load-th-owner">담당자</th>
                  <th className="rm-load-th-total">배정 / 예상 / 간트</th>
                  {ROADMAP_MONTHS.map((m) => (
                    <th key={m.shortName} className="rm-load-th-month">
                      <span className="rm-load-month-title">{m.krLabel}</span>
                      <span className="rm-load-month-cap">{m.weekCount}W</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ownerMonthlyLoads.map((row) => (
                  <tr key={`${row.roleType}-${row.owner}`}>
                    <td className="rm-load-td-owner">
                      <div className="rm-load-owner-inner">
                        <span
                          className={`roadmap-role-badge ${
                            row.roleType === '기획' ? 'is-plan' : 'is-dev'
                          }`}
                        >
                          {row.roleType}
                        </span>
                        <strong>{row.owner}</strong>
                      </div>
                    </td>
                    <td className="rm-load-td-total">
                      <div className="rm-load-total-inner">
                        <strong>{row.taskCount}건</strong>
                        <span className="roadmap-sub-muted">
                          예상 {formatWeeks(row.totalEstimatedWeeks)} · 간트{' '}
                          {formatWeeks(row.totalGanttWeeks)}
                        </span>
                      </div>
                    </td>
                    {row.monthly.map((m) => {
                      const tone =
                        m.weeks === 0
                          ? 'is-zero'
                          : m.maxConcurrent >= 3
                            ? 'is-overload'
                            : m.maxConcurrent === 2
                              ? 'is-parallel'
                              : 'is-normal';
                      return (
                        <td key={m.monthIndex} className="rm-load-td-cell">
                          <div className={`roadmap-load-cell-box ${tone}`}>
                            <span>{m.weeks > 0 ? `${m.weeks}W` : '-'}</span>
                            {m.maxConcurrent >= 2 && (
                              <span className="roadmap-concurrent-tag">
                                ×{m.maxConcurrent}
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 등록 · 상세 수정 모달 (860px 표준 와이드 규격) */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div
            className="modal-box roadmap-edit-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title">
                {!canEdit
                  ? `과제 상세 (#${form.itemNo})`
                  : form.id
                    ? `과제 수정 (#${form.itemNo})`
                    : '2027 로드맵 과제 등록'}
              </h3>
              <button
                type="button"
                className="tasks-modal-close-btn"
                onClick={handleCloseModal}
                aria-label="모달 닫기"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="roadmap-modal-form">
              <div className="modal-body roadmap-modal-body">
                <fieldset disabled={!canEdit} className="roadmap-modal-fieldset">
                {/* 1. 기본 정보 */}
                <div className="roadmap-modal-section">
                  <div className="roadmap-modal-section-title">기본 과제 정보</div>

                  <div className="roadmap-form-grid-4">
                    <div className="form-group">
                      <label className="form-label">번호 *</label>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        required
                        value={form.itemNo}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            itemNo: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        className="form-input"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">구분</label>
                      <select
                        value={form.category}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            category: e.target.value as RoadmapCategory,
                          }))
                        }
                        className="form-select"
                      >
                        <option value="프로젝트">프로젝트</option>
                        <option value="운영">운영</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">진행 상태</label>
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            status: e.target.value as RoadmapStatus,
                          }))
                        }
                        className="form-select"
                      >
                        <option value="planned">계획됨</option>
                        <option value="in_progress">진행중</option>
                        <option value="done">완료</option>
                        <option value="on_hold">보류/조정</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">필수 여부</label>
                      <label className="roadmap-checkbox-box">
                        <input
                          type="checkbox"
                          checked={form.isRequired}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, isRequired: e.target.checked }))
                          }
                        />
                        <span>필수 과제 (Y)</span>
                      </label>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">과제명 *</label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, title: e.target.value }))
                      }
                      placeholder="예: [전시] UI/UX 개편"
                      className="form-input"
                    />
                  </div>

                  <div className="roadmap-form-grid-3">
                    <div className="form-group">
                      <label className="form-label">도메인</label>
                      <input
                        type="text"
                        value={form.domain}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, domain: e.target.value }))
                        }
                        placeholder="예: 주문, 전시, 회원, 공통"
                        className="form-input"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">발의처</label>
                      <input
                        type="text"
                        value={form.origin}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, origin: e.target.value }))
                        }
                        placeholder="예: 서비스기획, 커머스정보, 온라인MD"
                        className="form-input"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">목표 분기 (착수 기준)</label>
                      <select
                        value={form.targetQuarter}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, targetQuarter: e.target.value }))
                        }
                        className="form-select"
                      >
                        {ROADMAP_TARGET_QUARTER_OPTIONS.map((q) => (
                          <option key={q} value={q}>
                            {q}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="roadmap-form-grid-3">
                    <div className="form-group">
                      <label className="form-label">추진 목적</label>
                      <input
                        type="text"
                        list="roadmap-purpose-datalist"
                        value={form.purpose}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, purpose: e.target.value }))
                        }
                        className="form-input"
                      />
                      <datalist id="roadmap-purpose-datalist">
                        {ROADMAP_PURPOSE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt} />
                        ))}
                      </datalist>
                    </div>

                    <div className="form-group">
                      <label className="form-label">주요 기대효과</label>
                      <input
                        type="text"
                        value={form.expectedEffect}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, expectedEffect: e.target.value }))
                        }
                        placeholder="예: 고객 편의성, 업무 효율, 매출"
                        className="form-input"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">연관과제</label>
                      <input
                        type="text"
                        value={form.relatedTask}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, relatedTask: e.target.value }))
                        }
                        placeholder="예: UI / UX, 어드민 개편, 시스템"
                        className="form-input"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label">참고사항</label>
                    <input
                      type="text"
                      value={form.note}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, note: e.target.value }))
                      }
                      placeholder="세부 범위 또는 배경 참고사항"
                      className="form-input"
                    />
                  </div>
                </div>

                {/* 2. Notion 연동 */}
                <div className="roadmap-modal-section">
                  <div className="roadmap-modal-section-title">
                    <Link2 size={16} />
                    <span>Notion 과제 연동</span>
                  </div>
                  <div className="roadmap-notion-edit-grid">
                    <div className="form-group">
                      <label className="form-label">Notion 번호</label>
                      <input
                        type="text"
                        value={form.notionId}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, notionId: e.target.value }))
                        }
                        placeholder="예: 5490"
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Notion 페이지 URL</label>
                      <div className="roadmap-url-input-row">
                        <input
                          type="url"
                          value={form.notionUrl}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, notionUrl: e.target.value }))
                          }
                          placeholder="https://app.notion.com/p/..."
                          className="form-input"
                        />
                        {form.notionUrl.trim() && (
                          <a
                            href={form.notionUrl.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary roadmap-url-open-btn"
                          >
                            <ExternalLink size={15} />
                            <span>열기</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. 우선순위 및 점수 */}
                <div className="roadmap-modal-section">
                  <div className="roadmap-modal-section-head">
                    <div className="roadmap-modal-section-title">우선순위 가중치 점수</div>
                    <div className="roadmap-modal-total-score">
                      종합점수 <strong>{modalTotalScore}</strong> / 80점
                    </div>
                  </div>

                  <div className="roadmap-score-edit-grid">
                    <div className="form-group">
                      <label className="form-label">등급</label>
                      <select
                        value={form.priority}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            priority: e.target.value as RoadmapPriority,
                          }))
                        }
                        className="form-select"
                      >
                        <option value="상">상</option>
                        <option value="중">중</option>
                        <option value="하">하</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">매출 (×5, ~25)</label>
                      <input
                        type="number"
                        min={0}
                        max={25}
                        value={form.scoreSales}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            scoreSales: Number(e.target.value) || 0,
                          }))
                        }
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">고객편의 (×3, ~15)</label>
                      <input
                        type="number"
                        min={0}
                        max={15}
                        value={form.scoreUx}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            scoreUx: Number(e.target.value) || 0,
                          }))
                        }
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">업무효율 (×3, ~15)</label>
                      <input
                        type="number"
                        min={0}
                        max={15}
                        value={form.scoreEfficiency}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            scoreEfficiency: Number(e.target.value) || 0,
                          }))
                        }
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">비용절감 (×1, ~5)</label>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        value={form.scoreCost}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            scoreCost: Number(e.target.value) || 0,
                          }))
                        }
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">리스크 (×1, ~5)</label>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        value={form.scoreRisk}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            scoreRisk: Number(e.target.value) || 0,
                          }))
                        }
                        className="form-input"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">긴급 (×3, ~15)</label>
                      <input
                        type="number"
                        min={0}
                        max={15}
                        value={form.scoreUrgency}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            scoreUrgency: Number(e.target.value) || 0,
                          }))
                        }
                        className="form-input"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. 파트별 담당자 및 공수 */}
                <div className="roadmap-modal-section">
                  <div className="roadmap-modal-section-title">파트별 담당자 및 예상 공수 (W)</div>
                  <div className="roadmap-form-grid-3">
                    <div className="roadmap-part-box is-plan">
                      <div className="roadmap-part-box-title">서비스기획 (기획·디·퍼)</div>
                      <div className="roadmap-part-inputs">
                        <input
                          type="text"
                          value={form.planOwner}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, planOwner: e.target.value }))
                          }
                          placeholder="담당자 (예: 최범열)"
                          className="form-input"
                        />
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={form.planWeeks}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              planWeeks: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          placeholder="공수(W)"
                          className="form-input roadmap-weeks-input"
                        />
                      </div>
                    </div>

                    <div className="roadmap-part-box is-dev">
                      <div className="roadmap-part-box-title">커머스정보 (개발·QA)</div>
                      <div className="roadmap-part-inputs">
                        <input
                          type="text"
                          value={form.devOwner}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, devOwner: e.target.value }))
                          }
                          placeholder="담당자 (예: 원미란)"
                          className="form-input"
                        />
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          value={form.devWeeks}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              devWeeks: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          placeholder="공수(W)"
                          className="form-input roadmap-weeks-input"
                        />
                      </div>
                    </div>

                    <div className="roadmap-part-box is-pm">
                      <div className="roadmap-part-box-title">프로젝트 관리 (PM)</div>
                      <div className="roadmap-part-inputs">
                        <input
                          type="text"
                          value={form.pmOwner}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, pmOwner: e.target.value }))
                          }
                          placeholder="담당자 (예: 임태준)"
                          className="form-input"
                        />
                        <input
                          type="number"
                          min={0}
                          step={0.1}
                          value={form.pmWeeks}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              pmWeeks: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          placeholder="공수(W)"
                          className="form-input roadmap-weeks-input"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5. 52주 5단계 일정 피커 */}
                <div className="roadmap-modal-section">
                  <div className="roadmap-modal-section-head">
                    <div className="roadmap-modal-section-title">52주 5단계 일정 배치</div>
                    <div className="roadmap-picker-toolbar">
                      {ROADMAP_PHASE_KEYS.map((key) => {
                        const meta = ROADMAP_PHASE_META[key];
                        const count = form[meta.fieldKey].length;
                        return (
                          <button
                            key={key}
                            type="button"
                            className={`roadmap-brush-btn is-${key}-brush ${
                              pickerBrush === key ? 'is-active' : ''
                            }`}
                            onClick={() => setPickerBrush(key)}
                          >
                            {meta.shortLabel} ({count}W)
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className="btn btn-secondary roadmap-mini-btn"
                        onClick={() =>
                          handleSyncGroupWeeksFromGantt(
                            pickerBrush === 'dev' || pickerBrush === 'qa' ? 'dev' : 'planning'
                          )
                        }
                      >
                        합계 → 공수 반영
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary roadmap-mini-btn"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            [ROADMAP_PHASE_META[pickerBrush].fieldKey]: [],
                          }))
                        }
                      >
                        선택 비우기
                      </button>
                    </div>
                  </div>

                  <div className="roadmap-picker-months-grid">
                    {ROADMAP_MONTHS.map((m) => (
                      <div key={m.shortName} className="roadmap-picker-month-box">
                        <div className="roadmap-picker-month-label">
                          {m.krLabel} <span>({m.quarter})</span>
                        </div>
                        <div className="roadmap-picker-weeks-row">
                          {ROADMAP_WEEKS.slice(m.startWeekIdx, m.endWeekIdx + 1).map((w) => {
                            const phase = resolveWeekPhase(form, w.index);
                            const cls = phase ? ROADMAP_PHASE_META[phase].classKey : '';
                            return (
                              <button
                                key={w.index}
                                type="button"
                                className={`roadmap-picker-week-btn ${cls}`}
                                onClick={() => handleToggleModalWeek(w.index)}
                                title={
                                  phase
                                    ? `${w.label} (${ROADMAP_PHASE_META[phase].label})`
                                    : w.label
                                }
                              >
                                {w.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="roadmap-picker-summary">
                    {ROADMAP_PHASE_KEYS.map((key) => {
                      const meta = ROADMAP_PHASE_META[key];
                      const arr = form[meta.fieldKey];
                      if (arr.length === 0) return null;
                      return (
                        <span key={key}>
                          {meta.label}: <strong>{formatWeekRange(arr)}</strong>
                        </span>
                      );
                    })}
                    <span>
                      완료 예정(간트):{' '}
                      <strong className={`is-complete-${modalPreviewCompletion.tone}`}>
                        {modalPreviewCompletion.quarterLabel} · {modalPreviewCompletion.weekLabel}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* 6. 부서 간 협의 메모 */}
                <div className="roadmap-modal-section">
                  <label className="form-label">부서 간 협의 메모</label>
                  <textarea
                    rows={4}
                    value={form.memo}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, memo: e.target.value }))
                    }
                    placeholder="일정 조정 사유, 의존성, 유관부서 요청사항 등 기록"
                    className="form-textarea"
                  />
                  {isPublicAccess && canEdit && onPublicEditorNameChange && (
                    <div className="roadmap-public-editor-row">
                      <label className="form-label" htmlFor="roadmap-public-editor-input">
                        작성자 성명 (선택)
                      </label>
                      <input
                        id="roadmap-public-editor-input"
                        type="text"
                        value={publicEditorName}
                        onChange={(e) => onPublicEditorNameChange(e.target.value)}
                        placeholder="미입력 시 '시선 구성원'으로 기록됩니다"
                        className="form-input"
                      />
                    </div>
                  )}
                  {editingMeta && (
                    <div className="roadmap-modal-audit-line">
                      최종 수정: {editingMeta.updatedBy} ({formatUpdatedAt(editingMeta.updatedAt)})
                    </div>
                  )}
                </div>
                </fieldset>
              </div>

              <div className="modal-footer roadmap-modal-footer">
                <div className="roadmap-modal-footer-left">
                  {canEdit && editingMeta && (
                    <button
                      type="button"
                      className="btn btn-secondary roadmap-delete-btn"
                      onClick={() => void handleDeleteItem(editingMeta)}
                      disabled={isSavingForm}
                    >
                      <Trash2 size={15} />
                      <span>삭제</span>
                    </button>
                  )}
                </div>

                <div className="roadmap-modal-footer-right">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCloseModal}
                    disabled={isSavingForm}
                  >
                    {canEdit ? '취소' : '닫기'}
                  </button>
                  {canEdit && (
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={isSavingForm}
                    >
                      <Check size={16} />
                      <span>{isSavingForm ? '저장 중...' : form.id ? '변경 저장' : '과제 등록'}</span>
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
