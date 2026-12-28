import type {
  RoadmapCategory,
  RoadmapItem,
  RoadmapPhaseKey,
  RoadmapPriority,
  RoadmapStatus,
  User,
} from '../types';
import { getSupabaseClient, isSupabaseEnabled } from './supabase';

const ROADMAP_CACHE_KEY = 'ds_planning_roadmap_2027_v2';

export interface RoadmapMonthMeta {
  monthIndex: number; // 0..11
  shortName: string;  // 'Jan'..'Dec'
  krLabel: string;    // '1월'..'12월'
  quarter: '1Q' | '2Q' | '3Q' | '4Q';
  weekCount: number;  // 4 or 5
  startWeekIdx: number;
  endWeekIdx: number;
}

export interface RoadmapWeekMeta {
  index: number;      // 0..51
  monthIndex: number; // 0..11
  monthShort: string;
  monthKr: string;
  weekOfMonth: number; // 1..5
  quarter: '1Q' | '2Q' | '3Q' | '4Q';
  label: string;      // e.g. 'Jan 1W'
  shortLabel: string; // e.g. '1W'
}

export interface RoadmapPhaseWeeks {
  planWeekIndices: number[];
  designWeekIndices: number[];
  publishWeekIndices: number[];
  devWeekIndices: number[];
  qaWeekIndices: number[];
}

export const ROADMAP_PHASE_KEYS: RoadmapPhaseKey[] = [
  'plan',
  'design',
  'publish',
  'dev',
  'qa',
];

export const ROADMAP_PHASE_META: Record<
  RoadmapPhaseKey,
  { label: string; shortLabel: string; classKey: string; fieldKey: keyof RoadmapPhaseWeeks }
> = {
  plan: { label: '기획', shortLabel: '기획', classKey: 'is-plan', fieldKey: 'planWeekIndices' },
  design: { label: '디자인', shortLabel: '디자인', classKey: 'is-design', fieldKey: 'designWeekIndices' },
  publish: { label: '퍼블리싱', shortLabel: '퍼블', classKey: 'is-publish', fieldKey: 'publishWeekIndices' },
  dev: { label: '개발', shortLabel: '개발', classKey: 'is-dev', fieldKey: 'devWeekIndices' },
  qa: { label: 'QA', shortLabel: 'QA', classKey: 'is-qa', fieldKey: 'qaWeekIndices' },
};

const MONTH_DEFS: Array<{
  shortName: string;
  krLabel: string;
  quarter: '1Q' | '2Q' | '3Q' | '4Q';
  weekCount: number;
}> = [
  { shortName: 'Jan', krLabel: '1월', quarter: '1Q', weekCount: 4 },
  { shortName: 'Feb', krLabel: '2월', quarter: '1Q', weekCount: 4 },
  { shortName: 'Mar', krLabel: '3월', quarter: '1Q', weekCount: 5 },
  { shortName: 'Apr', krLabel: '4월', quarter: '2Q', weekCount: 4 },
  { shortName: 'May', krLabel: '5월', quarter: '2Q', weekCount: 4 },
  { shortName: 'Jun', krLabel: '6월', quarter: '2Q', weekCount: 5 },
  { shortName: 'Jul', krLabel: '7월', quarter: '3Q', weekCount: 4 },
  { shortName: 'Aug', krLabel: '8월', quarter: '3Q', weekCount: 4 },
  { shortName: 'Sep', krLabel: '9월', quarter: '3Q', weekCount: 5 },
  { shortName: 'Oct', krLabel: '10월', quarter: '4Q', weekCount: 4 },
  { shortName: 'Nov', krLabel: '11월', quarter: '4Q', weekCount: 4 },
  { shortName: 'Dec', krLabel: '12월', quarter: '4Q', weekCount: 5 },
];

export const ROADMAP_MONTHS: RoadmapMonthMeta[] = (() => {
  const result: RoadmapMonthMeta[] = [];
  let cursor = 0;
  MONTH_DEFS.forEach((m, monthIndex) => {
    const startWeekIdx = cursor;
    const endWeekIdx = cursor + m.weekCount - 1;
    result.push({
      monthIndex,
      shortName: m.shortName,
      krLabel: m.krLabel,
      quarter: m.quarter,
      weekCount: m.weekCount,
      startWeekIdx,
      endWeekIdx,
    });
    cursor += m.weekCount;
  });
  return result;
})();

