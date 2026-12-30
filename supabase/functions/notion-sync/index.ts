import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS",
};

const OFFICE_MIME_BY_EXT: Record<string, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xls: "application/vnd.ms-excel",
  csv: "text/csv; charset=utf-8",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  pdf: "application/pdf",
};

const NOTION_DATABASE_ID = "351f6986-169c-8005-9684-e27f98f26fcf";
const PORTAL_BOT_USER_ID = "40ef6986-169c-8103-bf10-002761f04fdb";

// '[서비스 기획]기획/개선/모니터링' 프로젝트 Relation Page ID
const DEFAULT_NOTION_PROJECT_ID = "361f6986-169c-80b8-8d56-d0e16987fd22";

const CHOI_NOTION_USER_ID = "3c8d872b-594c-81f4-8cd6-0002da11f4c1";
const CHOI_PORTAL_USER_ID = "user-mvfynq9h-dl4un";
const CHOI_NAME = "최범열";

const KO_NOTION_USER_ID = "412d872b-594c-8121-8ce5-00027b9113ee";
const KO_PORTAL_USER_ID = "user-mw8tosbe-ecbbm";
const KO_NAME = "고범곤";

const PARK_NOTION_USER_ID = "348d872b-594c-81ce-9aaf-0002bd39805a";
const PARK_PORTAL_USER_ID = "user-mvk8jaq3-psm";
const PARK_NAME = "박수민";

const KIM_NOTION_USER_ID = "2fdd872b-594c-815e-8edf-0002edac3059";
const KIM_PORTAL_USER_ID = "user-mvk8jq4m-kra";
const KIM_NAME = "김리아";

const PLANNING_NOTION_USER_IDS = new Set([
  CHOI_NOTION_USER_ID,
  KO_NOTION_USER_ID,
]);

const ALL_PORTAL_NOTION_USER_IDS = new Set([
  CHOI_NOTION_USER_ID,
  KO_NOTION_USER_ID,
  PARK_NOTION_USER_ID,
  KIM_NOTION_USER_ID,
]);

function resolveNotionUserIdByName(name?: string | null, fallbackId?: string): string {
  const trimmed = String(name || "").trim();
  if (trimmed === KIM_NAME) return KIM_NOTION_USER_ID;
  if (trimmed === PARK_NAME) return PARK_NOTION_USER_ID;
  if (trimmed === KO_NAME) return KO_NOTION_USER_ID;
  if (trimmed === CHOI_NAME) return CHOI_NOTION_USER_ID;
  return fallbackId || CHOI_NOTION_USER_ID;
}

// 타인 생성 · 기획 담당자 배정 과제 중 단순 보조 스텁/하위 QA 행 판별
function isPlanningAuxiliaryStub(title: string, hasParent: boolean): boolean {
  const clean = title.trim();
  if (!clean) return true;
  // 중복 복사본 접미사 제외: (1), (2) 등
  if (/\(\d+\)\s*$/.test(clean)) return true;
  // 단독 보조/단계명 스텁 행 제외 ("기획", "[기획]", "QA", "QA 테스트", "QA 요청", "QA 테스트 진행", "검수" 등)
  if (
    /^\[?\s*(기획|기획\s*검수|기획\s*리뷰|기획서\s*작성|디자인|퍼블리싱|개발|검수|테스트|QA(?:\s*(?:테스트|요청|검수|진행|테스트\s*진행|확인))?)\s*\]?$/i.test(
      clean
    )
  ) {
    return true;
  }
  // 상위 작업이 존재하는 하위 보조 QA/검수 행 제외
  if (hasParent && /^\[?\s*(?:QA|검수|테스트)\b/i.test(clean)) {
    return true;
  }
  return false;
}

// Legacy manual design & publishing task IDs superseded by Notion-synced tasks
const SUPERSEDED_MANUAL_TASK_IDS = [
  // Design (박수민)
  "task-mvyiimh8-qp6sq",
  "task-mvyifvxj-u3ajq",
  "task-mvpzirjl-ji6dz",
  "task-mvowcjk1-vycle",
  "task-mvowbzus-ahlsu",
  "task-mvk8olb8-z6sqd",
  // Publishing (김리아 - 17 manual rows)
  "task-mw07wx9y-qj1ri",
  "task-mw07we5u-5j3gf",
  "task-mw07vop4-ehgh4",
  "task-mw07ulct-bx6n9",
  "task-mw07t7ws-g881o",
  "task-mw07twhn-8yqxt",
  "task-mw07iwf3-2wsmj",
  "task-mw07ha9v-nwa0p",
  "task-mw07gkqd-jsy3t",
  "task-mw07fdc8-hy2vg",
  "task-mw07dwff-2lo18",
  "task-mw07ckeq-frl6e",
  "task-mw07bpxz-5hjc0",
  "task-mw07ay8l-ftqdx",
  "task-mw075vzi-mlwsa",
  "task-mw077vd8-8jx92",
  "task-mw079msk-vkmyz",
];

const WORKSPACE_VIEWER_BASE = "https://bychoi-space.github.io/workspace/viewer.html?project=";
const SEED_WORKSPACE_IDS = [
  "operation_process",
  "p_331wr",
  "p_5tuuu",
  "p_8qtvo",
  "p_bujl8",
  "p_dcuun",
  "p_gt2t0",
  "p_l1s66",
  "p_lus0e",
  "p_pi588",
  "p_rwmwk",
  "p_x92z2",
  "p_yos8l",
  "p_yy517",
];

// Verified Figma MCP node catalog from 'sisun의 팀' (100. 운영 & 01. 상품)
const VERIFIED_CROSS_LINKS: {
  match: RegExp;
  workspaceProjectId?: string;
  figmaUrl?: string;
}[] = [
  {
    match: /상세화면\s*PC\s*더보기/i,
    workspaceProjectId: "p_dcuun",
    figmaUrl: "https://www.figma.com/design/5tx1QKw7gAPwrJy4DlC3FD/01.-%EC%83%81%ED%92%88?node-id=3215-24097",
  },
  {
    match: /제휴프로모션\s*배너\s*슬롯.*1차|제휴프로모션\s*배너\s*슬롯$/i,
    workspaceProjectId: "p_yy517",
    figmaUrl: "https://www.figma.com/design/l9Zw8nYYaKBs1mmAqxx5ZF/100.-%EC%9A%B4%EC%98%81?node-id=2530-9635",
  },
  {
    match: /상품\s*그룹\s*UI\s*변경\s*및\s*정렬/i,
    workspaceProjectId: "p_5tuuu",
    figmaUrl: "https://www.figma.com/design/l9Zw8nYYaKBs1mmAqxx5ZF/100.-%EC%9A%B4%EC%98%81?node-id=2615-14090",
  },
  {
    match: /상세\s*화면\s*개선\s*2차|상세\s*-\s*리뉴얼\s*2차|상품상세\s*리뉴얼\s*2차|10\/23\s*추가\s*변경사항/i,
    workspaceProjectId: "p_331wr",
    figmaUrl: "https://www.figma.com/design/5tx1QKw7gAPwrJy4DlC3FD/01.-%EC%83%81%ED%92%88?node-id=2952-36225",
  },
  {
    match: /샹프리\s*브랜드\s*제휴\s*프로모션/i,
    figmaUrl: "https://www.figma.com/design/l9Zw8nYYaKBs1mmAqxx5ZF/100.-%EC%9A%B4%EC%98%81?node-id=2336-8674",
  },
  {
    match: /삼성카드\s*결제제휴\s*프로모션/i,
    figmaUrl: "https://www.figma.com/design/l9Zw8nYYaKBs1mmAqxx5ZF/100.-%EC%9A%B4%EC%98%81?node-id=2113-443",
  },
  {
    match: /링티\s*브랜드\s*제휴.*제\s*3자\s*동의|제\s*3자\s*동의\s*추가/i,
    figmaUrl: "https://www.figma.com/design/l9Zw8nYYaKBs1mmAqxx5ZF/100.-%EC%9A%B4%EC%98%81?node-id=2055-7031",
  },
  {
    match: /(?:^|\]\s*)링티\s*브랜드\s*제휴\s*프로모션$|링티\s*노출기간\s*변경/i,
    figmaUrl: "https://www.figma.com/design/l9Zw8nYYaKBs1mmAqxx5ZF/100.-%EC%9A%B4%EC%98%81?node-id=2003-20",
  },
];

function getNotionToken(): string {
  const token = Deno.env.get("NOTION_API_KEY");
  if (!token) {
    throw new Error("Missing NOTION_API_KEY secret in Supabase Edge Function environment.");
  }
  return token;
}

