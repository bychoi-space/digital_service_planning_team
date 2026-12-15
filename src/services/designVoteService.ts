import type {
  DesignVoteFrameLink,
  DesignVoteImage,
  DesignVoteOption,
  DesignVotePoll,
  DesignVoteResponse,
  DesignVoteStatus,
  User,
} from '../types';
import { getSupabaseClient, isSupabaseEnabled } from './supabase';

const POLLS_CACHE_KEY = 'ds_planning_design_vote_polls_v1';
const MY_VOTES_RECEIPT_KEY = 'ds_planning_my_design_votes_v1';

export interface MyVoteReceipt {
  pollId: string;
  responseId: string;
  department: string;
  voterName: string;
  optionId: string;
  comment: string;
  votedAt: string;
}

interface RawPollRow {
  id: string;
  title: string;
  description?: string | null;
  figma_overview_url?: string | null;
  status?: string | null;
  due_date?: string | null;
  show_live_results?: boolean | null;
  options?: unknown;
  created_by?: string | null;
  created_at?: string | null;
  updated_by?: string | null;
  updated_at?: string | null;
}

interface RawResponseRow {
  id: string;
  poll_id: string;
  department: string;
  voter_name: string;
  option_id: string;
  comment?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// Figma 일반 공유 링크를 Embed Kit 2.0 인터랙티브 iframe URL로 안전하게 변환
export function toFigmaEmbedUrl(rawUrl?: string | null): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (!host.endsWith('figma.com')) {
      return null;
    }

    if (host === 'embed.figma.com') {
      if (!parsed.searchParams.get('embed-host')) {
        parsed.searchParams.set('embed-host', 'sisun-portal');
      }
      parsed.searchParams.set('page-selector', 'false');
      parsed.searchParams.set('footer', 'false');
      return parsed.toString();
    }

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length < 2) return null;

    const rawType = segments[0].toLowerCase();
    let embedType = 'design';
    if (rawType === 'design' || rawType === 'file') {
      embedType = 'design';
    } else if (rawType === 'proto') {
      embedType = 'proto';
    } else if (rawType === 'board') {
      embedType = 'board';
    } else if (rawType === 'slides') {
      embedType = 'slides';
    } else {
      return null;
    }

    // branch URL: /design/:fileKey/branch/:branchKey/:fileName
    let fileKey = segments[1];
    let fileName = segments[2] || 'Design';
    if (segments[2] === 'branch' && segments[3]) {
      fileKey = segments[3];
      fileName = segments[4] || 'Design';
    }

    const embedUrl = new URL(
      `https://embed.figma.com/${embedType}/${encodeURIComponent(fileKey)}/${encodeURIComponent(decodeURIComponent(fileName))}`
    );

    const nodeId = parsed.searchParams.get('node-id');
    if (nodeId) {
      embedUrl.searchParams.set('node-id', nodeId);
    }
    const startingNodeId = parsed.searchParams.get('starting-point-node-id');
    if (startingNodeId) {
      embedUrl.searchParams.set('starting-point-node-id', startingNodeId);
    }
    const pageId = parsed.searchParams.get('page-id');
    if (pageId) {
      embedUrl.searchParams.set('page-id', pageId);
    }
    embedUrl.searchParams.set('embed-host', 'sisun-portal');
    embedUrl.searchParams.set('page-selector', 'false');
    embedUrl.searchParams.set('footer', 'false');

    return embedUrl.toString();
  } catch {
    return null;
  }
}