export const ROADMAP_WEEKS: RoadmapWeekMeta[] = (() => {
  const weeks: RoadmapWeekMeta[] = [];
  ROADMAP_MONTHS.forEach((m) => {
    for (let w = 1; w <= m.weekCount; w += 1) {
      weeks.push({
        index: weeks.length,
        monthIndex: m.monthIndex,
        monthShort: m.shortName,
        monthKr: m.krLabel,
        weekOfMonth: w,
        quarter: m.quarter,
        label: `${m.shortName} ${w}W`,
        shortLabel: `${w}W`,
      });
    }
  });
  return weeks;
})();

export const ROADMAP_TARGET_QUARTER_OPTIONS = [
  '미정',
  '26년 4Q',
  '27년 1Q',
  '27년 2Q',
  '27년 2~3Q',
  '27년 3Q',
  '27년 4Q',
  '27년 (장기)',
];

export const ROADMAP_PURPOSE_OPTIONS = [
  '시선닷컴 UI/UX 업그레이드',
  '어드민 기능 고도화',
  '시선닷컴 시스템 유지보수',
  '시선닷컴 서비스 강화',
  '분석 시스템 고도화',
  '마케팅 효율 증대',
  '운영 개선',
  '기타',
];

export const ROADMAP_STATUS_META: Record<
  RoadmapStatus,
  { label: string; classKey: string }
> = {
  planned: { label: '계획됨', classKey: 'is-planned' },
  in_progress: { label: '진행중', classKey: 'is-progress' },
  done: { label: '완료', classKey: 'is-done' },
  on_hold: { label: '보류/조정', classKey: 'is-hold' },
};

export interface RoadmapCompletionSummary {
  quarterLabel: string;
  weekLabel: string;
  carryoverWeeks: number;
  tone: 'same' | 'later' | 'carryover' | 'unscheduled';
}

interface RawRoadmapRow {
  id: string;
  item_no: number;
  year: number;
  notion_id?: string | null;
  notion_url?: string | null;
  category?: string | null;
  domain?: string | null;
  title: string;
  note?: string | null;
  origin?: string | null;
  target_quarter?: string | null;
  priority?: string | null;
  is_required?: boolean | null;
  purpose?: string | null;
  expected_effect?: string | null;
  related_task?: string | null;
  score_sales?: number | null;
  score_ux?: number | null;
  score_efficiency?: number | null;
  score_cost?: number | null;
  score_risk?: number | null;
  score_urgency?: number | null;
  plan_owner?: string | null;
  plan_weeks?: number | string | null;
  dev_owner?: string | null;
  dev_weeks?: number | string | null;
  pm_owner?: string | null;
  pm_weeks?: number | string | null;
  plan_week_indices?: unknown;
  design_week_indices?: unknown;
  publish_week_indices?: unknown;
  dev_week_indices?: unknown;
  qa_week_indices?: unknown;
  status?: string | null;
  memo?: string | null;
  created_by?: string | null;
  created_at?: string | null;
  updated_by?: string | null;
  updated_at?: string | null;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeWeekIndices(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  raw.forEach((v) => {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 0 && n <= 51) {
      unique.add(n);
    }
  });
  return Array.from(unique).sort((a, b) => a - b);
}

// 서비스기획팀(기획+디자인+퍼블리싱) 전체 주차 합집합
export function getPlanningGroupWeeks(item: RoadmapPhaseWeeks): number[] {
  return normalizeWeekIndices([
    ...item.planWeekIndices,
    ...item.designWeekIndices,
    ...item.publishWeekIndices,
  ]);
}

// 커머스정보팀(개발+QA) 전체 주차 합집합
export function getDevGroupWeeks(item: RoadmapPhaseWeeks): number[] {
  return normalizeWeekIndices([
    ...item.devWeekIndices,
    ...item.qaWeekIndices,
  ]);
}

