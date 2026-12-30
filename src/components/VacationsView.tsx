import React, { useState, useMemo, useEffect } from 'react';
import type {
  VacationItem,
  VacationType,
  User,
  TaskItem,
  TaskAttachment,
  TaskTrack,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  KpiItem,
  KpiCycleSchedule,
} from '../types';
import {
  PlanningStorageService,
  computeTaskStatusByDates,
  getTodayDateString,
} from '../services/storage';
import { canManageUserPermissions } from '../constants/departments';
import { AttachmentField } from './common/AttachmentField';
import { KpiScheduleEditModal } from './kpi/KpiScheduleEditModal';
import {
  buildActiveKpiCalendarMilestones,
  formatShortDateRange,
  resolveCycleTimelineSteps,
} from './kpi/kpiSchedule';
import type { KpiCalendarMilestone } from './kpi/kpiSchedule';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  UserCheck,
  Trash2,
  X,
  FileText,
  Palette,
  Code,
  ExternalLink,
  Clock,
  CheckCircle2,
  Target,
  SlidersHorizontal,
  ArrowRight,
} from 'lucide-react';

interface VacationsViewProps {
  currentUser: User;
  isViewer: boolean;
  isPublicAccess?: boolean;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
  onNavigateToTasks?: () => void;
}

const VACATION_TYPES: { key: VacationType; label: string; classKey: string }[] = [
  { key: 'annual', label: '연차', classKey: 'vac-annual' },
  { key: 'morning_half', label: '오전반차', classKey: 'vac-morning-half' },
  { key: 'afternoon_half', label: '오후반차', classKey: 'vac-afternoon-half' },
  { key: 'special', label: '경조사', classKey: 'vac-special' },
  { key: 'substitute', label: '대체휴가', classKey: 'vac-substitute' },
  { key: 'other', label: '기타/공가', classKey: 'vac-other' },
];

const TRACK_CONFIG: Record<
  TaskTrack,
  {
    label: string;
    enLabel: string;
    classKey: string;
    icon: React.FC<{ size?: number; className?: string }>;
  }
> = {
  기획: {
    label: '기획',
    enLabel: 'Planning',
    classKey: 'track-planning',
    icon: FileText,
  },
  디자인: {
    label: '디자인',
    enLabel: 'Design',
    classKey: 'track-design',
    icon: Palette,
  },
  퍼블리싱: {
    label: '퍼블리싱',
    enLabel: 'Publishing',
    classKey: 'track-publishing',
    icon: Code,
  },
};

const TRACK_LIST: TaskTrack[] = ['기획', '디자인', '퍼블리싱'];

const TASK_CATEGORIES: TaskCategory[] = [
  '신규기획',
  '기능개선',
  '서비스운영',
  '데이터분석',
  '협업지원',
  '정책수립',
  '기획전',
];

const TASK_PRIORITIES: { key: TaskPriority; label: string; classKey: string }[] = [
  { key: 'urgent', label: '긴급', classKey: 'priority-urgent' },
  { key: 'high', label: '높음', classKey: 'priority-high' },
  { key: 'medium', label: '보통', classKey: 'priority-medium' },
  { key: 'low', label: '낮음', classKey: 'priority-low' },
];

const TASK_STATUSES: { key: TaskStatus; label: string; shortLabel: string; classKey: string }[] = [
  { key: 'backlog', label: '대기', shortLabel: '대기', classKey: 'status-backlog' },
  { key: 'in_progress', label: '진행중', shortLabel: '진행중', classKey: 'status-in_progress' },
  { key: 'done', label: '완료', shortLabel: '완료', classKey: 'status-done' },
];

function getDatePlusDaysString(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

function formatLocalDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getWeekdayLabel(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return WEEKDAY_NAMES[d.getDay()] || '';
}

// 캘린더 셀 내부 배지용 과제명 요약 헬퍼 (원문은 툴팁/상세 모달에서 그대로 노출)
function summarizeCalendarTaskTitle(rawTitle: string): string {
  let text = (rawTitle || '').trim();

  // 1. 앞머리 연도 표기 제거 (예: "2027년 자사몰·어드민..." -> "자사몰·어드민...")
  text = text.replace(/^20\d{2}년\s+/, '');

  // 2. 앞머리 대괄호 말머리 요약/생략
  const bracketMatch = text.match(/^\[([^\]]+)\]\s*(.+)$/);
  if (bracketMatch) {
    const prefix = bracketMatch[1].trim();
    const rest = bracketMatch[2].trim().replace(/^20\d{2}년\s+/, '');
    if (rest.length >= 5) {
      text = rest;
    } else {
      const shortPrefix = prefix
        .replace(/Front\s*UI\s*Renewal/i, 'UI개편')
        .replace(/Renewal/i, '개편')
        .trim();
      text = `[${shortPrefix}] ${rest}`;
    }
  }

  return text.replace(/\s+/g, ' ').trim();
}

// 일자별 더보기 팝업용 과제명 정리 (좌측 파트 배지와 중복되는 동일 말머리만 제거하고 [UI개편] 등 의미 말머리는 보존)
function cleanDayModalTaskTitle(rawTitle: string, track: TaskTrack): string {
  const trimmed = (rawTitle || '').trim();
  if (track === '기획') {
    return trimmed.replace(/^\[(?:기획|서비스기획)\]\s*/i, '');
  }
  if (track === '디자인') {
    return trimmed.replace(/^\[디자인\]\s*/i, '');
  }
  if (track === '퍼블리싱') {
    return trimmed.replace(/^\[(?:퍼블|퍼블리싱)\]\s*/i, '');
  }
  return trimmed;
}

function resolveDayModalWorkspaceUrl(task: TaskItem): string | null {
  const candidate =
    task.artifactUrl && !task.artifactUrl.includes('figma.com')
      ? task.artifactUrl
      : task.links?.find((l) => l.url && !l.url.includes('figma.com'))?.url || '';
  const match = candidate.match(/[?&]project=([a-zA-Z0-9_-]+)/);
  const wpId = match ? match[1] : task.workspaceProjectId || null;
  if (wpId) {
    return `https://bychoi-space.github.io/workspace/viewer.html?project=${wpId}`;
  }
  return candidate.trim() || null;
}

function resolveDayModalFigmaUrl(task: TaskItem): string | null {
  if (task.figmaUrl?.trim()) return task.figmaUrl.trim();
  const fromLinks = task.links?.find((l) => l.url && l.url.includes('figma.com'))?.url;
  if (fromLinks) return fromLinks;
  if (task.artifactUrl && task.artifactUrl.includes('figma.com')) return task.artifactUrl;
  return null;
}