function getKstDateString(offsetDays = 0): string {
  const now = new Date(Date.now() + 9 * 3600 * 1000 + offsetDays * 86400 * 1000);
  return now.toISOString().slice(0, 10);
}

const NOTION_BACKLOG_STATUSES = new Set(["예정", "시작전", "일감접수"]);
const NOTION_DONE_STATUSES = new Set([
  "완료",
  "개발 완료",
  "디자인 완료",
  "기획 완료",
  "퍼블리싱 완료",
]);

function getNotionStatusGroup(notionStatus?: string | null): "backlog" | "in_progress" | "done" {
  if (!notionStatus) return "backlog";
  if (NOTION_DONE_STATUSES.has(notionStatus)) return "done";
  if (NOTION_BACKLOG_STATUSES.has(notionStatus)) return "backlog";
  return "in_progress";
}

function computeTaskStatus(
  startDate?: string | null,
  dueDate?: string | null,
  notionStatusName?: string | null
): "backlog" | "in_progress" | "done" {
  const today = getKstDateString(0);
  const start = (startDate || "").trim();
  const due = (dueDate || "").trim();

  if (!start && !due) {
    return getNotionStatusGroup(notionStatusName);
  }
  if (due && today > due) return "done";
  if (start && today < start) return "backlog";
  return "in_progress";
}