// 특정 주차(0~51)에 지정된 단계 키 반환 (우선순위: qa > dev > publish > design > plan)
export function resolveWeekPhase(
  item: RoadmapPhaseWeeks,
  weekIdx: number
): RoadmapPhaseKey | null {
  if (item.qaWeekIndices.includes(weekIdx)) return 'qa';
  if (item.devWeekIndices.includes(weekIdx)) return 'dev';
  if (item.publishWeekIndices.includes(weekIdx)) return 'publish';
  if (item.designWeekIndices.includes(weekIdx)) return 'design';
  if (item.planWeekIndices.includes(weekIdx)) return 'plan';
  return null;
}

// 단일 주차에 특정 단계 토글 (동일 단계면 해제, 다른 단계면 해당 단계로 교체)
export function togglePhaseWeek(
  current: RoadmapPhaseWeeks,
  phase: RoadmapPhaseKey,
  weekIdx: number
): RoadmapPhaseWeeks {
  const fieldKey = ROADMAP_PHASE_META[phase].fieldKey;
  const alreadyInPhase = current[fieldKey].includes(weekIdx);

  const next: RoadmapPhaseWeeks = {
    planWeekIndices: current.planWeekIndices.filter((w) => w !== weekIdx),
    designWeekIndices: current.designWeekIndices.filter((w) => w !== weekIdx),
    publishWeekIndices: current.publishWeekIndices.filter((w) => w !== weekIdx),
    devWeekIndices: current.devWeekIndices.filter((w) => w !== weekIdx),
    qaWeekIndices: current.qaWeekIndices.filter((w) => w !== weekIdx),
  };

  if (!alreadyInPhase) {
    next[fieldKey] = normalizeWeekIndices([...next[fieldKey], weekIdx]);
  }
  return next;
}

export function computeRoadmapTotalScore(
  item: Pick<
    RoadmapItem,
    'scoreSales' | 'scoreUx' | 'scoreEfficiency' | 'scoreCost' | 'scoreRisk' | 'scoreUrgency'
  >
): number {
  return (
    (Number(item.scoreSales) || 0) +
    (Number(item.scoreUx) || 0) +
    (Number(item.scoreEfficiency) || 0) +
    (Number(item.scoreCost) || 0) +
    (Number(item.scoreRisk) || 0) +
    (Number(item.scoreUrgency) || 0)
  );
}

export function formatWeekRange(indices: number[]): string {
  const sorted = normalizeWeekIndices(indices);
  if (sorted.length === 0) return '-';
  const segments: Array<[number, number]> = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      segments.push([start, prev]);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  segments.push([start, prev]);
  return segments
    .map(([s, e]) => {
      const sLabel = ROADMAP_WEEKS[s]?.label ?? '';
      const eLabel = ROADMAP_WEEKS[e]?.label ?? '';
      return s === e ? sLabel : `${sLabel} ~ ${eLabel}`;
    })
    .join(', ');
}

function parseTargetEndQuarterRank(targetQuarter: string): number {
  const t = (targetQuarter || '').trim();
  if (t.includes('26년 4Q')) return 0;
  if (t.includes('4Q')) return 4;
  if (t.includes('3Q')) return 3;
  if (t.includes('2Q')) return 2;
  if (t.includes('1Q')) return 1;
  return 4;
}

function quarterToRank(q: '1Q' | '2Q' | '3Q' | '4Q'): number {
  if (q === '1Q') return 1;
  if (q === '2Q') return 2;
  if (q === '3Q') return 3;
  return 4;
}