export function buildPublicVoteUrl(pollId: string): string {
  if (typeof window === 'undefined') {
    return `#/vote/${encodeURIComponent(pollId)}`;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/vote/${encodeURIComponent(pollId)}`;
}

function normalizeFrameLinks(raw: unknown): DesignVoteFrameLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx): DesignVoteFrameLink | null => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const label = String(rec.label ?? '').trim();
      const figmaUrl = String(rec.figmaUrl ?? '').trim();
      if (!label || !figmaUrl) return null;
      return {
        id: String(rec.id || `frame-${idx + 1}`),
        label,
        figmaUrl,
      };
    })
    .filter((v): v is DesignVoteFrameLink => v !== null);
}

function normalizeImages(raw: unknown): DesignVoteImage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item, idx): DesignVoteImage | null => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const url = String(rec.url ?? '').trim();
      if (!url) return null;
      const name = String(rec.name ?? `image-${idx + 1}.png`).trim();
      const defaultLabel = name.replace(/\.[^.]+$/, '');
      return {
        id: String(rec.id || `img-${idx + 1}`),
        label: String(rec.label ?? defaultLabel).trim() || defaultLabel,
        name,
        url,
        storagePath: String(rec.storagePath ?? ''),
        size: Number(rec.size ?? 0) || 0,
        uploadedBy: String(rec.uploadedBy ?? ''),
        uploadedAt: String(rec.uploadedAt ?? new Date().toISOString()),
      };
    })
    .filter((v): v is DesignVoteImage => v !== null);
}

function normalizeOptions(raw: unknown): DesignVoteOption[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return createDefaultAbOptions();
  }
  const normalized = raw
    .map((item, idx): DesignVoteOption | null => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const fallbackLetter = String.fromCharCode(65 + idx);
      const badge = String(rec.badge ?? `${fallbackLetter}안`).trim() || `${fallbackLetter}안`;
      return {
        id: String(rec.id || `option-${fallbackLetter.toLowerCase()}`),
        badge,
        title: String(rec.title ?? `${badge} 디자인`).trim() || `${badge} 디자인`,
        summary: String(rec.summary ?? '').trim(),
        figmaUrl: String(rec.figmaUrl ?? '').trim(),
        frameLinks: normalizeFrameLinks(rec.frameLinks),
        images: normalizeImages(rec.images),
      };
    })
    .filter((v): v is DesignVoteOption => v !== null);

  return normalized.length >= 2 ? normalized : createDefaultAbOptions();
}

export function createDefaultAbOptions(): DesignVoteOption[] {
  return [
    {
      id: 'option-a',
      badge: 'A안',
      title: '디자인 A안',
      summary: '',
      figmaUrl: '',
      frameLinks: [],
      images: [],
    },
    {
      id: 'option-b',
      badge: 'B안',
      title: '디자인 B안',
      summary: '',
      figmaUrl: '',
      frameLinks: [],
      images: [],
    },
  ];
}

function mapRowToPoll(row: RawPollRow): DesignVotePoll {
  const nowIso = new Date().toISOString();
  return {
    id: String(row.id),
    title: String(row.title || '').trim(),
    description: String(row.description ?? ''),
    figmaOverviewUrl: row.figma_overview_url ? String(row.figma_overview_url) : '',
    status: row.status === 'closed' ? 'closed' : 'open',
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : '',
    showLiveResults: row.show_live_results !== false,
    options: normalizeOptions(row.options),
    createdBy: String(row.created_by || '서비스기획팀'),
    createdAt: String(row.created_at || nowIso),
    updatedBy: String(row.updated_by || row.created_by || '서비스기획팀'),
    updatedAt: String(row.updated_at || row.created_at || nowIso),
  };
}

function mapRowToResponse(row: RawResponseRow): DesignVoteResponse {
  const nowIso = new Date().toISOString();
  return {
    id: String(row.id),
    pollId: String(row.poll_id),
    department: String(row.department || '').trim(),
    voterName: String(row.voter_name || '').trim(),
    optionId: String(row.option_id || '').trim(),
    comment: String(row.comment ?? '').trim(),
    createdAt: String(row.created_at || nowIso),
    updatedAt: String(row.updated_at || row.created_at || nowIso),
  };
}

function readCachedPolls(): DesignVotePoll[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(POLLS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DesignVotePoll[]) : [];
  } catch {
    return [];
  }
}

function writeCachedPolls(polls: DesignVotePoll[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(POLLS_CACHE_KEY, JSON.stringify(polls));
  } catch {
    // localStorage quota or private mode fallback
  }
}

async function recordVoteAuditLog(params: {
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'STATUS_CHANGE';
  pollId: string;
  pollTitle: string;
  actor: User;
  summary: string;
}): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseEnabled()) return;
  try {
    await client.from('audit_logs').insert({
      id: generateId('audit'),
      entity_type: 'design_vote',
      entity_id: params.pollId,
      entity_title: params.pollTitle,
      action: params.action,
      actor_id: params.actor.id || 'unknown',
      actor_name: params.actor.name || '관리자',
      actor_role: params.actor.role || 'member',
      timestamp: new Date().toISOString(),
      summary: params.summary,
    });
  } catch (err) {
    console.warn('[DesignVoteService] Audit log write skipped:', err);
  }
}

export class DesignVoteService {
  // 전체 투표 목록 조회 (포털 관리 화면 및 공개 인덱스용)
  public static async listPolls(): Promise<DesignVotePoll[]> {
    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      return readCachedPolls();
    }

    const { data, error } = await client
      .from('design_vote_polls')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) {
      console.warn('[DesignVoteService] listPolls error:', error?.message);
      return readCachedPolls();
    }

    const polls = (data as RawPollRow[]).map(mapRowToPoll);
    writeCachedPolls(polls);
    return polls;
  }

  // 단일 투표 상세 조회 (비로그인 공개 투표 링크 직접 진입용)
  public static async getPollById(pollId: string): Promise<DesignVotePoll | null> {
    const cleanId = (pollId || '').trim();
    if (!cleanId) return null;

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      return readCachedPolls().find((p) => p.id === cleanId) ?? null;
    }

    const { data, error } = await client
      .from('design_vote_polls')
      .select('*')
      .eq('id', cleanId)
      .maybeSingle();

    if (error) {
      console.warn('[DesignVoteService] getPollById error:', error.message);
      return readCachedPolls().find((p) => p.id === cleanId) ?? null;
    }

    return data ? mapRowToPoll(data as RawPollRow) : null;
  }

  // 투표 신규 생성 또는 수정
  public static async savePoll(
    input: {
      id?: string;
      title: string;
      description: string;
      figmaOverviewUrl?: string;
      status: DesignVoteStatus;
      dueDate: string;
      showLiveResults: boolean;
      options: DesignVoteOption[];
    },
    actor: User
  ): Promise<DesignVotePoll> {
    if (actor.role === 'viewer') {
      throw new Error('유관부서(읽기 전용) 권한에서는 투표를 생성하거나 수정할 수 없습니다.');
    }

    const cleanTitle = input.title.trim();
    if (!cleanTitle) {
      throw new Error('투표 제목을 입력해 주세요.');
    }
    if (!Array.isArray(input.options) || input.options.length < 2) {
      throw new Error('비교할 디자인 안을 최소 2개(A안·B안) 이상 구성해 주세요.');
    }

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('클라우드 DB 연결이 활성화되어 있지 않습니다.');
    }

    const isUpdate = Boolean(input.id && input.id.trim());
    const pollId = isUpdate ? input.id!.trim() : generateId('vote');
    const nowIso = new Date().toISOString();

    const sanitizedOptions: DesignVoteOption[] = input.options.map((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      const badge = opt.badge.trim() || `${letter}안`;
      return {
        id: opt.id.trim() || `option-${letter.toLowerCase()}`,
        badge,
        title: opt.title.trim() || `${badge} 디자인`,
        summary: opt.summary.trim(),
        figmaUrl: opt.figmaUrl.trim(),
        frameLinks: (opt.frameLinks || []).filter(
          (f) => f.label.trim().length > 0 && f.figmaUrl.trim().length > 0
        ),
        images: (opt.images || []).map((img) => ({
          ...img,
          label: img.label.trim() || img.name.replace(/\.[^.]+$/, ''),
        })),
      };
    });

    if (isUpdate) {
      const { data, error } = await client
        .from('design_vote_polls')
        .update({
          title: cleanTitle,
          description: input.description.trim(),
          figma_overview_url: (input.figmaOverviewUrl || '').trim() || null,
          status: input.status,
          due_date: input.dueDate ? input.dueDate : null,
          show_live_results: input.showLiveResults,
          options: sanitizedOptions,
          updated_by: actor.name,
          updated_at: nowIso,
        })
        .eq('id', pollId)
        .select('*')
        .single();

      if (error || !data) {
        throw new Error(`투표 수정 실패: ${error?.message || '데이터를 찾을 수 없습니다.'}`);
      }

      const saved = mapRowToPoll(data as RawPollRow);
      await recordVoteAuditLog({
        action: 'UPDATE',
        pollId: saved.id,
        pollTitle: saved.title,
        actor,
        summary: `디자인 시안 투표 '${saved.title}' 설정 및 산출물 정보 수정`,
      });
      return saved;
    }

    const { data, error } = await client
      .from('design_vote_polls')
      .insert({
        id: pollId,
        title: cleanTitle,
        description: input.description.trim(),
        figma_overview_url: (input.figmaOverviewUrl || '').trim() || null,
        status: input.status,
        due_date: input.dueDate ? input.dueDate : null,
        show_live_results: input.showLiveResults,
        options: sanitizedOptions,
        created_by: actor.name,
        created_at: nowIso,
        updated_by: actor.name,
        updated_at: nowIso,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(`투표 생성 실패: ${error?.message || '알 수 없는 오류'}`);
    }

    const saved = mapRowToPoll(data as RawPollRow);
    await recordVoteAuditLog({
      action: 'CREATE',
      pollId: saved.id,
      pollTitle: saved.title,
      actor,
      summary: `신규 디자인 시안 투표 '${saved.title}' 생성`,
    });
    return saved;
  }

  // 투표 진행 상태(진행중 <-> 마감) 변경
  public static async updatePollStatus(
    pollId: string,
    status: DesignVoteStatus,
    actor: User
  ): Promise<DesignVotePoll> {
    if (actor.role === 'viewer') {
      throw new Error('유관부서(읽기 전용) 권한에서는 투표 상태를 변경할 수 없습니다.');
    }

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('클라우드 DB 연결이 활성화되어 있지 않습니다.');
    }

    const { data, error } = await client
      .from('design_vote_polls')
      .update({
        status,
        updated_by: actor.name,
        updated_at: new Date().toISOString(),
      })
      .eq('id', pollId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(`상태 변경 실패: ${error?.message || '데이터를 찾을 수 없습니다.'}`);
    }

    const updated = mapRowToPoll(data as RawPollRow);
    await recordVoteAuditLog({
      action: 'STATUS_CHANGE',
      pollId: updated.id,
      pollTitle: updated.title,
      actor,
      summary: `디자인 시안 투표 '${updated.title}' 상태 변경 (${status === 'open' ? '진행중' : '마감'})`,
    });
    return updated;
  }

  // 투표 삭제 (첨부된 스토리지 이미지도 함께 정리)
  public static async deletePoll(poll: DesignVotePoll, actor: User): Promise<void> {
    if (actor.role === 'viewer') {
      throw new Error('유관부서(읽기 전용) 권한에서는 투표를 삭제할 수 없습니다.');
    }

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('클라우드 DB 연결이 활성화되어 있지 않습니다.');
    }

    const storagePaths = poll.options
      .flatMap((opt) => opt.images.map((img) => img.storagePath))
      .filter((p) => Boolean(p && p.trim()));

    const { error } = await client.from('design_vote_polls').delete().eq('id', poll.id);
    if (error) {
      throw new Error(`투표 삭제 실패: ${error.message}`);
    }

    if (storagePaths.length > 0) {
      try {
        await client.storage.from('task-attachments').remove(storagePaths);
      } catch (err) {
        console.warn('[DesignVoteService] Storage cleanup warning:', err);
      }
    }

    await recordVoteAuditLog({
      action: 'DELETE',
      pollId: poll.id,
      pollTitle: poll.title,
      actor,
      summary: `디자인 시안 투표 '${poll.title}' 삭제`,
    });
  }

  // 시안 이미지 Supabase Storage 업로드 (인라인 렌더링 가능한 Public URL 반환)
  public static async uploadOptionImage(
    file: File,
    uploaderName: string,
    customLabel?: string
  ): Promise<DesignVoteImage> {
    const allowedMime = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'];
    const ext = (file.name.split('.').pop() || 'png').toLowerCase();
    const isAllowedExt = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext);

    if (!allowedMime.includes(file.type) && !isAllowedExt) {
      throw new Error('시안 이미지는 PNG, JPG, WebP, GIF, SVG 형식만 첨부할 수 있습니다.');
    }

    const maxBytes = 30 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error('이미지 파일 크기는 30MB 이하만 업로드할 수 있습니다.');
    }

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('클라우드 스토리지 연결이 활성화되어 있지 않습니다.');
    }

    const safeExt = ext.replace(/[^a-z0-9]/g, '') || 'png';
    const uniqueKey = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const storagePath = `design-votes/${uniqueKey}.${safeExt}`;

    const mimeFallback: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
      svg: 'image/svg+xml',
    };

    const { error: uploadErr } = await client.storage
      .from('task-attachments')
      .upload(storagePath, file, {
        upsert: true,
        contentType: file.type || mimeFallback[safeExt] || 'image/png',
      });

    if (uploadErr) {
      throw new Error(`시안 이미지 업로드 실패: ${uploadErr.message}`);
    }

    const { data: pubData } = client.storage.from('task-attachments').getPublicUrl(storagePath);
    const safeName = file.name.replace(/[\\/]/g, '_') || `design_${uniqueKey}.${safeExt}`;
    const defaultLabel = (customLabel || safeName.replace(/\.[^.]+$/, '')).trim() || '시안 이미지';

    return {
      id: generateId('dvimg'),
      label: defaultLabel,
      name: safeName,
      url: pubData.publicUrl,
      storagePath,
      size: file.size,
      uploadedBy: uploaderName,
      uploadedAt: new Date().toISOString(),
    };
  }

  public static async removeOptionImageFromStorage(storagePath?: string): Promise<void> {
    if (!storagePath || !isSupabaseEnabled()) return;
    const client = getSupabaseClient();
    if (!client) return;
    try {
      await client.storage.from('task-attachments').remove([storagePath]);
    } catch (err) {
      console.warn('[DesignVoteService] removeOptionImage warning:', err);
    }
  }

  // 특정 투표의 전체 응답 목록 조회
  public static async listResponses(pollId: string): Promise<DesignVoteResponse[]> {
    const cleanId = (pollId || '').trim();
    if (!cleanId) return [];

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) return [];

    const { data, error } = await client
      .from('design_vote_responses')
      .select('*')
      .eq('poll_id', cleanId)
      .order('updated_at', { ascending: false });

    if (error || !data) {
      console.warn('[DesignVoteService] listResponses error:', error?.message);
      return [];
    }

    return (data as RawResponseRow[]).map(mapRowToResponse);
  }

  // 비로그인 공개 참여자 투표 제출 (동일 부서+이름 재투표 시 최신 선택으로 안전하게 덮어쓰기)
  public static async submitVote(params: {
    pollId: string;
    department: string;
    voterName: string;
    optionId: string;
    comment: string;
  }): Promise<DesignVoteResponse> {
    const pollId = params.pollId.trim();
    const department = params.department.trim();
    const voterName = params.voterName.trim();
    const optionId = params.optionId.trim();
    const comment = params.comment.trim();

    if (!pollId) throw new Error('유효하지 않은 투표 경로입니다.');
    if (!department) throw new Error('소속 부서를 선택하거나 입력해 주세요.');
    if (!voterName) throw new Error('이름을 입력해 주세요.');
    if (!optionId) throw new Error('투표할 디자인 시안을 선택해 주세요.');

    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('투표 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.');
    }

    const poll = await this.getPollById(pollId);
    if (!poll) {
      throw new Error('존재하지 않거나 삭제된 투표입니다.');
    }
    if (poll.status !== 'open') {
      throw new Error('이미 마감된 투표입니다.');
    }
    const validOption = poll.options.some((opt) => opt.id === optionId);
    if (!validOption) {
      throw new Error('선택한 시안 항목이 유효하지 않습니다.');
    }

    const nowIso = new Date().toISOString();
    const { data, error } = await client
      .from('design_vote_responses')
      .upsert(
        {
          poll_id: pollId,
          department,
          voter_name: voterName,
          option_id: optionId,
          comment,
          updated_at: nowIso,
        },
        { onConflict: 'poll_id,voter_key' }
      )
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(`투표 저장에 실패했습니다: ${error?.message || '잠시 후 다시 시도해 주세요.'}`);
    }

    const saved = mapRowToResponse(data as RawResponseRow);
    this.saveMyVoteReceipt({
      pollId: saved.pollId,
      responseId: saved.id,
      department: saved.department,
      voterName: saved.voterName,
      optionId: saved.optionId,
      comment: saved.comment,
      votedAt: saved.updatedAt,
    });
    return saved;
  }

  // 관리 화면에서 오입력/테스트 응답 개별 삭제
  public static async deleteResponse(responseId: string, actor: User): Promise<void> {
    if (actor.role === 'viewer') {
      throw new Error('유관부서(읽기 전용) 권한에서는 응답을 삭제할 수 없습니다.');
    }
    const client = getSupabaseClient();
    if (!client || !isSupabaseEnabled()) {
      throw new Error('클라우드 DB 연결이 활성화되어 있지 않습니다.');
    }
    const { error } = await client.from('design_vote_responses').delete().eq('id', responseId);
    if (error) {
      throw new Error(`응답 삭제 실패: ${error.message}`);
    }
  }

  // 현재 브라우저에서 참여한 투표 내역 로컬 영수증 조회/저장
  public static getMyVoteReceipt(pollId: string): MyVoteReceipt | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(MY_VOTES_RECEIPT_KEY);
      if (!raw) return null;
      const map = JSON.parse(raw) as Record<string, MyVoteReceipt>;
      return map?.[pollId] ?? null;
    } catch {
      return null;
    }
  }

  public static saveMyVoteReceipt(receipt: MyVoteReceipt): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(MY_VOTES_RECEIPT_KEY);
      const map: Record<string, MyVoteReceipt> = raw ? JSON.parse(raw) : {};
      map[receipt.pollId] = receipt;
      window.localStorage.setItem(MY_VOTES_RECEIPT_KEY, JSON.stringify(map));
    } catch {
      // ignore localStorage error
    }
  }
}