function extractCleanNotionPageId(idOrUrl?: string | null): string | null {
  if (!idOrUrl) return null;
  const trimmed = idOrUrl.trim();
  if (trimmed.startsWith("notion-")) {
    const raw = trimmed.slice("notion-".length).replace(/-/g, "");
    if (/^[0-9a-f]{32}$/i.test(raw)) return raw.toLowerCase();
  }
  const uuidMatch = trimmed.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  if (uuidMatch) {
    return uuidMatch[1].replace(/-/g, "").toLowerCase();
  }
  const hexMatch = trimmed.match(/([0-9a-f]{32})(?:[/?#]|$)/i);
  if (hexMatch) {
    return hexMatch[1].toLowerCase();
  }
  return null;
}

function extractWorkspaceProjectId(urlOrText?: string | null): string | null {
  if (!urlOrText) return null;
  const m = String(urlOrText).match(/[?&]project=([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

function extractFigmaUrl(text?: string | null): string | null {
  if (!text) return null;
  const m = String(text).match(/(https?:\/\/(?:www\.)?figma\.com\/(?:design|file|board|proto)\/[^\s)]+)/i);
  return m ? m[1] : null;
}

function extractSectionNames(sectionProp: any): string[] {
  if (!sectionProp) return [];
  if (Array.isArray(sectionProp.multi_select)) {
    return sectionProp.multi_select.map((s: any) => String(s?.name || "")).filter(Boolean);
  }
  if (sectionProp.select?.name) {
    return [String(sectionProp.select.name)];
  }
  return [];
}

function resolveCrossLinkPreset(title: string): {
  workspaceProjectId?: string;
  figmaUrl?: string;
} {
  for (const item of VERIFIED_CROSS_LINKS) {
    if (item.match.test(title)) {
      return {
        workspaceProjectId: item.workspaceProjectId,
        figmaUrl: item.figmaUrl,
      };
    }
  }
  return {};
}

interface WorkspaceProjectInfo {
  projectId: string;
  title: string;
  viewerUrl: string;
  notionUrl: string | null;
  notionPageId: string | null;
  figmaUrl: string | null;
  version: string;
  period: string | null;
  themeIndex: number;
  screenCount: number;
  updated: string | null;
}

async function fetchWorkspaceProjects(extraProjectIds: string[] = []): Promise<{
  byProjectId: Map<string, WorkspaceProjectInfo>;
  byNotionPageId: Map<string, WorkspaceProjectInfo>;
}> {
  const projectIdSet = new Set<string>([...SEED_WORKSPACE_IDS, ...extraProjectIds.filter(Boolean)]);

  try {
    const ghRes = await fetch("https://api.github.com/repos/bychoi-space/workspace/contents/data", {
      headers: {
        "Accept": "application/vnd.github.v3+json",
        "User-Agent": "Digital-Service-Planning-Portal",
      },
    });
    if (ghRes.ok) {
      const items = await ghRes.json();
      if (Array.isArray(items)) {
        for (const item of items) {
          if (item && item.type === "dir" && item.name && item.name !== "assets") {
            projectIdSet.add(String(item.name));
          }
        }
      }
    }
  } catch (e) {
    console.warn("[Workspace Sync] GitHub dir listing fallback used:", e);
  }

  const byProjectId = new Map<string, WorkspaceProjectInfo>();
  const byNotionPageId = new Map<string, WorkspaceProjectInfo>();

  const projectIds = Array.from(projectIdSet);
  await Promise.all(
    projectIds.map(async (projectId) => {
      try {
        let metaRes = await fetch(
          `https://raw.githubusercontent.com/bychoi-space/workspace/main/data/${projectId}/metadata.json`
        );
        if (!metaRes.ok) {
          metaRes = await fetch(
            `https://bychoi-space.github.io/workspace/data/${projectId}/metadata.json`
          );
        }
        if (!metaRes.ok) return;
        const meta = await metaRes.json();
        if (!meta || typeof meta !== "object") return;

        const viewerUrl = `${WORKSPACE_VIEWER_BASE}${projectId}`;
        const rawNotionUrl = typeof meta.notionUrl === "string" && meta.notionUrl.trim()
          ? meta.notionUrl.trim()
          : null;
        const rawFigmaUrl = typeof meta.figmaUrl === "string" && meta.figmaUrl.trim()
          ? meta.figmaUrl.trim()
          : null;
        const notionPageId = extractCleanNotionPageId(rawNotionUrl);
        const screenCount = Array.isArray(meta.screenOrder)
          ? meta.screenOrder.length
          : meta.screens && typeof meta.screens === "object"
          ? Object.keys(meta.screens).length
          : 0;

        const info: WorkspaceProjectInfo = {
          projectId,
          title: typeof meta.title === "string" && meta.title.trim() ? meta.title.trim() : projectId,
          viewerUrl,
          notionUrl: rawNotionUrl,
          notionPageId,
          figmaUrl: rawFigmaUrl,
          version: meta.version !== undefined && meta.version !== null ? String(meta.version) : "0.1",
          period: typeof meta.period === "string" && meta.period.trim() ? meta.period.trim() : null,
          themeIndex: typeof meta.themeIndex === "number" ? meta.themeIndex : 0,
          screenCount,
          updated: typeof meta.updated === "string" ? meta.updated : null,
        };

        byProjectId.set(projectId, info);
        if (notionPageId) {
          byNotionPageId.set(notionPageId, info);
        }
      } catch {
        // Ignore individual project metadata fetch errors
      }
    })
  );

  return { byProjectId, byNotionPageId };
}

function inferPortalCategory(
  title: string,
  isPromoCheckbox: boolean,
  sectionNames: string[] = [],
  defaultTrack?: string
): string {
  // 1순위: Notion Section 명시 기준 최우선 적용 (퍼블리싱 (기획전) vs 퍼블리싱 (운영/개선))
  if (sectionNames.some((s) => s.includes("기획전"))) {
    return "기획전";
  }
  if (sectionNames.some((s) => s.includes("운영/개선"))) {
    if (/개선|개편|최적화|리뉴얼|고도화/.test(title)) {
      return "기능개선";
    }
    return "서비스운영";
  }

  // 2순위: Section 미지정 시 기획전 여부 체크박스 및 제목 키워드 판별
  if (isPromoCheckbox || /기획전|프로모션|캠페인|이벤트|웹에디|위시리스트|룩북|쿠폰/.test(title)) {
    return "기획전";
  }
  if (defaultTrack === "퍼블리싱") {
    if (/개선|개편|최적화|리뉴얼|고도화/.test(title)) {
      return "기능개선";
    }
    return "서비스운영";
  }
  if (/개선|개편|최적화|변경|리뉴얼|고도화|조치|캐시/.test(title)) return "기능개선";
  if (/물류|어드민|운영|CS|공지|관리/.test(title)) return "서비스운영";
  if (/데이터|분석|지표|통계/.test(title)) return "데이터분석";
  if (/정책|KPI|가이드|표준/.test(title)) return "정책수립";
  if (/협업|제휴|요청|QA/.test(title)) return "협업지원";
  return "신규기획";
}

function mapNotionPriorityToPortal(notionPriority?: string | null): string {
  switch (notionPriority) {
    case "긴급":
      return "urgent";
    case "높음":
      return "high";
    case "낮음":
      return "low";
    case "중간":
    default:
      return "medium";
  }
}

function mapPortalPriorityToNotion(portalPriority?: string | null): string {
  switch (portalPriority) {
    case "urgent":
      return "긴급";
    case "high":
      return "높음";
    case "low":
      return "낮음";
    case "medium":
    default:
      return "중간";
  }
}

function mapPortalStatusToNotionDefault(
  portalStatus?: string | null,
  track?: string | null
): string {
  if (track === "디자인") {
    if (portalStatus === "done") return "디자인 완료";
    if (portalStatus === "backlog") return "시작전";
    return "디자인 진행중";
  }
  if (track === "퍼블리싱") {
    if (portalStatus === "done") return "퍼블리싱 완료";
    if (portalStatus === "backlog") return "시작전";
    return "퍼블리싱 진행중";
  }
  if (portalStatus === "done") return "완료";
  if (portalStatus === "backlog") return "시작전";
  return "기획 진행중";
}

function buildUnifiedLinks(
  existingLinks: { title: string; url: string }[],
  viewerUrl?: string | null,
  figmaUrl?: string | null
): { title: string; url: string }[] {
  const result: { title: string; url: string }[] = [];
  const seenUrls = new Set<string>();

  if (viewerUrl) {
    result.push({ title: "기획 산출물 (뷰어)", url: viewerUrl });
    seenUrls.add(viewerUrl);
  }
  if (figmaUrl && !seenUrls.has(figmaUrl)) {
    result.push({ title: "디자인 시안 (Figma)", url: figmaUrl });
    seenUrls.add(figmaUrl);
  }

  for (const item of existingLinks || []) {
    if (!item || !item.url) continue;
    const u = String(item.url).trim();
    if (!u || seenUrls.has(u)) continue;
    if (viewerUrl && extractWorkspaceProjectId(u) && extractWorkspaceProjectId(u) === extractWorkspaceProjectId(viewerUrl)) {
      continue;
    }
    if (figmaUrl && u.includes("figma.com")) {
      continue;
    }
    seenUrls.add(u);
    result.push({ title: item.title || "관련 링크", url: u });
  }

  return result;
}

async function notionRequest(path: string, method: string, body?: unknown) {
  const token = getNotionToken();
  const res = await fetch(`https://api.notion.com/v1${path}`, {
    method,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Notion API Error (${res.status}): ${data?.message || JSON.stringify(data)}`);
  }
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const reqUrl = new URL(req.url);

    // =========================================================================
    // ACTION 0: NAMED FILE STREAM PROXY FOR MS OFFICE WEB VIEWER & BROWSER PREVIEW
    // URL Pattern: /functions/v1/notion-sync/file/{storagePath...}/{originalFileName}
    // =========================================================================
    const fileMarker = "/file/";
    const fileIdx = reqUrl.pathname.indexOf(fileMarker);
    if (fileIdx !== -1 && (req.method === "GET" || req.method === "HEAD")) {
      const rawTail = reqUrl.pathname.slice(fileIdx + fileMarker.length);
      const rawSegments = rawTail.split("/").filter(Boolean);
      if (rawSegments.length < 2) {
        return new Response("Invalid file path", { status: 400, headers: corsHeaders });
      }

      const decodedSegments = rawSegments.map((s) => {
        try {
          return decodeURIComponent(s);
        } catch {
          return s;
        }
      });

      const storagePath =
        decodedSegments.length >= 3
          ? decodedSegments.slice(0, -1).join("/")
          : decodedSegments.join("/");
      const displayFileName = decodedSegments[decodedSegments.length - 1];
      const ext = (displayFileName.split(".").pop() || "").toLowerCase();

      const upstreamUrl = `${supabaseUrl}/storage/v1/object/public/task-attachments/${storagePath}`;
      const upstreamRes = await fetch(upstreamUrl, { method: "GET" });
      if (!upstreamRes.ok) {
        return new Response("File not found in storage", {
          status: upstreamRes.status,
          headers: corsHeaders,
        });
      }

      const fileBuffer = await upstreamRes.arrayBuffer();
      const contentType =
        OFFICE_MIME_BY_EXT[ext] ||
        upstreamRes.headers.get("content-type") ||
        "application/octet-stream";
      const isDownload = reqUrl.searchParams.get("download") === "1";
      const dispositionType = isDownload ? "attachment" : "inline";
      const asciiFallback =
        displayFileName.replace(/[^\x20-\x7E]/g, "_") || `document.${ext || "bin"}`;
      const encodedName = encodeURIComponent(displayFileName);

      const responseHeaders: Record<string, string> = {
        ...corsHeaders,
        "Content-Type": contentType,
        "Content-Length": String(fileBuffer.byteLength),
        "Content-Disposition": `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "public, max-age=3600",
      };

      if (req.method === "HEAD") {
        return new Response(null, { status: 200, headers: responseHeaders });
      }
      return new Response(fileBuffer, { status: 200, headers: responseHeaders });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let payload: Record<string, any> = {};
    if (req.method !== "GET" && req.method !== "HEAD") {
      try {
        payload = await req.json();
      } catch {
        payload = {};
      }
    }

    if (payload && typeof payload.verification_token === "string") {
      return new Response(
        JSON.stringify({
          success: true,
          verification_token: payload.verification_token,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const action = payload.action || "pull";

    // =========================================================================
    // ACTION 1: PULL (Notion Sisun-Tasks [기획 최범열·고범곤 + 디자인 박수민 + 퍼블리싱 김리아] + Workspace + Figma)
    // =========================================================================
    if (action === "pull" || payload.data || payload.entity) {
      const forceSync = Boolean(payload.force);

      // Clean up legacy manual design & publishing rows superseded by Notion-synced tasks
      await supabase
        .from("tasks")
        .delete()
        .in("id", SUPERSEDED_MANUAL_TASK_IDS);

      const [{ data: existingTasks }, { data: deletedLogs }] = await Promise.all([
        supabase.from("tasks").select("*"),
        supabase
          .from("audit_logs")
          .select("entity_id, timestamp, summary")
          .eq("entity_type", "task")
          .eq("action", "DELETE"),
      ]);

      // Track deletion logs (timestamp + whether it was deleted by Notion Trash sync)
      const deletedInfoByTaskId = new Map<
        string,
        { timestamp: number; isNotionTrashSync: boolean }
      >();
      if (!forceSync) {
        for (const l of deletedLogs || []) {
          const eid = String(l.entity_id || "");
          if (!eid) continue;
          const ts = l.timestamp ? new Date(l.timestamp).getTime() : 0;
          const prev = deletedInfoByTaskId.get(eid);
          if (!prev || ts >= prev.timestamp) {
            deletedInfoByTaskId.set(eid, {
              timestamp: ts,
              isNotionTrashSync: String(l.summary || "").includes("Notion 휴지통"),
            });
          }
        }
      }

      const existingById = new Map<string, any>();
      const existingByNotionPageId = new Map<string, any>();
      const extraWpIds: string[] = [];
      const wpOwnerByProjectId = new Map<string, string>();

      for (const row of existingTasks || []) {
        const rowId = String(row.id);
        if (SUPERSEDED_MANUAL_TASK_IDS.includes(rowId)) continue;
        existingById.set(rowId, row);
        const pageIdFromId = extractCleanNotionPageId(rowId);
        const pageIdFromUrl = extractCleanNotionPageId(row.notion_url);
        if (pageIdFromId) existingByNotionPageId.set(pageIdFromId, row);
        if (pageIdFromUrl) existingByNotionPageId.set(pageIdFromUrl, row);

        if (row.workspace_project_id) {
          const wpId = String(row.workspace_project_id);
          extraWpIds.push(wpId);
          wpOwnerByProjectId.set(wpId, rowId);
        }
        const wpFromArtifact = extractWorkspaceProjectId(row.artifact_url);
        if (wpFromArtifact) extraWpIds.push(wpFromArtifact);
        if (Array.isArray(row.links)) {
          for (const l of row.links) {
            const wpFromLink = extractWorkspaceProjectId(l?.url);
            if (wpFromLink) extraWpIds.push(wpFromLink);
          }
        }
      }

      const [allRecentQuery, choiQuery, koQuery, parkQuery, kimQuery, workspaceMaps] =
        await Promise.all([
          notionRequest(`/databases/${NOTION_DATABASE_ID}/query`, "POST", {
            page_size: 100,
            sorts: [{ timestamp: "created_time", direction: "descending" }],
          }),
          notionRequest(`/databases/${NOTION_DATABASE_ID}/query`, "POST", {
            page_size: 100,
            sorts: [{ timestamp: "created_time", direction: "descending" }],
            filter: {
              or: [
                { property: "생성자", people: { contains: CHOI_NOTION_USER_ID } },
                { property: "생성자", people: { contains: PORTAL_BOT_USER_ID } },
                { property: "담당자", people: { contains: CHOI_NOTION_USER_ID } },
              ],
            },
          }),
          notionRequest(`/databases/${NOTION_DATABASE_ID}/query`, "POST", {
            page_size: 100,
            sorts: [{ timestamp: "created_time", direction: "descending" }],
            filter: {
              or: [
                { property: "생성자", people: { contains: KO_NOTION_USER_ID } },
                { property: "담당자", people: { contains: KO_NOTION_USER_ID } },
              ],
            },
          }),
          notionRequest(`/databases/${NOTION_DATABASE_ID}/query`, "POST", {
            page_size: 100,
            sorts: [{ timestamp: "created_time", direction: "descending" }],
            filter: {
              or: [
                { property: "생성자", people: { contains: PARK_NOTION_USER_ID } },
                { property: "담당자", people: { contains: PARK_NOTION_USER_ID } },
              ],
            },
          }),
          notionRequest(`/databases/${NOTION_DATABASE_ID}/query`, "POST", {
            page_size: 100,
            sorts: [{ timestamp: "created_time", direction: "descending" }],
            filter: {
              or: [
                { property: "담당자", people: { contains: KIM_NOTION_USER_ID } },
                { property: "생성자", people: { contains: KIM_NOTION_USER_ID } },
              ],
            },
          }),
          fetchWorkspaceProjects(extraWpIds),
        ]);

      const { byProjectId: wpByProjectId, byNotionPageId: wpByNotionPageId } = workspaceMaps;

      const allFetchedPages = [
        ...(allRecentQuery.results || []),
        ...(choiQuery.results || []),
        ...(koQuery.results || []),
        ...(parkQuery.results || []),
        ...(kimQuery.results || []),
      ];

      // -----------------------------------------------------------------------
      // Detect Notion pages moved to Trash (in_trash / archived) & index active pages
      // -----------------------------------------------------------------------
      const activeNotionPageIds = new Set<string>();
      const trashedNotionPageIds = new Set<string>();
      const fetchedPageById = new Map<string, any>();

      for (const p of allFetchedPages) {
        const cleanPid = extractCleanNotionPageId(p?.id);
        if (!cleanPid) continue;
        if (p.archived || p.in_trash) {
          trashedNotionPageIds.add(cleanPid);
        } else {
          activeNotionPageIds.add(cleanPid);
          if (!fetchedPageById.has(cleanPid)) {
            fetchedPageById.set(cleanPid, p);
          }
        }
      }

      // Check existing Notion-linked tasks not in active query AND missing parent pages of planning candidates
      const candidatePageIdsToCheck = new Set<string>();
      for (const row of existingTasks || []) {
        const rowId = String(row.id);
        if (SUPERSEDED_MANUAL_TASK_IDS.includes(rowId)) continue;
        const cleanPid =
          extractCleanNotionPageId(rowId) || extractCleanNotionPageId(row.notion_url);
        if (
          cleanPid &&
          !activeNotionPageIds.has(cleanPid) &&
          !trashedNotionPageIds.has(cleanPid)
        ) {
          candidatePageIdsToCheck.add(cleanPid);
        }
      }

      const planningCandidatePages = [
        ...(choiQuery.results || []),
        ...(koQuery.results || []),
      ];
      for (const p of planningCandidatePages) {
        if (p?.archived || p?.in_trash) continue;
        const parentRel = p?.properties?.["· 상위 작업"]?.relation;
        if (!Array.isArray(parentRel)) continue;
        for (const rel of parentRel) {
          const cleanParentId = extractCleanNotionPageId(rel?.id);
          if (
            cleanParentId &&
            !fetchedPageById.has(cleanParentId) &&
            !trashedNotionPageIds.has(cleanParentId)
          ) {
            candidatePageIdsToCheck.add(cleanParentId);
          }
        }
      }

      if (candidatePageIdsToCheck.size > 0) {
        await Promise.all(
          Array.from(candidatePageIdsToCheck).map(async (cleanPid) => {
            try {
              const pageData = await notionRequest(`/pages/${cleanPid}`, "GET");
              if (pageData?.archived || pageData?.in_trash) {
                trashedNotionPageIds.add(cleanPid);
              } else {
                activeNotionPageIds.add(cleanPid);
                if (!fetchedPageById.has(cleanPid)) {
                  fetchedPageById.set(cleanPid, pageData);
                }
              }
            } catch (err: any) {
              const msg = String(err?.message || "");
              if (msg.includes("(404)") || msg.includes("object_not_found")) {
                trashedNotionPageIds.add(cleanPid);
              }
            }
          })
        );
      }

      const trashedTaskRows = (existingTasks || []).filter((row: any) => {
        const rowId = String(row.id);
        if (SUPERSEDED_MANUAL_TASK_IDS.includes(rowId)) return false;
        const cleanPid =
          extractCleanNotionPageId(rowId) || extractCleanNotionPageId(row.notion_url);
        return Boolean(cleanPid && trashedNotionPageIds.has(cleanPid));
      });

      const deletedTaskIdsFromNotionTrash: string[] = [];
      const deletedTaskTitlesFromNotionTrash: string[] = [];

      if (trashedTaskRows.length > 0) {
        for (const r of trashedTaskRows) {
          const rid = String(r.id);
          deletedTaskIdsFromNotionTrash.push(rid);
          deletedTaskTitlesFromNotionTrash.push(String(r.title || rid));
          existingById.delete(rid);
          const cleanPid =
            extractCleanNotionPageId(rid) || extractCleanNotionPageId(r.notion_url);
          if (cleanPid) existingByNotionPageId.delete(cleanPid);
          if (r.workspace_project_id) {
            const wpId = String(r.workspace_project_id);
            if (wpOwnerByProjectId.get(wpId) === rid) {
              wpOwnerByProjectId.delete(wpId);
            }
          }
          deletedInfoByTaskId.set(rid, {
            timestamp: Date.now(),
            isNotionTrashSync: true,
          });
        }

        await supabase
          .from("tasks")
          .delete()
          .in("id", deletedTaskIdsFromNotionTrash);

        const nowIso = new Date().toISOString();
        const auditRowsToInsert = trashedTaskRows.map((r: any, idx: number) => ({
          id: `log-ntrash-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          entity_type: "task",
          entity_id: String(r.id),
          entity_title: String(r.title || ""),
          action: "DELETE",
          actor_id: String(r.assignee_id || CHOI_PORTAL_USER_ID),
          actor_name: String(r.assignee_name || CHOI_NAME),
          actor_role: "admin",
          timestamp: nowIso,
          summary: `Notion 휴지통 이동 연동 삭제: [${r.track || "기획"} · ${r.category || "기타"}] ${r.title}`,
        }));

        await supabase.from("audit_logs").insert(auditRowsToInsert);
      }

      const childAssetsByParentId = new Map<
        string,
        { figmaUrl?: string; workspaceProjectId?: string }
      >();

      for (const p of allFetchedPages) {
        if (p.archived || p.in_trash) continue;
        const parentRel = p.properties?.["· 상위 작업"]?.relation;
        if (!Array.isArray(parentRel) || parentRel.length === 0) continue;
        const desc = (p.properties?.["설명"]?.rich_text || [])
          .map((t: any) => t.plain_text || "")
          .join("")
          .trim();
        if (!desc) continue;

        const childFigma = extractFigmaUrl(desc);
        const childWpId = extractWorkspaceProjectId(desc);
        if (!childFigma && !childWpId) continue;

        for (const rel of parentRel) {
          const cleanParentId = extractCleanNotionPageId(rel?.id);
          if (!cleanParentId) continue;
          const prev = childAssetsByParentId.get(cleanParentId) || {};
          childAssetsByParentId.set(cleanParentId, {
            figmaUrl: prev.figmaUrl || childFigma || undefined,
            workspaceProjectId: prev.workspaceProjectId || childWpId || undefined,
          });
        }
      }

      // Helper: 상·하위 중복 배정 시 상위 원문이 이미 포털에 있거나 수집 대상(활성/본인생성)인지 판별
      const hasActiveOrSyncedPlanningParent = (parentRel: any[]): boolean => {
        for (const rel of parentRel) {
          const cleanParentId = extractCleanNotionPageId(rel?.id);
          if (!cleanParentId) continue;
          if (existingByNotionPageId.has(cleanParentId)) {
            return true;
          }
          const parentPage = fetchedPageById.get(cleanParentId);
          if (!parentPage || parentPage.archived || parentPage.in_trash) continue;

          const pProps = parentPage.properties || {};
          const pCreatedById =
            parentPage.created_by?.id || pProps["생성자"]?.created_by?.id || "";
          const pAssignees = Array.isArray(pProps["담당자"]?.people)
            ? pProps["담당자"].people
            : [];
          const pIsSelfOrBot =
            pCreatedById === CHOI_NOTION_USER_ID ||
            pCreatedById === KO_NOTION_USER_ID ||
            pCreatedById === PORTAL_BOT_USER_ID;
          const pHasPlannerAssignee = pAssignees.some((u: any) =>
            PLANNING_NOTION_USER_IDS.has(u?.id)
          );

          if (!pIsSelfOrBot && !pHasPlannerAssignee) continue;

          const pPlanStart = pProps["계획 시작일"]?.date?.start?.slice(0, 10) || null;
          const pPlanEnd = pProps["계획 종료일"]?.date?.start?.slice(0, 10) || null;
          const pStatusName = pProps["상태"]?.status?.name || null;
          const pIsDone =
            computeTaskStatus(pPlanStart, pPlanEnd, pStatusName) === "done" ||
            getNotionStatusGroup(pStatusName) === "done";

          if (pIsSelfOrBot || !pIsDone) {
            return true;
          }
        }
        return false;
      };

      // Build unified list of Notion pages to sync (Planning [최범열·고범곤] + Design Option B + Publishing Option A)
      const syncedEntries: {
        page: any;
        defaultTrack: "기획" | "디자인" | "퍼블리싱";
        defaultAssigneeId: string;
        defaultAssigneeName: string;
      }[] = [];
      const seenPageIds = new Set<string>();

      // 1) 기획 파트 통합 수집 (최범열 · 고범곤: 본인/봇 생성 + 타인 생성 미완료 배정 원문 과제)
      for (const page of planningCandidatePages) {
        if (page.archived || page.in_trash) continue;
        const cleanId = String(page.id).replace(/-/g, "").toLowerCase();
        if (seenPageIds.has(cleanId)) continue;

        const props = page.properties || {};
        const title = (props["작업 이름"]?.title || [])
          .map((t: any) => t.plain_text || "")
          .join("")
          .trim();
        if (!title || /\(\d+\)\s*$/.test(title)) continue;

        const assignees = Array.isArray(props["담당자"]?.people)
          ? props["담당자"].people
          : [];
        const sectionNames = extractSectionNames(props["Section"]);
        const parentRel = Array.isArray(props["· 상위 작업"]?.relation)
          ? props["· 상위 작업"].relation
          : [];

        // Defer pure publishing tasks to kimQuery
        const isPurePublishing =
          (assignees.length === 1 && assignees[0]?.id === KIM_NOTION_USER_ID) ||
          /^\[?\s*퍼블/i.test(title) ||
          sectionNames.some((s) => s.includes("퍼블리싱"));
        if (isPurePublishing) continue;

        const createdById =
          page.created_by?.id || props["생성자"]?.created_by?.id || "";
        const isCreatedByChoi = createdById === CHOI_NOTION_USER_ID;
        const isCreatedByKo = createdById === KO_NOTION_USER_ID;
        const isCreatedByPortalBot = createdById === PORTAL_BOT_USER_ID;
        const isSelfOrBotCreated =
          isCreatedByChoi || isCreatedByKo || isCreatedByPortalBot;

        const existingRow =
          existingByNotionPageId.get(cleanId) || existingById.get(`notion-${cleanId}`);

        if (!isSelfOrBotCreated) {
          const planningAssignees = assignees.filter((u: any) =>
            PLANNING_NOTION_USER_IDS.has(u?.id)
          );
          if (planningAssignees.length === 0) continue;

          // 규칙 1: 단순 보조 스텁/하위 QA 행 제외
          if (isPlanningAuxiliaryStub(title, parentRel.length > 0)) {
            continue;
          }

          // 규칙 2: 타인 생성 과제는 완료된 건 불필요 (기존 포털 연동 건의 완료 상태 갱신은 허용)
          const planStart = props["계획 시작일"]?.date?.start?.slice(0, 10) || null;
          const planEnd = props["계획 종료일"]?.date?.start?.slice(0, 10) || null;
          const notionStatusName = props["상태"]?.status?.name || null;
          const candidateStatus = computeTaskStatus(
            planStart,
            planEnd,
            notionStatusName
          );
          if (
            !existingRow &&
            (candidateStatus === "done" ||
              getNotionStatusGroup(notionStatusName) === "done")
          ) {
            continue;
          }

          // 규칙 3: 상·하위 중복 배정 시 하위 행 제외, 상위 원문만 수집
          if (
            !existingRow &&
            parentRel.length > 0 &&
            hasActiveOrSyncedPlanningParent(parentRel)
          ) {
            continue;
          }

          // 담당자 결정 (다중 기획 담당자 지정 시 최근 추가된 기획 담당자 기준 매핑)
          const primaryPlanner = planningAssignees[planningAssignees.length - 1];
          const isKoOwner = primaryPlanner?.id === KO_NOTION_USER_ID;

          seenPageIds.add(cleanId);
          syncedEntries.push({
            page,
            defaultTrack: "기획",
            defaultAssigneeId: isKoOwner ? KO_PORTAL_USER_ID : CHOI_PORTAL_USER_ID,
            defaultAssigneeName: isKoOwner ? KO_NAME : CHOI_NAME,
          });
          continue;
        }

        // 본인(최범열·고범곤) 또는 포털 봇 생성 과제
        const isAssignedToPark =
          assignees.length === 1 && assignees[0]?.id === PARK_NOTION_USER_ID;
        const hasChoiAssignee = assignees.some(
          (u: any) => u?.id === CHOI_NOTION_USER_ID
        );
        const hasKoAssignee = assignees.some(
          (u: any) => u?.id === KO_NOTION_USER_ID
        );
        const isKoTask =
          !isAssignedToPark &&
          (isCreatedByKo || (hasKoAssignee && !hasChoiAssignee));

        seenPageIds.add(cleanId);
        syncedEntries.push({
          page,
          defaultTrack:
            isAssignedToPark || /^\[?\s*디자인\s*\]?/i.test(title) ? "디자인" : "기획",
          defaultAssigneeId: isAssignedToPark
            ? PARK_PORTAL_USER_ID
            : isKoTask
            ? KO_PORTAL_USER_ID
            : CHOI_PORTAL_USER_ID,
          defaultAssigneeName: isAssignedToPark
            ? PARK_NAME
            : isKoTask
            ? KO_NAME
            : CHOI_NAME,
        });
      }

      // 2) 박수민 (디자인 - 방안 B)
      for (const page of parkQuery.results || []) {
        if (page.archived || page.in_trash) continue;
        const cleanId = String(page.id).replace(/-/g, "").toLowerCase();
        if (seenPageIds.has(cleanId)) continue;

        const props = page.properties || {};
        const title = (props["작업 이름"]?.title || [])
          .map((t: any) => t.plain_text || "")
          .join("")
          .trim();

        if (
          !title ||
          title === "디자인" ||
          /^퍼블리싱/i.test(title) ||
          /\(\d+\)\s*$/.test(title)
        ) {
          continue;
        }

        const createdById =
          page.created_by?.id || props["생성자"]?.created_by?.id || "";
        const assignees = Array.isArray(props["담당자"]?.people)
          ? props["담당자"].people
          : [];
        const isCreatedByPark = createdById === PARK_NOTION_USER_ID;
        const hasParkAssignee = assignees.some(
          (u: any) => u?.id === PARK_NOTION_USER_ID
        );

        const matchesOptionB =
          (isCreatedByPark && (hasParkAssignee || assignees.length === 0)) ||
          (hasParkAssignee && /^\[?\s*디자인\s*\]?/i.test(title));

        if (!matchesOptionB) continue;

        seenPageIds.add(cleanId);
        syncedEntries.push({
          page,
          defaultTrack: "디자인",
          defaultAssigneeId: PARK_PORTAL_USER_ID,
          defaultAssigneeName: PARK_NAME,
        });
      }

      // 3) 김리아 (퍼블리싱 - 결정1 방안A + 결정2 기준1)
      for (const page of kimQuery.results || []) {
        if (page.archived || page.in_trash) continue;
        const cleanId = String(page.id).replace(/-/g, "").toLowerCase();
        if (seenPageIds.has(cleanId)) continue;

        const props = page.properties || {};
        const title = (props["작업 이름"]?.title || [])
          .map((t: any) => t.plain_text || "")
          .join("")
          .trim();

        if (!title || /\(\d+\)\s*$/.test(title)) continue;

        const assignees = Array.isArray(props["담당자"]?.people)
          ? props["담당자"].people
          : [];
        const subtasks = Array.isArray(props["하위 작업"]?.relation)
          ? props["하위 작업"].relation
          : [];
        const hasKimAssignee = assignees.some(
          (u: any) => u?.id === KIM_NOTION_USER_ID
        );

        if (!hasKimAssignee) continue;
        if (assignees.length > 1 && subtasks.length > 0) continue;

        const sectionNames = extractSectionNames(props["Section"]);
        const isOpsSection = sectionNames.some((s) => s.includes("운영/개선"));

        const existingPubRow =
          existingByNotionPageId.get(cleanId) || existingById.get(`notion-${cleanId}`);
        const planStart = props["계획 시작일"]?.date?.start?.slice(0, 10) || "";
        const planEnd = props["계획 종료일"]?.date?.start?.slice(0, 10) || "";
        const reqStart = props["· 요청 마감일"]?.date?.start?.slice(0, 10) || "";
        const effectiveStart = planStart || planEnd || reqStart;
        const createdDate = (page.created_time || "").slice(0, 10);

        const matchesPublishingOptionA =
          Boolean(existingPubRow) ||
          effectiveStart >= "2026-11-01" ||
          (isOpsSection && effectiveStart >= "2026-10-01") ||
          (!effectiveStart && createdDate >= "2026-11-01");

        if (!matchesPublishingOptionA) continue;

        seenPageIds.add(cleanId);
        syncedEntries.push({
          page,
          defaultTrack: "퍼블리싱",
          defaultAssigneeId: KIM_PORTAL_USER_ID,
          defaultAssigneeName: KIM_NAME,
        });
      }

      const upsertedTasks: any[] = [];
      const processedTaskIds = new Set<string>();
      const notionReverseUpdatedIds: string[] = [];

      for (const entry of syncedEntries) {
        const { page, defaultTrack, defaultAssigneeId, defaultAssigneeName } = entry;
        const cleanPageId = String(page.id).replace(/-/g, "").toLowerCase();
        const defaultTaskId = `notion-${cleanPageId}`;

        const existingRow =
          existingByNotionPageId.get(cleanPageId) || existingById.get(defaultTaskId);
        const targetTaskId = existingRow ? String(existingRow.id) : defaultTaskId;

        const delInfo =
          deletedInfoByTaskId.get(targetTaskId) || deletedInfoByTaskId.get(defaultTaskId);
        if (delInfo && !forceSync) {
          const pageEditedMs = new Date(page.last_edited_time || page.created_time).getTime();
          if (!delInfo.isNotionTrashSync && pageEditedMs <= delInfo.timestamp + 10000) {
            continue;
          }
        }

        const props = page.properties || {};
        const title = (props["작업 이름"]?.title || [])
          .map((t: any) => t.plain_text || "")
          .join("")
          .trim();

        if (!title) continue;

        const notionStatusName = props["상태"]?.status?.name || null;
        const notionPriorityName = props["우선순위"]?.select?.name || null;
        const isPromoCheckbox = Boolean(props["기획전 여부"]?.checkbox);
        const sectionNames = extractSectionNames(props["Section"]);

        const rawDesc = (props["설명"]?.rich_text || [])
          .map((t: any) => t.plain_text || "")
          .join("")
          .trim();
        const rawSummary = (props["Summary"]?.rich_text || [])
          .map((t: any) => t.plain_text || "")
          .join("")
          .trim();
        let notionDescription = rawDesc || rawSummary || "";

        const planStart: string | null =
          props["계획 시작일"]?.date?.start?.slice(0, 10) || null;
        const planEnd: string | null =
          props["계획 종료일"]?.date?.start?.slice(0, 10) || null;
        const reqStart: string | null =
          props["· 요청 마감일"]?.date?.start?.slice(0, 10) || null;
        const reqEnd: string | null =
          props["· 요청 마감일"]?.date?.end?.slice(0, 10) || null;

        let extractedStart: string | null = planStart;
        let extractedEnd: string | null = planEnd;

        if (defaultTrack === "퍼블리싱") {
          if (planStart || planEnd) {
            extractedStart = planStart || planEnd;
            extractedEnd = planEnd || planStart;
          } else if (reqStart) {
            extractedStart = reqStart;
            extractedEnd = reqEnd || reqStart;
          }
        }

        let parentWpProjectId: string | undefined;
        const parentRel = Array.isArray(props["· 상위 작업"]?.relation)
          ? props["· 상위 작업"].relation
          : [];
        for (const rel of parentRel) {
          const cleanParentId = extractCleanNotionPageId(rel?.id);
          if (cleanParentId && wpByNotionPageId.has(cleanParentId)) {
            parentWpProjectId = wpByNotionPageId.get(cleanParentId)?.projectId;
            break;
          }
        }

        const childInherited = childAssetsByParentId.get(cleanPageId);
        const preset = resolveCrossLinkPreset(title);

        const wpIdCandidate =
          wpByNotionPageId.get(cleanPageId)?.projectId ||
          parentWpProjectId ||
          extractWorkspaceProjectId(notionDescription) ||
          childInherited?.workspaceProjectId ||
          preset.workspaceProjectId ||
          existingRow?.workspace_project_id ||
          extractWorkspaceProjectId(existingRow?.artifact_url);

        const matchedWp = wpIdCandidate ? wpByProjectId.get(wpIdCandidate) : undefined;

        const figmaUrlCandidate =
          extractFigmaUrl(notionDescription) ||
          matchedWp?.figmaUrl ||
          childInherited?.figmaUrl ||
          preset.figmaUrl ||
          existingRow?.figma_url ||
          extractFigmaUrl(existingRow?.description) ||
          null;

        if (
          defaultTrack === "기획" &&
          matchedWp &&
          !rawDesc.includes(`project=${matchedWp.projectId}`)
        ) {
          const updatedNotionDesc = rawDesc
            ? `${rawDesc}\n${matchedWp.viewerUrl}`
            : matchedWp.viewerUrl;
          try {
            await notionRequest(`/pages/${cleanPageId}`, "PATCH", {
              properties: {
                "설명": {
                  rich_text: [{ text: { content: updatedNotionDesc.slice(0, 2000) } }],
                },
              },
            });
            notionDescription = updatedNotionDesc;
            notionReverseUpdatedIds.push(targetTaskId);
          } catch (err) {
            console.warn(`[Workspace -> Notion] Failed to update Notion desc for ${cleanPageId}:`, err);
          }
        }

        const notionEditedTime = new Date(page.last_edited_time || page.created_time).getTime();
        const portalUpdatedTime = existingRow?.updated_at
          ? new Date(existingRow.updated_at).getTime()
          : 0;
        const isPortalNewer =
          !forceSync && existingRow && portalUpdatedTime > notionEditedTime + 5000;

        const finalTitle = isPortalNewer ? existingRow.title : title;
        const finalStartDate: string | null = isPortalNewer
          ? existingRow.start_date || null
          : extractedStart;
        const finalDueDate: string | null = isPortalNewer
          ? existingRow.due_date || null
          : extractedEnd;
        const finalPriority = isPortalNewer
          ? existingRow.priority
          : notionPriorityName
          ? mapNotionPriorityToPortal(notionPriorityName)
          : existingRow?.priority || "medium";
        const finalDescription =
          isPortalNewer && existingRow.description && !notionReverseUpdatedIds.includes(targetTaskId)
            ? existingRow.description
            : notionDescription || existingRow?.description || "";

        const autoStatus =
          isPortalNewer && !finalStartDate && !finalDueDate && existingRow?.status
            ? (existingRow.status as "backlog" | "in_progress" | "done")
            : computeTaskStatus(
                finalStartDate,
                finalDueDate,
                notionStatusName
              );

        const finalViewerUrl =
          matchedWp?.viewerUrl ||
          (wpIdCandidate ? `${WORKSPACE_VIEWER_BASE}${wpIdCandidate}` : null) ||
          existingRow?.artifact_url ||
          null;

        const existingLinks = Array.isArray(existingRow?.links) ? existingRow.links : [];
        const finalLinks = buildUnifiedLinks(existingLinks, finalViewerUrl, figmaUrlCandidate);

        const resolvedWpId = matchedWp?.projectId || wpIdCandidate || null;
        let uniqueWpIdForRow: string | null = null;
        if (resolvedWpId) {
          const currentOwner = wpOwnerByProjectId.get(resolvedWpId);
          if (!currentOwner || currentOwner === targetTaskId) {
            uniqueWpIdForRow = resolvedWpId;
            wpOwnerByProjectId.set(resolvedWpId, targetTaskId);
          }
        }

        const createdById =
          page.created_by?.id || props["생성자"]?.created_by?.id || "";
        const requesterNameFromProp =
          Array.isArray(props["업무 요청자"]?.people) && props["업무 요청자"].people[0]?.name
            ? String(props["업무 요청자"].people[0].name).trim()
            : null;
        const creatorNameFromProp =
          createdById !== PORTAL_BOT_USER_ID
            ? String(
                props["생성자"]?.created_by?.name || page.created_by?.name || ""
              ).trim() || null
            : null;
        const resolvedCreatedBy =
          existingRow?.created_by ||
          creatorNameFromProp ||
          requesterNameFromProp ||
          defaultAssigneeName;

        const hasExplicitSectionRule = sectionNames.some(
          (s) => s.includes("기획전") || s.includes("운영/개선")
        );
        const inferredCategory = inferPortalCategory(
          finalTitle,
          isPromoCheckbox,
          sectionNames,
          defaultTrack
        );
        const resolvedCategory =
          isPortalNewer && existingRow?.category
            ? existingRow.category
            : hasExplicitSectionRule || isPromoCheckbox
            ? inferredCategory
            : existingRow?.category || inferredCategory;

        const recordToUpsert = {
          id: targetTaskId,
          title: finalTitle,
          category: resolvedCategory,
          track: existingRow?.track || defaultTrack,
          assignee_id: existingRow?.assignee_id || defaultAssigneeId,
          assignee_name: existingRow?.assignee_name || defaultAssigneeName,
          priority: finalPriority,
          status: autoStatus,
          start_date: finalStartDate,
          due_date: finalDueDate,
          progress: autoStatus === "done" ? 100 : Number(existingRow?.progress || 0),
          description: finalDescription,
          links: finalLinks,
          attachments: Array.isArray(existingRow?.attachments) ? existingRow.attachments : [],
          workspace_project_id: uniqueWpIdForRow,
          period: matchedWp?.period || existingRow?.period || null,
          notion_url: page.url || `https://www.notion.so/${cleanPageId}`,
          figma_url: figmaUrlCandidate,
          jira_url: existingRow?.jira_url || null,
          artifact_url: finalViewerUrl,
          theme_index: matchedWp ? matchedWp.themeIndex : existingRow?.theme_index ?? 0,
          version: matchedWp?.version || existingRow?.version || "0.1",
          created_by: resolvedCreatedBy,
          created_at: existingRow?.created_at || page.created_time || new Date().toISOString(),
          updated_by: existingRow?.updated_by || defaultAssigneeName,
          updated_at: isPortalNewer
            ? existingRow.updated_at
            : page.last_edited_time || new Date().toISOString(),
        };

        upsertedTasks.push(recordToUpsert);
        processedTaskIds.add(targetTaskId);
      }

      // Enrich any remaining non-Notion tasks in Portal with cross-linked Workspace & Figma URLs
      for (const row of existingTasks || []) {
        const rowId = String(row.id);
        if (
          SUPERSEDED_MANUAL_TASK_IDS.includes(rowId) ||
          processedTaskIds.has(rowId) ||
          deletedTaskIdsFromNotionTrash.includes(rowId) ||
          deletedInfoByTaskId.has(rowId)
        ) {
          continue;
        }

        const preset = resolveCrossLinkPreset(String(row.title || ""));
        const wpId =
          row.workspace_project_id ||
          extractWorkspaceProjectId(row.artifact_url) ||
          extractWorkspaceProjectId(row.links?.[0]?.url) ||
          extractWorkspaceProjectId(row.description) ||
          preset.workspaceProjectId ||
          null;

        const matchedWp = wpId ? wpByProjectId.get(wpId) : undefined;
        const viewerUrl =
          matchedWp?.viewerUrl ||
          (wpId ? `${WORKSPACE_VIEWER_BASE}${wpId}` : null) ||
          row.artifact_url ||
          null;

        let existingFigmaFromLinks: string | null = null;
        if (Array.isArray(row.links)) {
          for (const l of row.links) {
            const f = extractFigmaUrl(l?.url);
            if (f) {
              existingFigmaFromLinks = f;
              break;
            }
          }
        }

        const figmaUrl =
          row.figma_url ||
          existingFigmaFromLinks ||
          extractFigmaUrl(row.description) ||
          matchedWp?.figmaUrl ||
          preset.figmaUrl ||
          null;

        if (!wpId && !figmaUrl) continue;

        const updatedLinks = buildUnifiedLinks(
          Array.isArray(row.links) ? row.links : [],
          viewerUrl,
          figmaUrl
        );

        let uniqueWpIdForRow: string | null = row.workspace_project_id || null;
        const targetWpId = matchedWp?.projectId || wpId || null;
        if (targetWpId) {
          const currentOwner = wpOwnerByProjectId.get(targetWpId);
          if (!currentOwner || currentOwner === rowId) {
            uniqueWpIdForRow = targetWpId;
            wpOwnerByProjectId.set(targetWpId, rowId);
          } else {
            uniqueWpIdForRow = null;
          }
        }

        const needsUpdate =
          row.workspace_project_id !== uniqueWpIdForRow ||
          row.artifact_url !== viewerUrl ||
          row.figma_url !== figmaUrl ||
          (matchedWp && row.version !== matchedWp.version) ||
          JSON.stringify(row.links || []) !== JSON.stringify(updatedLinks);

        if (needsUpdate) {
          upsertedTasks.push({
            ...row,
            workspace_project_id: uniqueWpIdForRow,
            artifact_url: viewerUrl,
            figma_url: figmaUrl,
            links: updatedLinks,
            version: matchedWp?.version || row.version || "0.1",
            period: matchedWp?.period || row.period || null,
            theme_index: matchedWp ? matchedWp.themeIndex : row.theme_index ?? 0,
          });
          processedTaskIds.add(rowId);
        }
      }

      if (upsertedTasks.length > 0) {
        const { error: upsertErr } = await supabase
          .from("tasks")
          .upsert(upsertedTasks, { onConflict: "id" });
        if (upsertErr) {
          throw new Error(`Supabase upsert error: ${upsertErr.message}`);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          action: "pull",
          syncedCount: upsertedTasks.length,
          deletedCount: deletedTaskIdsFromNotionTrash.length,
          deletedIds: deletedTaskIdsFromNotionTrash,
          deletedTitles: deletedTaskTitlesFromNotionTrash,
          workspaceProjectCount: wpByProjectId.size,
          notionReverseUpdatedIds,
          tasks: upsertedTasks,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // =========================================================================
    // ACTION 2: PUSH_UPDATE (Portal Task Update -> Notion PATCH /v1/pages/:id)
    // =========================================================================
    if (action === "push_update") {
      const task = payload.task;
      if (!task) {
        throw new Error("Missing 'task' object in push_update payload.");
      }

      const cleanPageId =
        extractCleanNotionPageId(task.notionUrl) || extractCleanNotionPageId(task.id);
      if (!cleanPageId) {
        return new Response(
          JSON.stringify({
            success: false,
            skipped: true,
            message: "Not a Notion-linked task.",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const currentPage = await notionRequest(`/pages/${cleanPageId}`, "GET");
      if (currentPage?.archived || currentPage?.in_trash) {
        return new Response(
          JSON.stringify({
            success: false,
            skipped: true,
            in_trash: true,
            message: "Notion page is in trash.",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const currentProps = currentPage.properties || {};

      const currentNotionStatus = currentProps["상태"]?.status?.name || null;
      const currentStatusGroup = getNotionStatusGroup(currentNotionStatus);
      const targetPortalStatus =
        task.status || computeTaskStatus(task.startDate, task.dueDate, currentNotionStatus);

      const currentDescPlain = (currentProps["설명"]?.rich_text || [])
        .map((t: any) => t.plain_text || "")
        .join("")
        .trim();

      let nextDescPlain = String(task.description || "").trim();
      const artifactUrl = String(task.artifactUrl || "").trim();
      const figmaUrl = String(task.figmaUrl || "").trim();

      if (artifactUrl && !nextDescPlain.includes(artifactUrl)) {
        nextDescPlain = `${nextDescPlain ? nextDescPlain + "\n" : ""}${artifactUrl}`;
      }
      if (figmaUrl && !nextDescPlain.includes(figmaUrl)) {
        nextDescPlain = `${nextDescPlain ? nextDescPlain + "\n" : ""}${figmaUrl}`;
      }

      const startStr = (task.startDate || "").trim();
      const dueStr = (task.dueDate || "").trim();

      const propertiesToUpdate: Record<string, any> = {
        "작업 이름": {
          title: [{ text: { content: String(task.title || "").trim() } }],
        },
        "우선순위": {
          select: { name: mapPortalPriorityToNotion(task.priority) },
        },
        "계획 시작일": {
          date: startStr ? { start: startStr } : null,
        },
        "계획 종료일": {
          date: dueStr ? { start: dueStr } : null,
        },
      };

      // 포털에서 담당자를 변경한 경우 유관부서 공동 담당자는 보존하면서 노션 담당자 동기화
      const trimmedAssigneeName = String(task.assigneeName || "").trim();
      if (trimmedAssigneeName) {
        const mappedNotionUserId = resolveNotionUserIdByName(trimmedAssigneeName, "");
        if (mappedNotionUserId) {
          const currentAssignees = Array.isArray(currentProps["담당자"]?.people)
            ? currentProps["담당자"].people
            : [];
          const alreadyHasTarget = currentAssignees.some(
            (u: any) => u?.id === mappedNotionUserId
          );
          if (!alreadyHasTarget) {
            const externalAssignees = currentAssignees
              .filter((u: any) => u?.id && !ALL_PORTAL_NOTION_USER_IDS.has(u.id))
              .map((u: any) => ({ id: u.id }));
            propertiesToUpdate["담당자"] = {
              people: [...externalAssignees, { id: mappedNotionUserId }],
            };
          }
        }
      }

      const currentProjectRelations = Array.isArray(currentProps["프로젝트"]?.relation)
        ? currentProps["프로젝트"].relation
        : [];
      if (currentProjectRelations.length === 0) {
        propertiesToUpdate["프로젝트"] = {
          relation: [{ id: DEFAULT_NOTION_PROJECT_ID }],
        };
      }

      if (task.track === "퍼블리싱") {
        propertiesToUpdate["· 요청 마감일"] = {
          date: startStr
            ? {
                start: startStr,
                end: dueStr && dueStr !== startStr ? dueStr : null,
              }
            : dueStr
            ? {
                start: dueStr,
                end: null,
              }
            : null,
        };
        if (task.category) {
          const currentSections = extractSectionNames(currentProps["Section"]);
          const preservedOtherSections = currentSections.filter(
            (s) => !s.includes("퍼블리싱 (기획전)") && !s.includes("퍼블리싱 (운영/개선)")
          );
          const targetPubSection =
            task.category === "기획전" ? "퍼블리싱 (기획전)" : "퍼블리싱 (운영/개선)";
          propertiesToUpdate["Section"] = {
            multi_select: [...preservedOtherSections, targetPubSection].map((name) => ({ name })),
          };
          propertiesToUpdate["기획전 여부"] = {
            checkbox: task.category === "기획전",
          };
        }
      }

      if (currentDescPlain !== nextDescPlain) {
        propertiesToUpdate["설명"] = {
          rich_text: nextDescPlain
            ? [{ text: { content: nextDescPlain.slice(0, 2000) } }]
            : [],
        };
      }

      if (currentStatusGroup !== targetPortalStatus) {
        propertiesToUpdate["상태"] = {
          status: { name: mapPortalStatusToNotionDefault(targetPortalStatus, task.track) },
        };
      }

      const updatedPage = await notionRequest(`/pages/${cleanPageId}`, "PATCH", {
        properties: propertiesToUpdate,
      });

      return new Response(
        JSON.stringify({
          success: true,
          action: "push_update",
          notionPageId: updatedPage.id,
          notionUrl: updatedPage.url,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // =========================================================================
    // ACTION 3: PUSH_CREATE (New Portal Task -> Notion POST /v1/pages)
    // =========================================================================
    if (action === "push_create") {
      const task = payload.task;
      if (!task || !task.title) {
        throw new Error("Missing 'task' or 'task.title' in push_create payload.");
      }

      const startStr = (task.startDate || "").trim();
      const dueStr = (task.dueDate || "").trim();
      const targetPortalStatus =
        task.status || computeTaskStatus(startStr, dueStr, null);

      const assigneeName = String(task.assigneeName || "").trim();
      const isPublishingTask =
        task.track === "퍼블리싱" || assigneeName === KIM_NAME;
      const isDesignTask =
        !isPublishingTask && (task.track === "디자인" || assigneeName === PARK_NAME);

      const targetNotionUserId = isPublishingTask
        ? KIM_NOTION_USER_ID
        : isDesignTask
        ? PARK_NOTION_USER_ID
        : assigneeName === KO_NAME
        ? KO_NOTION_USER_ID
        : CHOI_NOTION_USER_ID;

      const requesterNotionUserId = resolveNotionUserIdByName(
        task.createdBy,
        targetNotionUserId
      );

      let combinedDesc = String(task.description || "").trim();
      const artifactUrl = String(task.artifactUrl || "").trim();
      const figmaUrl = String(task.figmaUrl || "").trim();

      if (artifactUrl && !combinedDesc.includes(artifactUrl)) {
        combinedDesc = `${combinedDesc ? combinedDesc + "\n\n" : ""}${artifactUrl}`;
      }
      if (figmaUrl && !combinedDesc.includes(figmaUrl)) {
        combinedDesc = `${combinedDesc ? combinedDesc + "\n" : ""}${figmaUrl}`;
      }

      const newPageProps: Record<string, any> = {
        "작업 이름": {
          title: [{ text: { content: String(task.title).trim() } }],
        },
        "담당자": {
          people: [{ id: targetNotionUserId }],
        },
        "업무 요청자": {
          people: [{ id: requesterNotionUserId }],
        },
        "프로젝트": {
          relation: [{ id: DEFAULT_NOTION_PROJECT_ID }],
        },
        "우선순위": {
          select: { name: mapPortalPriorityToNotion(task.priority) },
        },
        "상태": {
          status: { name: mapPortalStatusToNotionDefault(targetPortalStatus, task.track) },
        },
        "기획전 여부": {
          checkbox: task.category === "기획전",
        },
        "계획 시작일": {
          date: startStr ? { start: startStr } : null,
        },
        "계획 종료일": {
          date: dueStr ? { start: dueStr } : null,
        },
      };

      if (isPublishingTask) {
        newPageProps["Section"] = {
          multi_select: [
            {
              name:
                task.category === "기획전"
                  ? "퍼블리싱 (기획전)"
                  : "퍼블리싱 (운영/개선)",
            },
          ],
        };
        if (startStr || dueStr) {
          newPageProps["· 요청 마감일"] = {
            date: startStr
              ? {
                  start: startStr,
                  end: dueStr && dueStr !== startStr ? dueStr : null,
                }
              : {
                  start: dueStr,
                  end: null,
                },
          };
        }
      }

      if (combinedDesc) {
        newPageProps["설명"] = {
          rich_text: [{ text: { content: combinedDesc.slice(0, 2000) } }],
        };
      }

      const createdPage = await notionRequest("/pages", "POST", {
        parent: { database_id: NOTION_DATABASE_ID },
        properties: newPageProps,
      });

      const notionUrl =
        createdPage.url ||
        `https://www.notion.so/${String(createdPage.id).replace(/-/g, "")}`;

      if (task.id) {
        await supabase
          .from("tasks")
          .update({ notion_url: notionUrl })
          .eq("id", task.id);
      }

      return new Response(
        JSON.stringify({
          success: true,
          action: "push_create",
          notionPageId: createdPage.id,
          notionUrl,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // =========================================================================
    // ACTION 4: PUSH_DELETE (Portal Task Delete -> Notion PATCH /v1/pages/:id { in_trash: true })
    // =========================================================================
    if (action === "push_delete") {
      const task = payload.task || {};
      const cleanPageId =
        extractCleanNotionPageId(task.notionUrl || payload.notionUrl) ||
        extractCleanNotionPageId(task.id || payload.taskId);

      if (!cleanPageId) {
        return new Response(
          JSON.stringify({
            success: false,
            skipped: true,
            message: "Not a Notion-linked task.",
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const currentPage = await notionRequest(`/pages/${cleanPageId}`, "GET");
      if (currentPage?.archived || currentPage?.in_trash) {
        return new Response(
          JSON.stringify({
            success: true,
            action: "push_delete",
            notionPageId: cleanPageId,
            alreadyTrashed: true,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const trashedPage = await notionRequest(`/pages/${cleanPageId}`, "PATCH", {
        in_trash: true,
        archived: true,
      });

      return new Response(
        JSON.stringify({
          success: true,
          action: "push_delete",
          notionPageId: trashedPage.id || cleanPageId,
          in_trash: Boolean(trashedPage.in_trash || trashedPage.archived),
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: false, message: `Unknown action: ${action}` }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("[notion-sync error]:", err);
    return new Response(
      JSON.stringify({
        success: false,
        error: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