// 목표 분기(착수)와 구분되는 '완료 예정(간트 기준)' 자동 산출
export function computePlannedCompletion(item: RoadmapItem): RoadmapCompletionSummary {
  const devGroup = getDevGroupWeeks(item);
  const planGroup = getPlanningGroupWeeks(item);
  const activeIdx = devGroup.length > 0 ? devGroup : planGroup;

  if (activeIdx.length === 0) {
    return {
      quarterLabel: '미정',
      weekLabel: '간트 미배정',
      carryoverWeeks: 0,
      tone: 'unscheduled',
    };
  }

  const lastIdx = activeIdx[activeIdx.length - 1];
  const lastMeta = ROADMAP_WEEKS[lastIdx];

  const devOverflow =
    devGroup.length > 0 &&
    devGroup.includes(51) &&
    item.devWeeks > devGroup.length
      ? Number((item.devWeeks - devGroup.length).toFixed(1))
      : 0;

  if (devOverflow > 0) {
    return {
      quarterLabel: '28년 이월',
      weekLabel: `Dec 5W (+${devOverflow}W)`,
      carryoverWeeks: devOverflow,
      tone: 'carryover',
    };
  }

  const endQ = lastMeta?.quarter ?? '4Q';
  const targetRank = parseTargetEndQuarterRank(item.targetQuarter);
  const actualRank = quarterToRank(endQ);

  return {
    quarterLabel: `27년 ${endQ}`,
    weekLabel: lastMeta?.label ?? '-',
    carryoverWeeks: 0,
    tone: actualRank > targetRank ? 'later' : 'same',
  };
}

// 서비스기획(기획+디자인+퍼블) 종료 ~ 커머스정보(개발+QA) 시작 사이 대기 주차 계산
export function computeWaitingWeekIndices(item: RoadmapPhaseWeeks): number[] {
  const p = getPlanningGroupWeeks(item);
  const d = getDevGroupWeeks(item);
  if (p.length === 0 || d.length === 0) return [];
  const planEnd = p[p.length - 1];
  const devStart = d[0];
  if (devStart <= planEnd + 1) return [];
  const waiting: number[] = [];
  for (let w = planEnd + 1; w < devStart; w += 1) {
    waiting.push(w);
  }
  return waiting;
}

export interface OwnerMonthlyLoadRow {
  owner: string;
  roleType: '기획' | '개발';
  taskCount: number;
  totalEstimatedWeeks: number;
  totalGanttWeeks: number;
  maxConcurrent: number;
  monthly: Array<{
    monthIndex: number;
    weeks: number;
    maxConcurrent: number;
  }>;
}

export function computeOwnerMonthlyLoads(items: RoadmapItem[]): OwnerMonthlyLoadRow[] {
  const planOwners = Array.from(
    new Set(items.map((i) => i.planOwner.trim()).filter(Boolean))
  );
  const devOwners = Array.from(
    new Set(items.map((i) => i.devOwner.trim()).filter(Boolean))
  );

  const buildRow = (owner: string, roleType: '기획' | '개발'): OwnerMonthlyLoadRow => {
    const ownedItems = items.filter((i) =>
      roleType === '기획' ? i.planOwner.trim() === owner : i.devOwner.trim() === owner
    );
    const weeklyCounts = new Array<number>(52).fill(0);
    let totalEst = 0;

    ownedItems.forEach((item) => {
      totalEst += roleType === '기획' ? item.planWeeks : item.devWeeks;
      const idxs =
        roleType === '기획' ? getPlanningGroupWeeks(item) : getDevGroupWeeks(item);
      idxs.forEach((w) => {
        weeklyCounts[w] += 1;
      });
    });

    const monthly = ROADMAP_MONTHS.map((m) => {
      let weeks = 0;
      let maxConcurrent = 0;
      for (let w = m.startWeekIdx; w <= m.endWeekIdx; w += 1) {
        weeks += weeklyCounts[w];
        if (weeklyCounts[w] > maxConcurrent) {
          maxConcurrent = weeklyCounts[w];
        }
      }
      return { monthIndex: m.monthIndex, weeks, maxConcurrent };
    });

    const totalGanttWeeks = weeklyCounts.reduce((acc, c) => acc + c, 0);
    const maxConcurrent = weeklyCounts.reduce((m, c) => (c > m ? c : m), 0);

    return {
      owner,
      roleType,
      taskCount: ownedItems.length,
      totalEstimatedWeeks: Number(totalEst.toFixed(1)),
      totalGanttWeeks,
      maxConcurrent,
      monthly,
    };
  };

  return [
    ...planOwners.map((o) => buildRow(o, '기획')),
    ...devOwners.map((o) => buildRow(o, '개발')),
  ];
}