export const VacationsView: React.FC<VacationsViewProps> = ({
  currentUser,
  isViewer,
  isPublicAccess = false,
  onShowToast,
}) => {
  const [todayStr] = useState<string>(() => formatLocalDate(new Date()));

  const [vacations, setVacations] = useState<VacationItem[]>(() => PlanningStorageService.getVacations());
  const [tasks, setTasks] = useState<TaskItem[]>(() => PlanningStorageService.getTasks());
  const [kpis, setKpis] = useState<KpiItem[]>(() =>
    isPublicAccess ? [] : PlanningStorageService.getKpis()
  );
  const [kpiScheduleOverrides, setKpiScheduleOverrides] = useState<
    Record<string, KpiCycleSchedule>
  >(() => (isPublicAccess ? {} : PlanningStorageService.getKpiScheduleOverrides()));
  const [teamMembers, setTeamMembers] = useState<User[]>(() =>
    PlanningStorageService.getServicePlanningMembers()
  );
  const canManageKpiSchedule = !isPublicAccess && canManageUserPermissions(currentUser);

  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedMobileDate, setSelectedMobileDate] = useState<string>(todayStr);

  // 필터 상태: 'all' | 'kpi' | 'vacation' | '기획' | '디자인' | '퍼블리싱'
  const [filterType, setFilterType] = useState<'all' | 'kpi' | 'vacation' | TaskTrack>('all');
  const [onlyActiveTasks, setOnlyActiveTasks] = useState<boolean>(false);

  // 휴가 모달 상태
  const [isVacationModalOpen, setIsVacationModalOpen] = useState(false);
  const [editingVacation, setEditingVacation] = useState<VacationItem | null>(null);

  // 업무 등록/상세/수정 통합 모달 상태 (서비스기획 업무 관리 화면과 100% 동일)
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  // KPI 공식 평가 일정 상세 모달 및 관리자 일정 조정 모달 상태
  const [selectedKpiMilestone, setSelectedKpiMilestone] =
    useState<KpiCalendarMilestone | null>(null);
  const [editingKpiScheduleCycle, setEditingKpiScheduleCycle] = useState<{
    year: number;
    quarter: KpiCycleSchedule['quarter'];
    schedule: KpiCycleSchedule;
  } | null>(null);

  // 일자별 전체 일정 더보기 모달 (데스크톱/태블릿용 - 상세 확인 후 복귀를 위해 선택 일자 상태 유지)
  const [selectedDayDateStr, setSelectedDayDateStr] = useState<string | null>(null);
  const [dayModalFilter, setDayModalFilter] = useState<
    'all' | 'kpi' | 'vacation' | TaskTrack
  >('all');

  const handleOpenDayDetail = (dateStr: string) => {
    setSelectedDayDateStr(dateStr);
    setDayModalFilter('all');
  };

  // 실제로 KPI가 1건 이상 등록된 평가 기수의 자동/조정 마일스톤 산출
  const activeKpiMilestones = useMemo(
    () => buildActiveKpiCalendarMilestones(kpis, kpiScheduleOverrides),
    [kpis, kpiScheduleOverrides]
  );

  const resolveDefaultMember = (members: User[]): User => {
    const matched = members.find(
      (m) => String(m.id) === String(currentUser.id) || m.name.trim() === currentUser.name.trim()
    );
    if (matched) return matched;
    if (currentUser.role !== 'viewer') return currentUser;
    return members[0] || currentUser;
  };

  const [taskFormData, setTaskFormData] = useState(() => {
    const initialMembers = PlanningStorageService.getServicePlanningMembers();
    const initialAssignee =
      initialMembers.find(
        (m) => String(m.id) === String(currentUser.id) || m.name.trim() === currentUser.name.trim()
      ) ||
      (currentUser.role !== 'viewer' ? currentUser : initialMembers[0]) ||
      currentUser;

    const defaultStart = getTodayDateString();
    const defaultDue = getDatePlusDaysString(14);
    return {
      title: '',
      category: '신규기획' as TaskCategory,
      track: '기획' as TaskTrack,
      assigneeId: initialAssignee.id,
      assigneeName: initialAssignee.name,
      priority: 'medium' as TaskPriority,
      status: computeTaskStatusByDates(defaultStart, defaultDue),
      startDate: defaultStart,
      dueDate: defaultDue,
      description: '',
      linkUrl: '',
      figmaUrl: '',
      attachments: [] as TaskAttachment[],
    };
  });

  // 업무 등록 모달 열기
  const handleOpenCreateTaskModal = () => {
    if (isViewer) {
      onShowToast('유관부서(읽기 전용) 모드에서는 새 업무를 등록할 수 없습니다.', 'error');
      return;
    }
    const latestMembers = PlanningStorageService.getServicePlanningMembers();
    setTeamMembers(latestMembers);
    const defaultAssignee = resolveDefaultMember(latestMembers);
    const defaultStart = getTodayDateString();
    const defaultDue = getDatePlusDaysString(14);
    const defaultTrack: TaskTrack =
      filterType === '기획' || filterType === '디자인' || filterType === '퍼블리싱'
        ? filterType
        : '기획';

    setEditingTask(null);
    setTaskFormData({
      title: '',
      category: '신규기획',
      track: defaultTrack,
      assigneeId: defaultAssignee.id,
      assigneeName: defaultAssignee.name,
      priority: 'medium',
      status: computeTaskStatusByDates(defaultStart, defaultDue),
      startDate: defaultStart,
      dueDate: defaultDue,
      description: '',
      linkUrl: '',
      figmaUrl: '',
      attachments: [],
    });
    setIsTaskModalOpen(true);
  };

  // 업무 상세 조회 및 수정 모달 열기 (서비스기획 업무 관리와 동일)
  const handleOpenEditTaskModal = (task: TaskItem) => {
    const latestMembers = PlanningStorageService.getServicePlanningMembers();
    setTeamMembers(latestMembers);
    const matchedAssignee = latestMembers.find(
      (m) => String(m.id) === String(task.assigneeId) || m.name.trim() === task.assigneeName?.trim()
    );

    const planningUrl =
      task.artifactUrl && !task.artifactUrl.includes('figma.com')
        ? task.artifactUrl
        : task.links?.find((l) => l.url && !l.url.includes('figma.com'))?.url || '';
    const figmaUrl =
      task.figmaUrl ||
      task.links?.find((l) => l.url && l.url.includes('figma.com'))?.url ||
      (task.artifactUrl && task.artifactUrl.includes('figma.com') ? task.artifactUrl : '');

    setEditingTask(task);
    setTaskFormData({
      title: task.title,
      category: task.category,
      track: task.track || '기획',
      assigneeId: matchedAssignee ? matchedAssignee.id : task.assigneeId,
      assigneeName: matchedAssignee ? matchedAssignee.name : task.assigneeName,
      priority: task.priority,
      status: computeTaskStatusByDates(
        task.startDate,
        task.dueDate,
        getTodayDateString(),
        task.status
      ),
      startDate: task.startDate || '',
      dueDate: task.dueDate || '',
      description: task.description,
      linkUrl: planningUrl,
      figmaUrl: figmaUrl || '',
      attachments: Array.isArray(task.attachments) ? task.attachments : [],
    });
    setIsTaskModalOpen(true);
  };

  const handleTaskAttachmentsChange = (nextAttachments: TaskAttachment[]) => {
    setTaskFormData((prev) => ({
      ...prev,
      attachments: nextAttachments,
    }));
    if (editingTask && !isViewer) {
      const updated = PlanningStorageService.updateTask(
        editingTask.id,
        { attachments: nextAttachments },
        currentUser,
        { syncToNotion: false }
      );
      setEditingTask(updated);
      refreshAll();
    }
  };

  // 업무 저장 (신규 등록 / 기존 수정 통합)
  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer) {
      onShowToast('유관부서(읽기 전용) 모드에서는 변경 사항을 저장할 수 없습니다.', 'error');
      return;
    }

    if (!taskFormData.title.trim()) {
      onShowToast('업무 제목을 입력해 주세요.', 'error');
      return;
    }

    if (
      taskFormData.startDate &&
      taskFormData.dueDate &&
      taskFormData.startDate > taskFormData.dueDate
    ) {
      onShowToast('마감일은 시작일보다 이전일 수 없습니다.', 'error');
      return;
    }

    const autoStatus = computeTaskStatusByDates(
      taskFormData.startDate,
      taskFormData.dueDate,
      getTodayDateString(),
      editingTask?.status
    );
    const trimmedUrl = taskFormData.linkUrl.trim();
    const trimmedFigma = taskFormData.figmaUrl.trim();
    const normalizedLinks: { title: string; url: string }[] = [];
    if (trimmedUrl) {
      normalizedLinks.push({
        title: trimmedUrl.includes('workspace') ? '기획서 뷰어' : '산출물 링크',
        url: trimmedUrl,
      });
    }
    if (trimmedFigma) {
      normalizedLinks.push({
        title: 'Figma 디자인 시안',
        url: trimmedFigma,
      });
    }

    try {
      if (editingTask) {
        PlanningStorageService.updateTask(
          editingTask.id,
          {
            title: taskFormData.title.trim(),
            category: taskFormData.category,
            track: taskFormData.track,
            assigneeId: taskFormData.assigneeId,
            assigneeName: taskFormData.assigneeName,
            priority: taskFormData.priority,
            status: autoStatus,
            startDate: taskFormData.startDate,
            dueDate: taskFormData.dueDate,
            description: taskFormData.description,
            artifactUrl: trimmedUrl || undefined,
            figmaUrl: trimmedFigma || undefined,
            links: normalizedLinks,
            attachments: taskFormData.attachments,
          },
          currentUser
        );
        onShowToast(`[${taskFormData.track}] 업무 정보가 성공적으로 수정되었습니다.`, 'success');
      } else {
        PlanningStorageService.createTask(
          {
            title: taskFormData.title.trim(),
            category: taskFormData.category,
            track: taskFormData.track,
            assigneeId: taskFormData.assigneeId,
            assigneeName: taskFormData.assigneeName,
            priority: taskFormData.priority,
            status: autoStatus,
            startDate: taskFormData.startDate,
            dueDate: taskFormData.dueDate,
            progress: autoStatus === 'done' ? 100 : 0,
            description: taskFormData.description,
            artifactUrl: trimmedUrl || undefined,
            figmaUrl: trimmedFigma || undefined,
            links: normalizedLinks,
            attachments: taskFormData.attachments,
          },
          currentUser
        );
        onShowToast(`새로운 [${taskFormData.track}] 업무가 등록되었습니다.`, 'success');
      }
      setIsTaskModalOpen(false);
      refreshAll();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '작업 중 오류가 발생했습니다.';
      onShowToast(errorMsg, 'error');
    }
  };

  // 업무 삭제
  const handleDeleteTask = (taskId: string, title: string) => {
    if (isViewer) {
      onShowToast('유관부서(읽기 전용) 모드에서는 삭제할 수 없습니다.', 'error');
      return;
    }
    const targetTask = tasks.find((t) => t.id === taskId);
    const isNotionLinked =
      String(taskId).startsWith('notion-') || Boolean(targetTask?.notionUrl);
    const confirmMessage = isNotionLinked
      ? `정말 "${title}" 업무를 삭제하시겠습니까?\n(포털 삭제와 함께 Notion 과제도 휴지통으로 이동됩니다)`
      : `정말 "${title}" 업무를 삭제하시겠습니까? (감사 로그에 기록됩니다)`;

    if (window.confirm(confirmMessage)) {
      PlanningStorageService.deleteTask(taskId);
      onShowToast(
        isNotionLinked
          ? '업무가 삭제되었으며 Notion 휴지통으로 이동되었습니다.'
          : '업무가 삭제되었습니다.',
        'info'
      );
      setIsTaskModalOpen(false);
      refreshAll();
    }
  };

  const [formData, setFormData] = useState(() => {
    const initialMembers = PlanningStorageService.getServicePlanningMembers();
    const defaultUser =
      initialMembers.find(
        (m) => String(m.id) === String(currentUser.id) || m.name.trim() === currentUser.name.trim()
      ) ||
      (currentUser.role !== 'viewer' ? currentUser : initialMembers[0]) ||
      currentUser;
    const defaultDeputy =
      initialMembers.find((m) => String(m.id) !== String(defaultUser.id)) || defaultUser;

    return {
      userId: defaultUser.id,
      userName: defaultUser.name,
      department: '서비스기획팀',
      type: 'annual' as VacationType,
      startDate: todayStr,
      endDate: todayStr,
      deputyId: defaultDeputy.id,
      deputyName: defaultDeputy.name,
      contact: '',
      notes: '',
    };
  });

  const refreshAll = React.useCallback(() => {
    setVacations(PlanningStorageService.getVacations());
    setTasks(PlanningStorageService.getTasks());
    if (!isPublicAccess) {
      setKpis(PlanningStorageService.getKpis());
      setKpiScheduleOverrides(PlanningStorageService.getKpiScheduleOverrides());
    }
    setTeamMembers(PlanningStorageService.getServicePlanningMembers());
  }, [isPublicAccess]);

  useEffect(() => {
    const handleStorageUpdate = () => {
      refreshAll();
    };
    window.addEventListener('ds-portal-vacations-updated', handleStorageUpdate);
    window.addEventListener('ds-portal-tasks-updated', handleStorageUpdate);
    window.addEventListener('ds-portal-kpis-updated', handleStorageUpdate);
    window.addEventListener('ds-portal-kpi-schedules-updated', handleStorageUpdate);
    window.addEventListener('ds-portal-users-updated', handleStorageUpdate);
    void PlanningStorageService.syncWithNotion();
    return () => {
      window.removeEventListener('ds-portal-vacations-updated', handleStorageUpdate);
      window.removeEventListener('ds-portal-tasks-updated', handleStorageUpdate);
      window.removeEventListener('ds-portal-kpis-updated', handleStorageUpdate);
      window.removeEventListener('ds-portal-kpi-schedules-updated', handleStorageUpdate);
      window.removeEventListener('ds-portal-users-updated', handleStorageUpdate);
    };
  }, [refreshAll]);

  // 모달 열기 (신규 휴가 신청 - 기본 대상자를 현재 로그인된 서비스기획팀원으로 지정)
  const handleOpenCreateModal = (presetDate?: string) => {
    if (isViewer) {
      onShowToast('유관부서(읽기 전용) 모드에서는 휴가를 등록할 수 없습니다.', 'error');
      return;
    }
    const latestMembers = PlanningStorageService.getServicePlanningMembers();
    setTeamMembers(latestMembers);

    const defaultUser = resolveDefaultMember(latestMembers);
    const defaultDeputy =
      latestMembers.find((m) => String(m.id) !== String(defaultUser.id)) || defaultUser;
    const targetDate = presetDate || todayStr;

    setEditingVacation(null);
    setFormData({
      userId: defaultUser.id,
      userName: defaultUser.name,
      department: '서비스기획팀',
      type: 'annual',
      startDate: targetDate,
      endDate: targetDate,
      deputyId: defaultDeputy.id,
      deputyName: defaultDeputy.name,
      contact: '010-',
      notes: '',
    });
    setIsVacationModalOpen(true);
  };

  // 모달 열기 (휴가 수정 or 상세)
  const handleOpenEditModal = (item: VacationItem) => {
    const latestMembers = PlanningStorageService.getServicePlanningMembers();
    setTeamMembers(latestMembers);

    const matchedUser = latestMembers.find(
      (m) => String(m.id) === String(item.userId) || m.name.trim() === item.userName?.trim()
    );
    const matchedDeputy = latestMembers.find(
      (m) => String(m.id) === String(item.deputyId) || m.name.trim() === item.deputyName?.trim()
    );

    setEditingVacation(item);
    setFormData({
      userId: matchedUser ? matchedUser.id : item.userId,
      userName: matchedUser ? matchedUser.name : item.userName,
      department: item.department || '서비스기획팀',
      type: item.type,
      startDate: item.startDate,
      endDate: item.endDate,
      deputyId: matchedDeputy ? matchedDeputy.id : item.deputyId,
      deputyName: matchedDeputy ? matchedDeputy.name : item.deputyName,
      contact: item.contact,
      notes: item.notes,
    });
    setIsVacationModalOpen(true);
  };

  // 휴가 저장 처리
  const handleSaveVacation = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer) {
      onShowToast('유관부서(읽기 전용) 모드에서는 변경할 수 없습니다.', 'error');
      return;
    }

    if (new Date(formData.startDate) > new Date(formData.endDate)) {
      onShowToast('종료일은 시작일보다 이전일 수 없습니다.', 'error');
      return;
    }

    try {
      if (editingVacation) {
        PlanningStorageService.updateVacation(editingVacation.id, {
          userId: formData.userId,
          userName: formData.userName,
          department: formData.department,
          type: formData.type,
          startDate: formData.startDate,
          endDate: formData.endDate,
          deputyId: formData.deputyId,
          deputyName: formData.deputyName,
          contact: formData.contact,
          notes: formData.notes,
        });
        onShowToast('휴가 일정이 수정되었습니다.', 'success');
      } else {
        PlanningStorageService.createVacation({
          userId: formData.userId,
          userName: formData.userName,
          department: formData.department,
          type: formData.type,
          startDate: formData.startDate,
          endDate: formData.endDate,
          deputyId: formData.deputyId,
          deputyName: formData.deputyName,
          contact: formData.contact,
          notes: formData.notes,
        });
        onShowToast('휴가 일정이 등록되었습니다.', 'success');
      }
      setIsVacationModalOpen(false);
      refreshAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '처리 중 오류 발생';
      onShowToast(msg, 'error');
    }
  };

  // 휴가 삭제 처리
  const handleDeleteVacation = (id: string, name: string) => {
    if (isViewer) return;
    if (window.confirm(`정말 ${name} 님의 휴가 일정을 취소하시겠습니까?`)) {
      PlanningStorageService.deleteVacation(id);
      onShowToast('휴가 일정이 취소되었습니다.', 'info');
      setIsVacationModalOpen(false);
      refreshAll();
    }
  };

  // 캘린더 네비게이션
  const handlePrevMonth = () => {
    const nextMonthDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
    setCurrentDate(nextMonthDate);
    setSelectedMobileDate(formatLocalDate(nextMonthDate));
  };

  const handleNextMonth = () => {
    const nextMonthDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
    setCurrentDate(nextMonthDate);
    setSelectedMobileDate(formatLocalDate(nextMonthDate));
  };

  const handleSetToday = () => {
    const now = new Date();
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedMobileDate(formatLocalDate(now));
  };

  // 특정 일자의 필터링된 KPI 마일스톤 / 휴가 / 업무 반환 헬퍼
  const getDaySchedules = (dateStr: string) => {
    const dayKpiMilestones =
      filterType === 'all' || filterType === 'kpi'
        ? activeKpiMilestones.filter(
          (ms) => dateStr >= ms.startDate && dateStr <= ms.endDate
        )
        : [];

    const dayVacations =
      filterType === 'all' || filterType === 'vacation'
        ? vacations.filter((v) => dateStr >= v.startDate && dateStr <= v.endDate)
        : [];

    let dayTasks =
      filterType === 'vacation' || filterType === 'kpi'
        ? []
        : tasks.filter(
          (t) =>
            Boolean(t.startDate && t.dueDate) &&
            dateStr >= t.startDate &&
            dateStr <= t.dueDate
        );

    if (filterType === '기획' || filterType === '디자인' || filterType === '퍼블리싱') {
      dayTasks = dayTasks.filter((t) => t.track === filterType);
    }

    if (onlyActiveTasks) {
      dayTasks = dayTasks.filter((t) => ['in_progress', 'review'].includes(t.status));
    }

    // 파트 순서 (기획 -> 디자인 -> 퍼블리싱) 1순위, 동일 파트 내 시작일·마감일·제목 순 정렬
    const trackOrder: Record<string, number> = {
      기획: 0,
      디자인: 1,
      퍼블리싱: 2,
    };
    dayTasks = [...dayTasks].sort((a, b) => {
      const trackDiff = (trackOrder[a.track] ?? 0) - (trackOrder[b.track] ?? 0);
      if (trackDiff !== 0) return trackDiff;
      const startDiff = (a.startDate || '').localeCompare(b.startDate || '');
      if (startDiff !== 0) return startDiff;
      const dueDiff = (a.dueDate || '').localeCompare(b.dueDate || '');
      if (dueDiff !== 0) return dueDiff;
      return (a.title || '').localeCompare(b.title || '');
    });

    return { dayKpiMilestones, dayVacations, dayTasks };
  };

  // 캘린더 날짜 매트릭스 계산
  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDayIndex = new Date(year, month, 1).getDay(); // 0(일) ~ 6(토)
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = [];

    // 이전 달 잔여일
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const prevDate = new Date(year, month - 1, d);
      days.push({
        dateStr: formatLocalDate(prevDate),
        dayNum: d,
        isCurrentMonth: false,
      });
    }

    // 현재 달 날짜
    for (let d = 1; d <= daysInMonth; d++) {
      const monthStr = String(month + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      days.push({
        dateStr: `${year}-${monthStr}-${dayStr}`,
        dayNum: d,
        isCurrentMonth: true,
      });
    }

    // 다음 달 날짜 채우기 (총 35 or 42 셀)
    const totalCells = Math.ceil(days.length / 7) * 7;
    const remaining = totalCells - days.length;
    for (let d = 1; d <= remaining; d++) {
      const nextDate = new Date(year, month + 1, d);
      days.push({
        dateStr: formatLocalDate(nextDate),
        dayNum: d,
        isCurrentMonth: false,
      });
    }

    return days;
  }, [currentDate]);

  // 모바일 선택 일자 상세 데이터
  const {
    dayKpiMilestones: mobileSelectedKpis,
    dayVacations: mobileSelectedVacations,
    dayTasks: mobileSelectedTasks,
  } = getDaySchedules(selectedMobileDate);
  const mobileSelectedData = {
    dateStr: selectedMobileDate,
    weekday: getWeekdayLabel(selectedMobileDate),
    kpiMilestones: mobileSelectedKpis,
    vacations: mobileSelectedVacations,
    tasks: mobileSelectedTasks,
  };

  // 하위 상세/등록 모달 열림 여부 (열려 있는 동안 일자 더보기 모달은 뒤에서 대기 후 닫히면 즉시 복귀)
  const isChildDetailModalOpen =
    isVacationModalOpen ||
    isTaskModalOpen ||
    Boolean(selectedKpiMilestone) ||
    Boolean(editingKpiScheduleCycle);

  // 일자별 더보기 팝업 실시간 파생 데이터
  const dayModalData = selectedDayDateStr
    ? (() => {
        const {
          dayKpiMilestones: mKpis,
          dayVacations: mVacations,
          dayTasks: mTasks,
        } = getDaySchedules(selectedDayDateStr);

        const planningCount = mTasks.filter((t) => t.track === '기획').length;
        const designCount = mTasks.filter((t) => t.track === '디자인').length;
        const pubCount = mTasks.filter((t) => t.track === '퍼블리싱').length;
        const totalCount = mKpis.length + mVacations.length + mTasks.length;

        const counts = {
          kpi: mKpis.length,
          vacation: mVacations.length,
          기획: planningCount,
          디자인: designCount,
          퍼블리싱: pubCount,
        };

        const effectiveFilter =
          dayModalFilter !== 'all' && counts[dayModalFilter] === 0 ? 'all' : dayModalFilter;

        const filteredKpis =
          effectiveFilter === 'all' || effectiveFilter === 'kpi' ? mKpis : [];
        const filteredVacations =
          effectiveFilter === 'all' || effectiveFilter === 'vacation' ? mVacations : [];
        const filteredTasks =
          effectiveFilter === 'all'
            ? mTasks
            : effectiveFilter === '기획' ||
                effectiveFilter === '디자인' ||
                effectiveFilter === '퍼블리싱'
              ? mTasks.filter((t) => t.track === effectiveFilter)
              : [];

        const nonEmptyCategoryCount =
          (mKpis.length > 0 ? 1 : 0) +
          (mVacations.length > 0 ? 1 : 0) +
          (planningCount > 0 ? 1 : 0) +
          (designCount > 0 ? 1 : 0) +
          (pubCount > 0 ? 1 : 0);

        return {
          dateStr: selectedDayDateStr,
          weekday: getWeekdayLabel(selectedDayDateStr),
          totalCount,
          counts,
          effectiveFilter,
          showFilterBar: nonEmptyCategoryCount >= 2,
          filteredKpis,
          filteredVacations,
          filteredTasks,
        };
      })()
    : null;

  return (
    <div className="schedule-container">
      {/* 1. 캘린더 네비게이션 & 파트 필터 바 */}
      <div className="card schedule-control-card">
        {/* 상단 컨트롤 라인: 월 이동 + 일정 등록 액션 */}
        <div className="schedule-nav-bar">
          <div className="schedule-month-nav">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="btn btn-secondary schedule-month-arrow-btn"
              title="이전 달"
              aria-label="이전 달"
            >
              <ChevronLeft size={18} />
            </button>
            <h2 className="schedule-month-title">
              {currentDate.getFullYear()}년 {currentDate.getMonth() + 1}월
            </h2>
            <button
              type="button"
              onClick={handleNextMonth}
              className="btn btn-secondary schedule-month-arrow-btn"
              title="다음 달"
              aria-label="다음 달"
            >
              <ChevronRight size={18} />
            </button>
            <button
              type="button"
              onClick={handleSetToday}
              className="btn btn-secondary schedule-today-btn"
            >
              이번 달
            </button>
          </div>

          <div className="schedule-nav-actions">
            <button
              type="button"
              onClick={() => handleOpenCreateModal()}
              className="btn btn-secondary schedule-summary-action-btn"
              disabled={isViewer}
              title={isViewer ? '유관부서 모드에서는 등록이 제한됩니다' : '휴가 등록'}
            >
              <Plus size={16} /> 휴가 신청
            </button>
            <button
              type="button"
              onClick={handleOpenCreateTaskModal}
              className="btn btn-primary schedule-summary-action-btn"
              disabled={isViewer}
              title={
                isViewer
                  ? '유관부서(읽기 전용) 모드에서는 등록이 제한됩니다'
                  : '새 기획/디자인/퍼블리싱 업무 등록'
              }
            >
              <Plus size={16} /> 업무 등록
            </button>
          </div>
        </div>

        {/* 하단 필터 바: 파트별 토글 필터 칩 */}
        <div className="schedule-filter-bar">
          <div className="schedule-filter-group">
            <div className="schedule-filter-chips">
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className={`schedule-filter-chip chip-all ${filterType === 'all' ? 'active' : ''}`}
              >
                <span>전체 일정</span>
              </button>

              <button
                type="button"
                onClick={() => setFilterType('kpi')}
                className={`schedule-filter-chip chip-kpi ${filterType === 'kpi' ? 'active' : ''}`}
              >
                <Target size={14} />
                <span>KPI 평가 일정 ({activeKpiMilestones.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilterType('vacation')}
                className={`schedule-filter-chip chip-vacation ${filterType === 'vacation' ? 'active' : ''
                  }`}
              >
                <CalendarIcon size={14} />
                <span>휴가 일정 ({vacations.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilterType('기획')}
                className={`schedule-filter-chip chip-planning ${filterType === '기획' ? 'active' : ''
                  }`}
              >
                <FileText size={14} />
                <span>기획 업무 ({tasks.filter((t) => t.track === '기획').length})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilterType('디자인')}
                className={`schedule-filter-chip chip-design ${filterType === '디자인' ? 'active' : ''
                  }`}
              >
                <Palette size={14} />
                <span>디자인 업무 ({tasks.filter((t) => t.track === '디자인').length})</span>
              </button>

              <button
                type="button"
                onClick={() => setFilterType('퍼블리싱')}
                className={`schedule-filter-chip chip-publishing ${filterType === '퍼블리싱' ? 'active' : ''
                  }`}
              >
                <Code size={14} />
                <span>퍼블리싱 업무 ({tasks.filter((t) => t.track === '퍼블리싱').length})</span>
              </button>
            </div>
          </div>

          {/* 진행중 업무만 보기 토글 체크박스 */}
          <label className="schedule-active-only-toggle">
            <input
              type="checkbox"
              checked={onlyActiveTasks}
              onChange={(e) => setOnlyActiveTasks(e.target.checked)}
            />
            <span>진행중 업무만 보기</span>
          </label>
        </div>
      </div>

      {/* 3. 월간 종합 캘린더 뷰 */}
      <div className="schedule-calendar-section">
        <div className="card schedule-calendar-card">
          {/* 요일 헤더 (일: 레드, 토: 블루) */}
          <div className="schedule-weekdays">
            <div className="schedule-weekday is-sun">일</div>
            <div className="schedule-weekday">월</div>
            <div className="schedule-weekday">화</div>
            <div className="schedule-weekday">수</div>
            <div className="schedule-weekday">목</div>
            <div className="schedule-weekday">금</div>
            <div className="schedule-weekday is-sat">토</div>
          </div>

          {/* 달력 날짜 그리드 (7열 균등 분할) */}
          <div className="schedule-calendar-grid">
            {calendarDays.map((cell, idx) => {
              const dayOfWeek = idx % 7;
              const isSunday = dayOfWeek === 0;
              const isSaturday = dayOfWeek === 6;
              const isToday = cell.dateStr === todayStr;
              const isMobileSelected = cell.dateStr === selectedMobileDate;

              const {
                dayKpiMilestones: cellKpis,
                dayVacations: cellVacations,
                dayTasks: cellTasks,
              } = getDaySchedules(cell.dateStr);
              const totalItemsCount =
                cellKpis.length + cellVacations.length + cellTasks.length;

              // 최대 10개 항목까지 노출하고 초과분은 '+N개 더보기' 버튼으로 처리 (KPI 마일스톤 최상단 우선 노출)
              const MAX_DISPLAY = 10;
              const displayKpis = cellKpis.slice(0, MAX_DISPLAY);
              const remainAfterKpi = Math.max(0, MAX_DISPLAY - displayKpis.length);
              const displayVacations = cellVacations.slice(0, remainAfterKpi);
              const remainingSlots = Math.max(
                0,
                remainAfterKpi - displayVacations.length
              );
              const displayTasks = cellTasks.slice(0, remainingSlots);
              const overflowCount =
                totalItemsCount -
                (displayKpis.length + displayVacations.length + displayTasks.length);

              const cellClasses = [
                'schedule-day-cell',
                !cell.isCurrentMonth ? 'is-outside' : '',
                cell.isCurrentMonth && isSunday ? 'is-sunday' : '',
                cell.isCurrentMonth && isSaturday ? 'is-saturday' : '',
                isToday ? 'is-today' : '',
                isMobileSelected ? 'is-mobile-selected' : '',
                isViewer ? 'is-viewer' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <div
                  key={idx}
                  className={cellClasses}
                  onClick={() => {
                    setSelectedMobileDate(cell.dateStr);
                    if (typeof window !== 'undefined' && window.innerWidth > 767 && !isViewer) {
                      handleOpenCreateModal(cell.dateStr);
                    }
                  }}
                >
                  {/* 날짜 상단 헤더 */}
                  <div className="schedule-day-header">
                    <span
                      className={`schedule-day-num ${isToday ? 'is-today' : ''} ${isSunday ? 'is-sun' : isSaturday ? 'is-sat' : ''
                        }`}
                    >
                      {cell.dayNum}
                    </span>

                    {totalItemsCount > 0 && (
                      <span
                        className="schedule-day-count"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenDayDetail(cell.dateStr);
                        }}
                        title="해당 일자 전체 일정 보기"
                      >
                        {totalItemsCount}건
                      </span>
                    )}
                  </div>

                  {/* 데스크톱 & 태블릿용 일정 배지 목록 */}
                  <div className="schedule-day-events">
                    {/* 0. KPI 공식 평가 마일스톤 배지 */}
                    {displayKpis.map((ms) => (
                      <div
                        key={ms.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedKpiMilestone(ms);
                        }}
                        className={`schedule-event-badge is-kpi-milestone tone-${ms.tone}`}
                        title={`[KPI 공식 일정] ${ms.cycleFullLabel} — ${ms.phaseTitle} (${ms.startDate} ~ ${ms.endDate})`}
                      >
                        <span className="schedule-kpi-tag">KPI</span>
                        <span className="schedule-event-text">{ms.calendarBadgeText}</span>
                      </div>
                    ))}

                    {/* A. 휴가 배지 노출 */}
                    {displayVacations.map((v) => {
                      const typeConfig =
                        VACATION_TYPES.find((t) => t.key === v.type) || VACATION_TYPES[0];
                      return (
                        <div
                          key={`vac-${v.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEditModal(v);
                          }}
                          className={`schedule-event-badge is-vacation ${typeConfig.classKey}`}
                          title={`[휴가] ${v.userName} (${typeConfig.label}) / 대리: ${v.deputyName}`}
                        >
                          <span className="schedule-event-text">
                            {v.userName.split(' ')[0]} ({typeConfig.label})
                          </span>
                        </div>
                      );
                    })}

                    {/* B. 업무 배지 노출 (요약 과제명, 컬러로 파트 구분) */}
                    {displayTasks.map((t) => {
                      const trackCfg = TRACK_CONFIG[t.track] || TRACK_CONFIG['기획'];
                      const summaryTitle = summarizeCalendarTaskTitle(t.title);

                      return (
                        <div
                          key={`task-${t.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEditTaskModal(t);
                          }}
                          className={`schedule-event-badge is-task ${trackCfg.classKey}`}
                          title={`[${t.track}] ${t.title} (${t.assigneeName}) / 기간: ${t.startDate} ~ ${t.dueDate}`}
                        >
                          <span className="schedule-event-text">{summaryTitle}</span>
                        </div>
                      );
                    })}

                    {/* C. 10개 초과 시 '+N개 더보기' 버튼 */}
                    {overflowCount > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenDayDetail(cell.dateStr);
                        }}
                        className="schedule-more-btn"
                      >
                        +{overflowCount}개 더보기
                      </button>
                    )}
                  </div>

                  {/* 모바일 전용 컬러 인디케이터 도트 */}
                  {totalItemsCount > 0 && (
                    <div className="schedule-mobile-dots" aria-hidden="true">
                      {cellKpis.slice(0, 2).map((ms) => (
                        <span key={`mdot-k-${ms.id}`} className="schedule-dot is-kpi" />
                      ))}
                      {cellVacations.slice(0, 2).map((v) => (
                        <span key={`mdot-v-${v.id}`} className="schedule-dot is-vacation" />
                      ))}
                      {cellTasks.slice(0, 3).map((t) => {
                        const trackCfg = TRACK_CONFIG[t.track] || TRACK_CONFIG['기획'];
                        return (
                          <span
                            key={`mdot-t-${t.id}`}
                            className={`schedule-dot ${trackCfg.classKey}`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 모바일 전용: 선택된 날짜의 상세 일정 패널 (767px 이하 노출) */}
        <div className="card schedule-mobile-day-panel">
          <div className="schedule-mobile-day-header">
            <div className="schedule-mobile-day-title-wrap">
              <CalendarIcon size={17} className="schedule-mobile-day-icon" />
              <h3 className="schedule-mobile-day-title">
                {mobileSelectedData.dateStr} ({mobileSelectedData.weekday}) 일정
              </h3>
              <span className="schedule-mobile-day-badge">
                총{' '}
                {mobileSelectedData.kpiMilestones.length +
                  mobileSelectedData.vacations.length +
                  mobileSelectedData.tasks.length}
                건
              </span>
            </div>

            {!isViewer && (
              <button
                type="button"
                onClick={() => handleOpenCreateModal(mobileSelectedData.dateStr)}
                className="btn btn-primary schedule-mobile-add-btn"
              >
                <Plus size={15} /> 휴가 신청
              </button>
            )}
          </div>

          {mobileSelectedData.kpiMilestones.length === 0 &&
            mobileSelectedData.vacations.length === 0 &&
            mobileSelectedData.tasks.length === 0 ? (
            <div className="schedule-mobile-empty">
              선택한 일자에 등록된 KPI 공식 일정, 휴가 또는 진행 업무가 없습니다.
            </div>
          ) : (
            <div className="schedule-mobile-agenda-list">
              {/* 선택 일자 KPI 공식 일정 카드 */}
              {mobileSelectedData.kpiMilestones.map((ms) => (
                <div
                  key={`mob-kpi-${ms.id}`}
                  onClick={() => setSelectedKpiMilestone(ms)}
                  className={`schedule-mobile-agenda-item is-kpi-milestone tone-${ms.tone}`}
                >
                  <div className="schedule-mobile-agenda-top">
                    <span className="schedule-kpi-tag">KPI 공식 일정</span>
                    <span className="schedule-mobile-agenda-period">
                      {ms.startDate === ms.endDate
                        ? ms.startDate
                        : `${ms.startDate} ~ ${ms.endDate}`}
                    </span>
                  </div>
                  <div className="schedule-mobile-agenda-title">
                    [{ms.cycleFullLabel}] {ms.phaseTitle}
                  </div>
                </div>
              ))}

              {/* 선택 일자 휴가 카드 */}
              {mobileSelectedData.vacations.map((v) => {
                const typeConfig =
                  VACATION_TYPES.find((t) => t.key === v.type) || VACATION_TYPES[0];
                return (
                  <div
                    key={`mob-vac-${v.id}`}
                    onClick={() => handleOpenEditModal(v)}
                    className={`schedule-mobile-agenda-item is-vacation ${typeConfig.classKey}`}
                  >
                    <div className="schedule-mobile-agenda-top">
                      <span className={`schedule-type-badge ${typeConfig.classKey}`}>
                        휴가 · {typeConfig.label}
                      </span>
                      <span className="schedule-mobile-agenda-period">
                        {v.startDate} ~ {v.endDate}
                      </span>
                    </div>
                    <div className="schedule-mobile-agenda-main">
                      <strong className="schedule-mobile-agenda-name">{v.userName}</strong>
                      <span className="schedule-mobile-agenda-sub">
                        업무 대행자: {v.deputyName || '-'}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* 선택 일자 업무 카드 */}
              {mobileSelectedData.tasks.map((t) => {
                const trackCfg = TRACK_CONFIG[t.track] || TRACK_CONFIG['기획'];
                const TrackIcon = trackCfg.icon;
                return (
                  <div
                    key={`mob-task-${t.id}`}
                    onClick={() => handleOpenEditTaskModal(t)}
                    className={`schedule-mobile-agenda-item is-task ${trackCfg.classKey}`}
                  >
                    <div className="schedule-mobile-agenda-top">
                      <div className="schedule-mobile-agenda-badges">
                        <span className={`tasks-badge-track ${trackCfg.classKey}`}>
                          <TrackIcon size={13} /> {trackCfg.label}
                        </span>
                        <span className="tasks-badge-category">{t.category}</span>
                      </div>
                      <span className="schedule-mobile-agenda-assignee">
                        <UserCheck size={14} /> {t.assigneeName}
                      </span>
                    </div>
                    <div className="schedule-mobile-agenda-title">{t.title}</div>
                    <div className="schedule-mobile-agenda-period">
                      <Clock size={14} /> {t.startDate} ~ {t.dueDate}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 4. 휴가 등록/수정 모달 */}
      {isVacationModalOpen && (
        <div className="modal-overlay" onClick={() => setIsVacationModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {editingVacation ? '휴가 상세' : '휴가 등록'}
              </h3>
              <button
                type="button"
                onClick={() => setIsVacationModalOpen(false)}
                className="tasks-modal-close-btn"
                aria-label="모달 닫기"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveVacation} className="tasks-modal-form">
              <div className="modal-body">
                {/* 대상자 & 유형 */}
                <div className="tasks-form-grid-2">
                  <div className="form-group">
                    <label className="form-label">휴가 대상자 *</label>
                    <select
                      disabled={isViewer}
                      value={formData.userId}
                      onChange={(e) => {
                        const target = teamMembers.find(
                          (m) => String(m.id) === String(e.target.value)
                        );
                        setFormData({
                          ...formData,
                          userId: e.target.value,
                          userName: target ? target.name : formData.userName,
                        });
                      }}
                      className="form-select"
                    >
                      {!teamMembers.some((m) => String(m.id) === String(formData.userId)) &&
                        formData.userName && (
                          <option value={formData.userId}>{formData.userName}</option>
                        )}
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">휴가 유형 *</label>
                    <select
                      disabled={isViewer}
                      value={formData.type}
                      onChange={(e) =>
                        setFormData({ ...formData, type: e.target.value as VacationType })
                      }
                      className="form-select"
                    >
                      {VACATION_TYPES.map((t) => (
                        <option key={t.key} value={t.key}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 기간 */}
                <div className="tasks-form-grid-2">
                  <div className="form-group">
                    <label className="form-label">시작일 *</label>
                    <input
                      type="date"
                      disabled={isViewer}
                      required
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      className="form-input"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">종료일 *</label>
                    <input
                      type="date"
                      disabled={isViewer}
                      required
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      className="form-input"
                    />
                  </div>
                </div>

                {/* 대리업무자 & 연락처 */}
                <div className="tasks-form-grid-2">
                  <div className="form-group">
                    <label className="form-label">업무 대행자 (대리자) *</label>
                    <select
                      disabled={isViewer}
                      value={formData.deputyId}
                      onChange={(e) => {
                        const dep = teamMembers.find(
                          (m) => String(m.id) === String(e.target.value)
                        );
                        setFormData({
                          ...formData,
                          deputyId: e.target.value,
                          deputyName: dep ? dep.name : formData.deputyName,
                        });
                      }}
                      className="form-select"
                    >
                      {!teamMembers.some((m) => String(m.id) === String(formData.deputyId)) &&
                        formData.deputyName && (
                          <option value={formData.deputyId}>{formData.deputyName}</option>
                        )}
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">비상연락망</label>
                    <input
                      type="text"
                      disabled={isViewer}
                      placeholder="010-XXXX-XXXX"
                      value={formData.contact}
                      onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                      className="form-input"
                    />
                  </div>
                </div>

                {/* 인수인계 메모 */}
                <div className="form-group">
                  <label className="form-label">인수인계 사항 및 사유</label>
                  <textarea
                    disabled={isViewer}
                    rows={3}
                    placeholder="부재 중 긴급 대응 방법이나 완료된 기획건을 인수인계 메모로 남겨주세요..."
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="form-textarea"
                  />
                </div>

                {/* 감사 추적 정보 표시 */}
                {editingVacation && (
                  <div className="tasks-audit-bar">
                    <span>
                      최초 등록: <strong>{editingVacation.createdBy}</strong> (
                      {new Date(editingVacation.createdAt).toLocaleString('ko-KR')})
                    </span>
                    <span>
                      최종 수정: <strong>{editingVacation.updatedBy}</strong> (
                      {new Date(editingVacation.updatedAt).toLocaleString('ko-KR')})
                    </span>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                {editingVacation && !isViewer && (
                  <button
                    type="button"
                    onClick={() => handleDeleteVacation(editingVacation.id, editingVacation.userName)}
                    className="btn btn-danger tasks-modal-delete-btn"
                  >
                    <Trash2 size={15} /> 일정 취소
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsVacationModalOpen(false)}
                  className="btn btn-secondary"
                >
                  {isViewer ? '닫기' : '취소'}
                </button>
                {!isViewer && (
                  <button type="submit" className="btn btn-primary">
                    {editingVacation ? '수정 완료' : '등록 완료'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. 일자별 전체 일정 더보기 모달 (Day Schedule Modal - 와이드 정렬 리스트 & 필터) */}
      {dayModalData && !isChildDetailModalOpen && (
        <div className="modal-overlay" onClick={() => setSelectedDayDateStr(null)}>
          <div className="modal-box schedule-day-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header schedule-day-modal-header">
              <div className="tasks-modal-header-left">
                <CalendarIcon size={18} className="schedule-mobile-day-icon" />
                <h3 className="modal-title">
                  {dayModalData.dateStr} ({dayModalData.weekday}) 일정
                </h3>
                <span className="schedule-day-modal-total-pill">
                  총 {dayModalData.totalCount}건
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDayDateStr(null)}
                className="tasks-modal-close-btn"
                aria-label="모달 닫기"
              >
                <X size={20} />
              </button>
            </div>

            {dayModalData.showFilterBar && (
              <div className="schedule-day-modal-filter-bar">
                <button
                  type="button"
                  onClick={() => setDayModalFilter('all')}
                  className={`schedule-day-filter-chip ${
                    dayModalData.effectiveFilter === 'all' ? 'active' : ''
                  }`}
                >
                  <span>전체</span>
                  <span className="schedule-day-filter-count">{dayModalData.totalCount}</span>
                </button>

                {dayModalData.counts.kpi > 0 && (
                  <button
                    type="button"
                    onClick={() => setDayModalFilter('kpi')}
                    className={`schedule-day-filter-chip is-kpi ${
                      dayModalData.effectiveFilter === 'kpi' ? 'active' : ''
                    }`}
                  >
                    <span>KPI 일정</span>
                    <span className="schedule-day-filter-count">{dayModalData.counts.kpi}</span>
                  </button>
                )}

                {dayModalData.counts.vacation > 0 && (
                  <button
                    type="button"
                    onClick={() => setDayModalFilter('vacation')}
                    className={`schedule-day-filter-chip is-vacation ${
                      dayModalData.effectiveFilter === 'vacation' ? 'active' : ''
                    }`}
                  >
                    <span>휴가</span>
                    <span className="schedule-day-filter-count">
                      {dayModalData.counts.vacation}
                    </span>
                  </button>
                )}

                {TRACK_LIST.map((tk) => {
                  const count = dayModalData.counts[tk];
                  if (count === 0) return null;
                  const tkCfg = TRACK_CONFIG[tk];
                  const TkIcon = tkCfg.icon;
                  return (
                    <button
                      key={tk}
                      type="button"
                      onClick={() => setDayModalFilter(tk)}
                      className={`schedule-day-filter-chip ${tkCfg.classKey} ${
                        dayModalData.effectiveFilter === tk ? 'active' : ''
                      }`}
                    >
                      <TkIcon size={14} />
                      <span>{tk}</span>
                      <span className="schedule-day-filter-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="modal-body schedule-day-modal-body">
              {dayModalData.totalCount === 0 ? (
                <div className="schedule-day-modal-empty">
                  해당 일자에 등록된 일정이 없습니다.
                </div>
              ) : (
                <div className="schedule-modal-stack">
                  {/* 1) KPI 공식 평가 일정 섹션 (건수가 있을 때만 노출) */}
                  {dayModalData.filteredKpis.length > 0 && (
                    <section className="schedule-day-modal-section">
                      <div className="schedule-day-modal-section-head">
                        <h4 className="schedule-day-modal-section-title">KPI 공식 평가 일정</h4>
                        <span className="schedule-day-modal-section-count">
                          {dayModalData.filteredKpis.length}건
                        </span>
                      </div>
                      <div className="schedule-day-row-list">
                        {dayModalData.filteredKpis.map((ms) => (
                          <div
                            key={ms.id}
                            onClick={() => setSelectedKpiMilestone(ms)}
                            className={`schedule-day-row is-kpi-milestone tone-${ms.tone}`}
                          >
                            <div className="schedule-day-col-badge">
                              <span className="schedule-kpi-tag">KPI</span>
                            </div>
                            <div className="schedule-day-col-main">
                              <span className="schedule-day-row-title">
                                [{ms.cycleFullLabel}] {ms.phaseTitle}
                              </span>
                            </div>
                            <div className="schedule-day-col-meta">
                              <span className="schedule-day-row-period">
                                {formatShortDateRange(ms.startDate, ms.endDate)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 2) 팀원 휴가 및 부재 섹션 (건수가 있을 때만 노출, 0건 빈 문구 제거) */}
                  {dayModalData.filteredVacations.length > 0 && (
                    <section className="schedule-day-modal-section">
                      <div className="schedule-day-modal-section-head">
                        <h4 className="schedule-day-modal-section-title">팀원 휴가 및 부재</h4>
                        <span className="schedule-day-modal-section-count">
                          {dayModalData.filteredVacations.length}건
                        </span>
                      </div>
                      <div className="schedule-day-row-list">
                        {dayModalData.filteredVacations.map((v) => {
                          const typeConfig =
                            VACATION_TYPES.find((t) => t.key === v.type) || VACATION_TYPES[0];
                          return (
                            <div
                              key={v.id}
                              onClick={() => handleOpenEditModal(v)}
                              className={`schedule-day-row is-vacation ${typeConfig.classKey}`}
                            >
                              <div className="schedule-day-col-badge">
                                <span className={`schedule-type-badge ${typeConfig.classKey}`}>
                                  {typeConfig.label}
                                </span>
                              </div>
                              <div className="schedule-day-col-main">
                                <span className="schedule-day-row-title">{v.userName}</span>
                                <span className="schedule-day-row-sub">
                                  대행: {v.deputyName || '-'}
                                </span>
                              </div>
                              <div className="schedule-day-col-meta">
                                <span
                                  className="schedule-day-row-period"
                                  title={`${v.startDate} ~ ${v.endDate}`}
                                >
                                  {formatShortDateRange(v.startDate, v.endDate)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* 3) 진행 업무 섹션 (건수가 있을 때만 노출, 고정 열 정렬 및 산출물 바로가기 제공) */}
                  {dayModalData.filteredTasks.length > 0 && (
                    <section className="schedule-day-modal-section">
                      <div className="schedule-day-modal-section-head">
                        <h4 className="schedule-day-modal-section-title">서비스기획 업무</h4>
                        <span className="schedule-day-modal-section-count">
                          {dayModalData.filteredTasks.length}건
                        </span>
                      </div>
                      <div className="schedule-day-row-list">
                        {dayModalData.filteredTasks.map((t) => {
                          const trackCfg = TRACK_CONFIG[t.track] || TRACK_CONFIG['기획'];
                          const TrackIcon = trackCfg.icon;
                          const displayTitle = cleanDayModalTaskTitle(t.title, t.track);
                          const autoStatus = computeTaskStatusByDates(
                            t.startDate,
                            t.dueDate,
                            todayStr,
                            t.status
                          );
                          const statusCfg =
                            TASK_STATUSES.find((s) => s.key === autoStatus) || TASK_STATUSES[1];
                          const workspaceUrl = resolveDayModalWorkspaceUrl(t);
                          const figmaUrl = resolveDayModalFigmaUrl(t);
                          const notionUrl = t.notionUrl?.trim() || null;
                          const isDueToday = t.dueDate === dayModalData.dateStr;

                          return (
                            <div
                              key={t.id}
                              onClick={() => handleOpenEditTaskModal(t)}
                              className={`schedule-day-row is-task ${trackCfg.classKey}`}
                            >
                              <div className="schedule-day-col-badge">
                                <span className={`tasks-badge-track ${trackCfg.classKey}`}>
                                  <TrackIcon size={14} /> {t.track}
                                </span>
                              </div>

                              <div className="schedule-day-col-main">
                                <div className="schedule-day-title-line">
                                  <span className="schedule-day-row-title" title={t.title}>
                                    {displayTitle}
                                  </span>
                                  {isDueToday && autoStatus !== 'done' && (
                                    <span className="schedule-day-due-pill">마감일</span>
                                  )}
                                </div>

                                {(workspaceUrl || figmaUrl || notionUrl) && (
                                  <div className="schedule-day-row-links">
                                    {workspaceUrl && (
                                      <a
                                        href={workspaceUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="tasks-card-link-chip is-workspace"
                                        title="기획서 산출물 새 창 열기"
                                      >
                                        기획서{t.version ? ` v${t.version}` : ''}{' '}
                                        <ExternalLink size={12} />
                                      </a>
                                    )}
                                    {figmaUrl && (
                                      <a
                                        href={figmaUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="tasks-card-link-chip is-figma"
                                        title="Figma 디자인 시안 새 창 열기"
                                      >
                                        Figma <ExternalLink size={12} />
                                      </a>
                                    )}
                                    {notionUrl && (
                                      <a
                                        href={notionUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="tasks-card-link-chip is-notion"
                                        title="Notion 과제 새 창 열기"
                                      >
                                        Notion <ExternalLink size={12} />
                                      </a>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="schedule-day-col-meta">
                                <span className={`schedule-day-status-chip ${statusCfg.classKey}`}>
                                  <span className={`tasks-status-dot ${statusCfg.classKey}`} />
                                  {statusCfg.shortLabel}
                                </span>
                                <span className="schedule-day-row-assignee">{t.assigneeName}</span>
                                <span
                                  className="schedule-day-row-period"
                                  title={`${t.startDate} ~ ${t.dueDate}`}
                                >
                                  {formatShortDateRange(t.startDate, t.dueDate)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>

            <div className="modal-footer schedule-day-modal-footer">
              {!isViewer && (
                <button
                  type="button"
                  onClick={() => handleOpenCreateModal(dayModalData.dateStr)}
                  className="btn btn-secondary"
                >
                  <Plus size={15} /> 휴가 신청
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedDayDateStr(null)}
                className="btn btn-primary"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. 서비스기획 업무 등록 / 상세 조회 / 수정 통합 모달 (서비스기획 업무 관리와 100% 동일) */}
      {isTaskModalOpen && (
        <div className="modal-overlay" onClick={() => setIsTaskModalOpen(false)}>
          <div
            className="modal-box tasks-detail-modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="tasks-modal-header-left">
                <h3 className="modal-title">
                  {editingTask ? '업무 상세' : '업무 등록'}
                </h3>
                {isViewer && <span className="tasks-viewer-chip">조회 전용</span>}
              </div>
              <button
                type="button"
                onClick={() => setIsTaskModalOpen(false)}
                className="tasks-modal-close-btn"
                aria-label="모달 닫기"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="tasks-modal-form">
              <div className="modal-body">
                {/* 0. 파트 구분 (기획 / 디자인 / 퍼블리싱 3단 세그먼트 버튼) */}
                <div className="form-group tasks-modal-track-group">
                  <label className="form-label">업무 파트 구분 *</label>
                  <div className="tasks-modal-track-grid">
                    {TRACK_LIST.map((trackKey) => {
                      const config = TRACK_CONFIG[trackKey];
                      const isSelected = taskFormData.track === trackKey;
                      const IconComponent = config.icon;
                      return (
                        <button
                          key={trackKey}
                          type="button"
                          disabled={isViewer}
                          onClick={() => setTaskFormData({ ...taskFormData, track: trackKey })}
                          className={`tasks-modal-track-btn ${config.classKey} ${isSelected ? 'active' : ''
                            }`}
                        >
                          <div className="tasks-modal-track-info">
                            <div className="tasks-modal-track-icon-box">
                              <IconComponent size={16} />
                            </div>
                            <div className="tasks-modal-track-text">
                              <div className="tasks-modal-track-name">{config.label}</div>
                            </div>
                          </div>
                          {isSelected && (
                            <CheckCircle2 size={16} className="tasks-modal-track-check" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 1. 업무명 */}
                <div className="form-group">
                  <label className="form-label">업무명 *</label>
                  <input
                    type="text"
                    disabled={isViewer}
                    required
                    value={taskFormData.title}
                    onChange={(e) => setTaskFormData({ ...taskFormData, title: e.target.value })}
                    placeholder="예: 통합 멤버십 등급 개편안 설계"
                    className="form-input"
                  />
                </div>

                {/* 2. 메타데이터 1행 (3열): 카테고리 & 담당자 & 우선순위 */}
                <div className="tasks-form-grid-3">
                  <div className="form-group">
                    <label className="form-label">카테고리</label>
                    <select
                      disabled={isViewer}
                      value={taskFormData.category}
                      onChange={(e) =>
                        setTaskFormData({
                          ...taskFormData,
                          category: e.target.value as TaskCategory,
                        })
                      }
                      className="form-select"
                    >
                      {TASK_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">담당자</label>
                    <select
                      disabled={isViewer}
                      value={taskFormData.assigneeId}
                      onChange={(e) => {
                        const targetUser = teamMembers.find(
                          (m) => String(m.id) === String(e.target.value)
                        );
                        setTaskFormData({
                          ...taskFormData,
                          assigneeId: e.target.value,
                          assigneeName: targetUser ? targetUser.name : '',
                        });
                      }}
                      className="form-select"
                    >
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">우선순위</label>
                    <select
                      disabled={isViewer}
                      value={taskFormData.priority}
                      onChange={(e) =>
                        setTaskFormData({
                          ...taskFormData,
                          priority: e.target.value as TaskPriority,
                        })
                      }
                      className="form-select"
                    >
                      {TASK_PRIORITIES.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 3. 메타데이터 2행 (3열): 시작일 & 마감일 & 진행 상태 */}
                <div className="tasks-form-grid-3">
                  <div className="form-group">
                    <label className="form-label">시작일</label>
                    <input
                      type="date"
                      disabled={isViewer}
                      value={taskFormData.startDate}
                      onChange={(e) => {
                        const nextStart = e.target.value;
                        setTaskFormData({
                          ...taskFormData,
                          startDate: nextStart,
                          status: computeTaskStatusByDates(nextStart, taskFormData.dueDate),
                        });
                      }}
                      className="form-input"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">마감일</label>
                    <input
                      type="date"
                      disabled={isViewer}
                      value={taskFormData.dueDate}
                      onChange={(e) => {
                        const nextDue = e.target.value;
                        setTaskFormData({
                          ...taskFormData,
                          dueDate: nextDue,
                          status: computeTaskStatusByDates(taskFormData.startDate, nextDue),
                        });
                      }}
                      className="form-input"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">진행 상태</label>
                    {(() => {
                      const autoStatus = computeTaskStatusByDates(
                        taskFormData.startDate,
                        taskFormData.dueDate,
                        getTodayDateString(),
                        editingTask?.status
                      );
                      const autoStatusCfg =
                        TASK_STATUSES.find((s) => s.key === autoStatus) || TASK_STATUSES[1];
                      return (
                        <div
                          className={`tasks-auto-status-box ${autoStatusCfg.classKey}`}
                          aria-live="polite"
                        >
                          <span className="tasks-auto-status-main">
                            <span className={`tasks-status-dot ${autoStatusCfg.classKey}`} />
                            <span>{autoStatusCfg.label}</span>
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* 4. 상세 내용 */}
                <div className="form-group">
                  <label className="form-label">상세 기획 내용 및 요구사항</label>
                  <textarea
                    disabled={isViewer}
                    rows={3}
                    value={taskFormData.description}
                    onChange={(e) =>
                      setTaskFormData({ ...taskFormData, description: e.target.value })
                    }
                    placeholder="기획 배경, 주요 변경 범위, 개발 협의 이슈 등을 상세히 기록하세요..."
                    className="form-textarea"
                  />
                </div>

                {/* 5. 기획서(Workspace) & 디자인 시안(Figma) 산출물 링크 2열 입력 및 통합 연동 카드 */}
                {(() => {
                  const candidateUrl = taskFormData.linkUrl.trim();
                  const wpMatch = candidateUrl.match(/[?&]project=([a-zA-Z0-9_-]+)/);
                  const wpId = wpMatch
                    ? wpMatch[1]
                    : !taskFormData.linkUrl && editingTask?.workspaceProjectId
                      ? editingTask.workspaceProjectId
                      : null;
                  const viewerUrl = wpId
                    ? `https://bychoi-space.github.io/workspace/viewer.html?project=${wpId}`
                    : null;
                  const activeFigmaUrl = taskFormData.figmaUrl.trim() || null;
                  const isNotionLinked =
                    editingTask &&
                    (Boolean(editingTask.notionUrl) || String(editingTask.id).startsWith('notion-'));

                  let figmaMetaLabel = 'Figma 디자인 시안';
                  if (activeFigmaUrl) {
                    if (activeFigmaUrl.includes('l9Zw8nYYaKBs1mmAqxx5ZF')) {
                      figmaMetaLabel = '100. 운영';
                    } else if (activeFigmaUrl.includes('5tx1QKw7gAPwrJy4DlC3FD')) {
                      figmaMetaLabel = '01. 상품';
                    }
                    const nodeMatch = activeFigmaUrl.match(/[?&]node-id=([0-9]+-[0-9]+)/);
                    if (nodeMatch) {
                      figmaMetaLabel = `${figmaMetaLabel} · 노드 #${nodeMatch[1]}`;
                    }
                  }

                  const visibleCardsCount =
                    (wpId ? 1 : 0) + (activeFigmaUrl ? 1 : 0) + (isNotionLinked ? 1 : 0);
                  const gridColClass =
                    visibleCardsCount === 3
                      ? 'is-three-col'
                      : visibleCardsCount === 2
                        ? 'is-two-col'
                        : 'is-single-col';

                  return (
                    <>
                      <div className="tasks-form-grid-2">
                        <div className="form-group">
                          <label className="form-label">기획서 / 산출물 링크 (Workspace)</label>
                          <div className="tasks-single-link-row">
                            <input
                              type="url"
                              disabled={isViewer}
                              placeholder="https://bychoi-space.github.io/workspace/viewer.html?project=..."
                              value={taskFormData.linkUrl}
                              onChange={(e) =>
                                setTaskFormData({ ...taskFormData, linkUrl: e.target.value })
                              }
                              className="form-input tasks-single-link-input"
                            />
                            {taskFormData.linkUrl.trim() && !wpId && (
                              <a
                                href={taskFormData.linkUrl.trim()}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-secondary tasks-single-link-open-btn"
                                title="새 창에서 산출물 링크 열기"
                              >
                                <ExternalLink size={15} /> 열기
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="form-group">
                          <label className="form-label">디자인 시안 링크 (Figma)</label>
                          <div className="tasks-single-link-row">
                            <input
                              type="url"
                              disabled={isViewer}
                              placeholder="https://www.figma.com/design/..."
                              value={taskFormData.figmaUrl}
                              onChange={(e) =>
                                setTaskFormData({ ...taskFormData, figmaUrl: e.target.value })
                              }
                              className="form-input tasks-single-link-input"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 5-B. 첨부 파일 업로드 · 새창열기(Google 읽기 전용) · 다운로드 (공통 컴포넌트) */}
                      <AttachmentField
                        attachments={taskFormData.attachments}
                        isViewer={isViewer}
                        uploaderName={currentUser.name || '시스템'}
                        storageFolder="tasks"
                        onAttachmentsChange={handleTaskAttachmentsChange}
                        onShowToast={onShowToast}
                      />

                      {visibleCardsCount > 0 && (
                        <div className={`tasks-integrations-grid ${gridColClass}`}>
                          {wpId && viewerUrl && (
                            <div className="tasks-integration-card is-workspace">
                              <div className="tasks-integration-card-top">
                                <span className="tasks-badge-workspace">
                                  기획서 v{editingTask?.version || '0.1'}
                                </span>
                                <span className="tasks-integration-meta">
                                  워크스페이스 ({wpId})
                                  {editingTask?.period ? ` · ${editingTask.period}` : ''}
                                </span>
                              </div>
                              <div className="tasks-integration-card-actions">
                                <a
                                  href={viewerUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn btn-secondary tasks-single-link-open-btn"
                                >
                                  <ExternalLink size={14} /> 기획서 뷰어
                                </a>
                                <a
                                  href="https://bychoi-space.github.io/workspace/index.html"
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn btn-secondary tasks-single-link-open-btn"
                                >
                                  <ExternalLink size={14} /> 워크스페이스
                                </a>
                              </div>
                            </div>
                          )}

                          {activeFigmaUrl && (
                            <div className="tasks-integration-card is-figma">
                              <div className="tasks-integration-card-top">
                                <span className="tasks-badge-figma">Figma 시안</span>
                                <span className="tasks-integration-meta">{figmaMetaLabel}</span>
                              </div>
                              <div className="tasks-integration-card-actions">
                                <a
                                  href={activeFigmaUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn btn-secondary tasks-single-link-open-btn"
                                >
                                  <ExternalLink size={14} /> Figma 시안 열기
                                </a>
                              </div>
                            </div>
                          )}

                          {isNotionLinked && (
                            <div className="tasks-integration-card is-notion">
                              <div className="tasks-integration-card-top">
                                <span className="tasks-badge-notion">Notion 연동</span>
                                <span className="tasks-integration-meta">
                                  Sisun-Tasks 양방향 동기화 적용됨
                                </span>
                              </div>
                              {editingTask?.notionUrl && (
                                <div className="tasks-integration-card-actions">
                                  <a
                                    href={editingTask.notionUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="btn btn-secondary tasks-single-link-open-btn"
                                  >
                                    <ExternalLink size={14} /> Notion 열기
                                  </a>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* 감사 정보 표시 (기존 데이터인 경우) */}
                {editingTask && (
                  <div className="tasks-audit-bar">
                    <span>
                      최초 등록: {editingTask.createdBy} (
                      {new Date(editingTask.createdAt).toLocaleDateString()})
                    </span>
                    <span>
                      최종 수정: {editingTask.updatedBy} (
                      {new Date(editingTask.updatedAt).toLocaleTimeString()})
                    </span>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                {editingTask && !isViewer && (
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(editingTask.id, editingTask.title)}
                    className="btn btn-danger tasks-modal-delete-btn"
                  >
                    <Trash2 size={15} /> 삭제
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="btn btn-secondary"
                >
                  {isViewer ? '닫기' : '취소'}
                </button>
                {!isViewer && (
                  <button type="submit" className="btn btn-primary">
                    {editingTask ? '변경사항 저장' : '업무 등록 완료'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. KPI 공식 평가 일정 상세 및 진행 현황 모달 */}
      {selectedKpiMilestone &&
        (() => {
          const ms = selectedKpiMilestone;
          const timelineInfo = resolveCycleTimelineSteps(ms.schedule, todayStr);
          return (
            <div
              className="modal-overlay"
              onClick={() => setSelectedKpiMilestone(null)}
            >
              <div
                className="modal-box schedule-kpi-detail-modal-box"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-header">
                  <div className="tasks-modal-header-left">
                    <span className="schedule-kpi-tag">KPI 공식 일정</span>
                    <h3 className="modal-title">
                      {ms.cycleFullLabel} — {ms.phaseTitle}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedKpiMilestone(null)}
                    className="tasks-modal-close-btn"
                    aria-label="모달 닫기"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="modal-body">
                  <div className="schedule-kpi-stats-grid">
                    <div className="schedule-kpi-stat-box">
                      <span className="schedule-kpi-stat-label">등록된 KPI 목표</span>
                      <strong className="schedule-kpi-stat-val">{ms.stats.kpiCount}건</strong>
                    </div>
                    <div className="schedule-kpi-stat-box">
                      <span className="schedule-kpi-stat-label">본인 자가평가</span>
                      <strong className="schedule-kpi-stat-val">
                        {ms.stats.selfDoneCount} / {ms.stats.kpiCount}건
                      </strong>
                    </div>
                    <div className="schedule-kpi-stat-box">
                      <span className="schedule-kpi-stat-label">다면평가 참여 과제</span>
                      <strong className="schedule-kpi-stat-val">
                        {ms.stats.peerParticipatedKpiCount} / {ms.stats.kpiCount}건
                      </strong>
                    </div>
                    <div className="schedule-kpi-stat-box">
                      <span className="schedule-kpi-stat-label">실장 최종확정</span>
                      <strong className="schedule-kpi-stat-val">
                        {ms.stats.finalDoneCount} / {ms.stats.kpiCount}건
                      </strong>
                    </div>
                  </div>

                  <div className="schedule-kpi-phase-table">
                    {timelineInfo.steps.map((st) => {
                      const isCurrentClicked =
                        st.key === ms.phaseKey ||
                        (st.key === 'execution' &&
                          (ms.phaseKey === 'exec_start' || ms.phaseKey === 'exec_end'));
                      return (
                        <div
                          key={st.key}
                          className={`schedule-kpi-phase-row ${isCurrentClicked ? 'is-current-clicked' : ''
                            }`}
                        >
                          <div>
                            <strong>
                              [{st.stepLabel}] {st.title}
                            </strong>
                          </div>
                          <span>
                            {formatShortDateRange(st.startDate, st.endDate)}
                            {st.dDayBadge ? ` (${st.dDayBadge})` : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="modal-footer">
                  {canManageKpiSchedule && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetCycle = {
                          year: ms.year,
                          quarter: ms.quarter,
                          schedule: ms.schedule,
                        };
                        setSelectedKpiMilestone(null);
                        setEditingKpiScheduleCycle(targetCycle);
                      }}
                      className="btn btn-secondary tasks-modal-delete-btn"
                    >
                      <SlidersHorizontal size={14} /> 기수 일정 조정
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedKpiMilestone(null)}
                    className="btn btn-secondary"
                  >
                    닫기
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const hash = ms.targetRouteHash;
                      setSelectedKpiMilestone(null);
                      window.location.assign(hash);
                    }}
                    className="btn btn-primary"
                  >
                    {ms.phaseKey === 'peer_eval'
                      ? '협업 다면평가 바로가기'
                      : 'KPI 목표 및 평가 바로가기'}{' '}
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* 8. 최범열 전용: [팀 통합 일정] 내에서 바로 여는 기수별 KPI 공식 일정 미세 조정 모달 */}
      {canManageKpiSchedule && editingKpiScheduleCycle && (
        <KpiScheduleEditModal
          year={editingKpiScheduleCycle.year}
          quarter={editingKpiScheduleCycle.quarter}
          initialSchedule={editingKpiScheduleCycle.schedule}
          onClose={() => setEditingKpiScheduleCycle(null)}
          onSave={async (nextSch) => {
            const res = await PlanningStorageService.saveKpiCycleScheduleOverride(nextSch);
            if (res.success) {
              refreshAll();
              setEditingKpiScheduleCycle(null);
              onShowToast(res.message, 'success');
            } else {
              onShowToast(res.message, 'error');
            }
          }}
          onResetToDefault={async () => {
            const res = await PlanningStorageService.resetKpiCycleScheduleOverride(
              editingKpiScheduleCycle.year,
              editingKpiScheduleCycle.quarter
            );
            if (res.success) {
              refreshAll();
              setEditingKpiScheduleCycle(null);
              onShowToast(res.message, 'info');
            } else {
              onShowToast(res.message, 'error');
            }
          }}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