export function getTodayWeekIndexIn2027(): number {
  const now = new Date();
  if (now.getFullYear() !== 2027) return -1;
  const monthIdx = now.getMonth();
  const day = now.getDate();
  const monthMeta = ROADMAP_MONTHS[monthIdx];
  if (!monthMeta) return -1;
  const daysInMonth = new Date(2027, monthIdx + 1, 0).getDate();
  const offset = Math.min(
    monthMeta.weekCount - 1,
    Math.floor(((day - 1) / daysInMonth) * monthMeta.weekCount)
  );
  return monthMeta.startWeekIdx + offset;
}

function mapRowToRoadmapItem(row: RawRoadmapRow): RoadmapItem {
  const category: RoadmapCategory = row.category === '운영' ? '운영' : '프로젝트';
  const priority: RoadmapPriority =
    row.priority === '중' || row.priority === '하' ? row.priority : '상';
  const status: RoadmapStatus =
    row.status === 'in_progress' || row.status === 'done' || row.status === 'on_hold'
      ? row.status
      : 'planned';

  return {
    id: row.id,
    itemNo: Number(row.item_no) || 1,
    year: Number(row.year) || 2027,
    notionId: String(row.notion_id ?? '').trim(),
    notionUrl: String(row.notion_url ?? '').trim(),
    category,
    domain: String(row.domain ?? '').trim(),
    title: String(row.title ?? '').trim(),
    note: String(row.note ?? '').trim(),
    origin: String(row.origin ?? '').trim(),
    targetQuarter: String(row.target_quarter ?? '미정').trim() || '미정',
    priority,
    isRequired: Boolean(row.is_required),
    purpose: String(row.purpose ?? '').trim(),
    expectedEffect: String(row.expected_effect ?? '').trim(),
    relatedTask: String(row.related_task ?? '').trim(),
    scoreSales: Number(row.score_sales) || 0,
    scoreUx: Number(row.score_ux) || 0,
    scoreEfficiency: Number(row.score_efficiency) || 0,
    scoreCost: Number(row.score_cost) || 0,
    scoreRisk: Number(row.score_risk) || 0,
    scoreUrgency: Number(row.score_urgency) || 0,
    planOwner: String(row.plan_owner ?? '').trim(),
    planWeeks: Number(row.plan_weeks) || 0,
    devOwner: String(row.dev_owner ?? '').trim(),
    devWeeks: Number(row.dev_weeks) || 0,
    pmOwner: String(row.pm_owner ?? '').trim(),
    pmWeeks: Number(row.pm_weeks) || 0,
    planWeekIndices: normalizeWeekIndices(row.plan_week_indices),
    designWeekIndices: normalizeWeekIndices(row.design_week_indices),
    publishWeekIndices: normalizeWeekIndices(row.publish_week_indices),
    devWeekIndices: normalizeWeekIndices(row.dev_week_indices),
    qaWeekIndices: normalizeWeekIndices(row.qa_week_indices),
    status,
    memo: String(row.memo ?? '').trim(),
    createdBy: String(row.created_by ?? '최범열').trim(),
    createdAt: row.created_at || new Date().toISOString(),
    updatedBy: String(row.updated_by ?? '최범열').trim(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

function readCachedItems(): RoadmapItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ROADMAP_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RoadmapItem[]) : [];
  } catch {
    return [];
  }
}

function writeCachedItems(items: RoadmapItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ROADMAP_CACHE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

async function recordRoadmapAuditLog(params: {
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  itemId: string;
  itemTitle: string;
  actor: User;
  summary: string;
}): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseEnabled()) return;
  try {
    await client.from('audit_logs').insert({
      id: generateId('audit'),
      entity_type: 'roadmap',
      entity_id: params.itemId,
      entity_title: params.itemTitle,
      action: params.action,
      actor_id: params.actor.id || 'unknown',
      actor_name: params.actor.name || '사용자',
      actor_role: params.actor.role || 'viewer',
      timestamp: new Date().toISOString(),
      summary: params.summary,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ds-portal-audit-updated'));
    }
  } catch (err) {
    console.warn('[RoadmapService] Audit log write skipped:', err);
  }
}

export interface RoadmapItemInput extends RoadmapPhaseWeeks {
  id?: string;
  itemNo: number;
  year?: number;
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

export class RoadmapService {
  // 2027 연간 로드맵 전체 조회 (로그인 사용자 전원 조회 가능)
  public static async listItems(year = 2027): Promise<RoadmapItem[]> {
    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      return readCachedItems().sort((a, b) => a.itemNo - b.itemNo);
    }

    const { data, error } = await client
      .from('roadmap_items')
      .select('*')
      .eq('year', year)
      .order('item_no', { ascending: true })
      .order('created_at', { ascending: true });

    if (error || !data) {
      console.warn('[RoadmapService] listItems error:', error?.message);
      return readCachedItems().sort((a, b) => a.itemNo - b.itemNo);
    }

    const mapped = (data as RawRoadmapRow[]).map(mapRowToRoadmapItem);
    writeCachedItems(mapped);
    return mapped;
  }

  // 과제 등록 / 수정 (서비스기획팀 + 유관부서 로그인 사용자 모두 편집 가능)
  public static async saveItem(
    input: RoadmapItemInput,
    actor: User
  ): Promise<RoadmapItem> {
    const cleanTitle = input.title.trim();
    if (!cleanTitle) {
      throw new Error('과제명을 입력해 주세요.');
    }

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('클라우드 DB 연결이 활성화되어 있지 않습니다.');
    }

    const isUpdate = Boolean(input.id && input.id.trim());
    const itemId = isUpdate ? input.id!.trim() : generateId('rm-2027');
    const nowIso = new Date().toISOString();

    const clamp = (val: number, min: number, max: number) =>
      Math.min(max, Math.max(min, Number.isFinite(val) ? Math.round(val) : 0));
    const clampWeeks = (val: number) =>
      Math.max(0, Number.isFinite(val) ? Number(val.toFixed(1)) : 0);

    const payload = {
      item_no: Math.max(1, Math.round(Number(input.itemNo) || 1)),
      year: input.year ?? 2027,
      notion_id: input.notionId.trim(),
      notion_url: input.notionUrl.trim(),
      category: input.category === '운영' ? '운영' : '프로젝트',
      domain: input.domain.trim(),
      title: cleanTitle,
      note: input.note.trim(),
      origin: input.origin.trim(),
      target_quarter: input.targetQuarter.trim() || '미정',
      priority: input.priority,
      is_required: Boolean(input.isRequired),
      purpose: input.purpose.trim(),
      expected_effect: input.expectedEffect.trim(),
      related_task: input.relatedTask.trim(),
      score_sales: clamp(input.scoreSales, 0, 25),
      score_ux: clamp(input.scoreUx, 0, 15),
      score_efficiency: clamp(input.scoreEfficiency, 0, 15),
      score_cost: clamp(input.scoreCost, 0, 5),
      score_risk: clamp(input.scoreRisk, 0, 5),
      score_urgency: clamp(input.scoreUrgency, 0, 15),
      plan_owner: input.planOwner.trim(),
      plan_weeks: clampWeeks(input.planWeeks),
      dev_owner: input.devOwner.trim(),
      dev_weeks: clampWeeks(input.devWeeks),
      pm_owner: input.pmOwner.trim(),
      pm_weeks: clampWeeks(input.pmWeeks),
      plan_week_indices: normalizeWeekIndices(input.planWeekIndices),
      design_week_indices: normalizeWeekIndices(input.designWeekIndices),
      publish_week_indices: normalizeWeekIndices(input.publishWeekIndices),
      dev_week_indices: normalizeWeekIndices(input.devWeekIndices),
      qa_week_indices: normalizeWeekIndices(input.qaWeekIndices),
      status: input.status || 'planned',
      memo: input.memo.trim(),
      updated_by: actor.name,
      updated_at: nowIso,
    };

    if (isUpdate) {
      const { data, error } = await client
        .from('roadmap_items')
        .update(payload)
        .eq('id', itemId)
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(error?.message || '로드맵 과제 수정에 실패했습니다.');
      }

      const saved = mapRowToRoadmapItem(data as RawRoadmapRow);
      const cached = readCachedItems();
      const nextCache = cached.some((i) => i.id === saved.id)
        ? cached.map((i) => (i.id === saved.id ? saved : i))
        : [...cached, saved];
      writeCachedItems(nextCache.sort((a, b) => a.itemNo - b.itemNo));

      void recordRoadmapAuditLog({
        action: 'UPDATE',
        itemId: saved.id,
        itemTitle: `#${saved.itemNo} ${saved.title}`,
        actor,
        summary: `[2027 연간 로드맵] (${actor.department}) #${saved.itemNo} ${saved.title} 수정 (기획 ${saved.planWeeks}W / 개발 ${saved.devWeeks}W)`,
      });

      return saved;
    }

    const { data, error } = await client
      .from('roadmap_items')
      .insert({
        id: itemId,
        ...payload,
        created_by: actor.name,
        created_at: nowIso,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || '로드맵 과제 등록에 실패했습니다.');
    }

    const saved = mapRowToRoadmapItem(data as RawRoadmapRow);
    const cached = readCachedItems();
    writeCachedItems([...cached, saved].sort((a, b) => a.itemNo - b.itemNo));

    void recordRoadmapAuditLog({
      action: 'CREATE',
      itemId: saved.id,
      itemTitle: `#${saved.itemNo} ${saved.title}`,
      actor,
      summary: `[2027 연간 로드맵] (${actor.department}) 신규 과제 등록: #${saved.itemNo} ${saved.title}`,
    });

    return saved;
  }

  // 간트 타임라인 5단계 주차 직접 저장
  public static async updateWeeks(
    item: RoadmapItem,
    nextWeeks: RoadmapPhaseWeeks,
    actor: User
  ): Promise<RoadmapItem> {
    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('클라우드 DB 연결이 활성화되어 있지 않습니다.');
    }

    const cleanPlan = normalizeWeekIndices(nextWeeks.planWeekIndices);
    const cleanDesign = normalizeWeekIndices(nextWeeks.designWeekIndices);
    const cleanPublish = normalizeWeekIndices(nextWeeks.publishWeekIndices);
    const cleanDev = normalizeWeekIndices(nextWeeks.devWeekIndices);
    const cleanQa = normalizeWeekIndices(nextWeeks.qaWeekIndices);
    const nowIso = new Date().toISOString();

    const { data, error } = await client
      .from('roadmap_items')
      .update({
        plan_week_indices: cleanPlan,
        design_week_indices: cleanDesign,
        publish_week_indices: cleanPublish,
        dev_week_indices: cleanDev,
        qa_week_indices: cleanQa,
        updated_by: actor.name,
        updated_at: nowIso,
      })
      .eq('id', item.id)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || '일정 주차 업데이트에 실패했습니다.');
    }

    const saved = mapRowToRoadmapItem(data as RawRoadmapRow);
    const cached = readCachedItems();
    writeCachedItems(cached.map((i) => (i.id === saved.id ? saved : i)));

    void recordRoadmapAuditLog({
      action: 'UPDATE',
      itemId: saved.id,
      itemTitle: `#${saved.itemNo} ${saved.title}`,
      actor,
      summary: `[2027 연간 로드맵] (${actor.department}) #${saved.itemNo} ${saved.title} 간트 일정 조정 (기획 ${cleanPlan.length}W · 디자인 ${cleanDesign.length}W · 퍼블 ${cleanPublish.length}W · 개발 ${cleanDev.length}W · QA ${cleanQa.length}W)`,
    });

    return saved;
  }

  // 과제 삭제 (서비스기획팀 + 유관부서 로그인 사용자 모두 가능)
  public static async deleteItem(item: RoadmapItem, actor: User): Promise<void> {
    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('클라우드 DB 연결이 활성화되어 있지 않습니다.');
    }

    const { error } = await client
      .from('roadmap_items')
      .delete()
      .eq('id', item.id);

    if (error) {
      throw new Error(error.message || '로드맵 과제 삭제에 실패했습니다.');
    }

    const cached = readCachedItems().filter((i) => i.id !== item.id);
    writeCachedItems(cached);

    void recordRoadmapAuditLog({
      action: 'DELETE',
      itemId: item.id,
      itemTitle: `#${item.itemNo} ${item.title}`,
      actor,
      summary: `[2027 연간 로드맵] (${actor.department}) #${item.itemNo} ${item.title} 삭제`,
    });
  }
}
