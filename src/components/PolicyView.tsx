import React, { useState, useMemo, useEffect } from 'react';
import type {
  User,
  PolicyDomain,
  PolicyRuleRow,
  SisunPolicyItem,
  TaskAttachment,
} from '../types';
import { PlanningStorageService, generateUniqueId } from '../services/storage';
import { preserveSidebarParamOnHash, stripHashQuery } from '../utils/hashUrl';
import { AttachmentField, AttachmentRowList } from './common/AttachmentField';
import {
  Package,
  Users,
  ShoppingBag,
  LayoutGrid,
  RefreshCcw,
  Search,
  Globe,
  MessageSquare,
  FileText,
  Plus,
  Edit2,
  Trash2,
  ChevronUp,
  ChevronDown,
  X,
} from 'lucide-react';

interface PolicyViewProps {
  currentUser: User;
  isViewer: boolean;
  onShowToast?: (msg: string, type: 'success' | 'error' | 'info') => void;
  pdfForceDomain?: PolicyDomain;
  isPdfExport?: boolean;
}

interface DomainMeta {
  key: PolicyDomain;
  label: string;
  codePrefix: string;
}

const DOMAIN_META_LIST: DomainMeta[] = [
  { key: 'product', label: '상품', codePrefix: 'POL-PRD' },
  { key: 'member', label: '회원', codePrefix: 'POL-MEM' },
  { key: 'order', label: '주문', codePrefix: 'POL-ORD' },
  { key: 'display', label: '전시', codePrefix: 'POL-DSP' },
  { key: 'claim', label: '클레임', codePrefix: 'POL-CLM' },
  { key: 'search', label: '검색', codePrefix: 'POL-SRC' },
  { key: 'common', label: '공통', codePrefix: 'POL-CMN' },
  { key: 'alimtalk', label: '알림톡', codePrefix: 'POL-ALT' },
];

const DOMAIN_MAP: Record<PolicyDomain, DomainMeta> = {
  product: DOMAIN_META_LIST[0],
  member: DOMAIN_META_LIST[1],
  order: DOMAIN_META_LIST[2],
  display: DOMAIN_META_LIST[3],
  claim: DOMAIN_META_LIST[4],
  search: DOMAIN_META_LIST[5],
  common: DOMAIN_META_LIST[6],
  alimtalk: DOMAIN_META_LIST[7],
};

function renderDomainIcon(domain: PolicyDomain, size = 16) {
  switch (domain) {
    case 'product':
      return <Package size={size} />;
    case 'member':
      return <Users size={size} />;
    case 'order':
      return <ShoppingBag size={size} />;
    case 'display':
      return <LayoutGrid size={size} />;
    case 'claim':
      return <RefreshCcw size={size} />;
    case 'search':
      return <Search size={size} />;
    case 'common':
      return <Globe size={size} />;
    case 'alimtalk':
      return <MessageSquare size={size} />;
  }
}

const VALID_POLICY_DOMAINS = new Set<PolicyDomain>([
  'product',
  'member',
  'order',
  'display',
  'claim',
  'search',
  'common',
  'alimtalk',
]);

function parsePolicyDomainFromHash(
  hash: string = typeof window !== 'undefined' ? window.location.hash : ''
): PolicyDomain {
  const clean = stripHashQuery(hash).toLowerCase();
  const match = clean.match(/^polic(?:y|ies)\/([a-z]+)$/);
  if (match && VALID_POLICY_DOMAINS.has(match[1] as PolicyDomain)) {
    return match[1] as PolicyDomain;
  }
  return 'product';
}

function matchesPolicySearch(item: SisunPolicyItem, q: string): boolean {
  if (!q) return true;
  if (
    item.title.toLowerCase().includes(q) ||
    item.code.toLowerCase().includes(q)
  ) {
    return true;
  }
  return (
    item.rules.some(
      (r) =>
        r.classification.toLowerCase().includes(q) ||
        r.ruleDetail.toLowerCase().includes(q) ||
        (r.exceptionNote || '').toLowerCase().includes(q)
    ) ||
    (item.attachments || []).some((att) => att.name.toLowerCase().includes(q))
  );
}

// 발송 조건 메타 라인('발송: ...')과 메시지 원문 본문이 함께 있는 경우 시각적으로 분리 렌더링
function renderPolicyRuleDetail(detail: string) {
  const trimmed = (detail || '').trim();
  if (trimmed.startsWith('발송:')) {
    const splitIdx = trimmed.indexOf('\n\n');
    if (splitIdx !== -1) {
      const dispatchLine = trimmed.slice(0, splitIdx).trim();
      const templateBody = trimmed.slice(splitIdx + 2).trim();
      return (
        <div className="policy-rule-template-stack">
          <div className="policy-rule-dispatch-meta">{dispatchLine}</div>
          <div className="policy-rule-template-box">{templateBody}</div>
        </div>
      );
    }
  }
  return detail;
}

export const PolicyView: React.FC<PolicyViewProps> = ({
  currentUser,
  isViewer,
  onShowToast,
  pdfForceDomain,
  isPdfExport = false,
}) => {
  const [items, setItems] = useState<SisunPolicyItem[]>(() =>
    PlanningStorageService.getPolicies()
  );
  const [activeDomain, setActiveDomain] = useState<PolicyDomain>(() =>
    isPdfExport && pdfForceDomain ? pdfForceDomain : parsePolicyDomainFromHash()
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isPdfExport) return;
    const handleHashSync = () => {
      const nextDomain = parsePolicyDomainFromHash(window.location.hash);
      setActiveDomain(nextDomain);
    };
    window.addEventListener('hashchange', handleHashSync);
    return () => window.removeEventListener('hashchange', handleHashSync);
  }, [isPdfExport]);

  // 등록/수정 모달 상태
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SisunPolicyItem | null>(null);

  // 폼 입력 상태
  const [formDomain, setFormDomain] = useState<PolicyDomain>('product');
  const [formCode, setFormCode] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formWorkspaceUrl, setFormWorkspaceUrl] = useState('');
  const [formRules, setFormRules] = useState<PolicyRuleRow[]>([]);
  const [formAttachments, setFormAttachments] = useState<TaskAttachment[]>([]);

  useEffect(() => {
    const handlePolicySynced = () => {
      setItems(PlanningStorageService.getPolicies());
    };
    window.addEventListener('ds-portal-policies-updated', handlePolicySynced);
    return () => {
      window.removeEventListener('ds-portal-policies-updated', handlePolicySynced);
    };
  }, []);

  const notify = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    if (onShowToast) {
      onShowToast(msg, type);
    }
  };

  // 도메인별 정책 건수 집계
  const domainCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const counts: Record<PolicyDomain, number> = {
      product: 0,
      member: 0,
      order: 0,
      display: 0,
      claim: 0,
      search: 0,
      common: 0,
      alimtalk: 0,
    };
    items.forEach((item) => {
      if (counts[item.domain] === undefined) return;
      if (matchesPolicySearch(item, q)) {
        counts[item.domain] += 1;
      }
    });
    return counts;
  }, [items, searchQuery]);

  // 현재 탭 + 검색어가 적용된 정책 리스트
  const visiblePolicies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter(
      (item) => item.domain === activeDomain && matchesPolicySearch(item, q)
    );
  }, [items, activeDomain, searchQuery]);

  // 도메인 탭 전환 핸들러 (URL 해시 동기화)
  const handleSelectDomainTab = (domain: PolicyDomain) => {
    setActiveDomain(domain);
    const targetHash = preserveSidebarParamOnHash(`#/policy/${domain}`);
    if (window.location.hash !== targetHash) {
      window.location.assign(targetHash);
    }
  };

  // 신규 정책 모달 열기
  const handleOpenCreateModal = () => {
    if (isViewer) return;
    const domainList = items.filter((i) => i.domain === activeDomain);
    const nextCode = `${DOMAIN_MAP[activeDomain].codePrefix}-${String(
      domainList.length + 1
    ).padStart(3, '0')}`;

    setEditingItem(null);
    setFormDomain(activeDomain);
    setFormCode(nextCode);
    setFormTitle('');
    setFormWorkspaceUrl('');
    setFormAttachments([]);
    setFormRules([
      {
        id: generateUniqueId('rule'),
        classification: '',
        ruleDetail: '',
        exceptionNote: '',
      },
    ]);
    setIsModalOpen(true);
  };

  // 기존 정책 수정 모달 열기
  const handleOpenEditModal = (item: SisunPolicyItem) => {
    if (isViewer) return;
    setEditingItem(item);
    setFormDomain(item.domain);
    setFormCode(item.code);
    setFormTitle(item.title);
    setFormWorkspaceUrl(item.workspaceUrl || '');
    setFormAttachments(Array.isArray(item.attachments) ? item.attachments : []);
    setFormRules(
      item.rules.length > 0
        ? item.rules.map((r) => ({ ...r }))
        : [
            {
              id: generateUniqueId('rule'),
              classification: '',
              ruleDetail: '',
              exceptionNote: '',
            },
          ]
    );
    setIsModalOpen(true);
  };

  // 첨부파일 업로드/삭제 시 상태 갱신 및 기존 정책 수정 중 즉시 반영
  const handleAttachmentsChange = (nextAttachments: TaskAttachment[]) => {
    setFormAttachments(nextAttachments);
    if (editingItem && !isViewer) {
      try {
        const updated = PlanningStorageService.updatePolicyItem(editingItem.id, {
          attachments: nextAttachments,
        });
        setEditingItem(updated);
        setItems(PlanningStorageService.getPolicies());
      } catch (err) {
        notify(
          err instanceof Error ? err.message : '첨부 파일 반영 중 오류가 발생했습니다.',
          'error'
        );
      }
    }
  };

  // 도메인 변경 시 신규 등록 모드면 정책 코드 프리픽스 자동 갱신
  const handleFormDomainChange = (nextDomain: PolicyDomain) => {
    setFormDomain(nextDomain);
    if (!editingItem) {
      const domainList = items.filter((i) => i.domain === nextDomain);
      setFormCode(
        `${DOMAIN_MAP[nextDomain].codePrefix}-${String(domainList.length + 1).padStart(
          3,
          '0'
        )}`
      );
    }
  };

  // 세부 규칙 행 추가/수정/삭제
  const handleAddRuleRow = () => {
    setFormRules((prev) => [
      ...prev,
      {
        id: generateUniqueId('rule'),
        classification: '',
        ruleDetail: '',
        exceptionNote: '',
      },
    ]);
  };

  const handleUpdateRuleRow = (
    ruleId: string,
    field: keyof Omit<PolicyRuleRow, 'id'>,
    value: string
  ) => {
    setFormRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, [field]: value } : r))
    );
  };

  const handleRemoveRuleRow = (ruleId: string) => {
    setFormRules((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.id !== ruleId);
    });
  };

  // 저장 처리
  const handleSavePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer) return;

    if (!formTitle.trim()) {
      notify('정책명을 입력해 주세요.', 'error');
      return;
    }

    const cleanedRules = formRules
      .map((r) => ({
        id: r.id || generateUniqueId('rule'),
        classification: r.classification.trim(),
        ruleDetail: r.ruleDetail.trim(),
        exceptionNote: r.exceptionNote?.trim() || undefined,
      }))
      .filter((r) => r.classification || r.ruleDetail);

    try {
      if (editingItem) {
        PlanningStorageService.updatePolicyItem(editingItem.id, {
          domain: formDomain,
          code: formCode.trim(),
          title: formTitle.trim(),
          subCategory: '',
          summary: '',
          description: '',
          rules: cleanedRules,
          attachments: formAttachments,
          workspaceUrl: formWorkspaceUrl.trim() || undefined,
        });
        notify(`정책 [${formTitle.trim()}] 항목이 수정되었습니다.`, 'success');
      } else {
        PlanningStorageService.createPolicyItem({
          domain: formDomain,
          code: formCode.trim(),
          title: formTitle.trim(),
          subCategory: '',
          summary: '',
          description: '',
          rules: cleanedRules,
          attachments: formAttachments,
          workspaceUrl: formWorkspaceUrl.trim() || undefined,
        });
        notify(`신규 정책 [${formTitle.trim()}] 항목이 등록되었습니다.`, 'success');
      }

      setItems(PlanningStorageService.getPolicies());
      setActiveDomain(formDomain);
      const targetHash = preserveSidebarParamOnHash(`#/policy/${formDomain}`);
      if (window.location.hash !== targetHash) {
        window.location.assign(targetHash);
      }
      setIsModalOpen(false);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : '정책 저장 중 오류가 발생했습니다.',
        'error'
      );
    }
  };

  // 삭제 처리
  const handleDeletePolicy = (item: SisunPolicyItem) => {
    if (isViewer) return;
    if (
      !window.confirm(
        `정말 [${item.code}] '${item.title}' 정책을 삭제하시겠습니까?`
      )
    ) {
      return;
    }

    try {
      PlanningStorageService.deletePolicyItem(item.id);
      setItems(PlanningStorageService.getPolicies());
      notify(`정책 [${item.title}] 항목이 삭제되었습니다.`, 'info');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : '삭제 중 오류가 발생했습니다.',
        'error'
      );
    }
  };

  // 순서 이동 처리
  const handleMovePolicy = (id: string, direction: 'up' | 'down') => {
    if (isViewer) return;
    try {
      const updated = PlanningStorageService.movePolicyItem(id, direction);
      setItems(updated);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : '순서 변경 중 오류가 발생했습니다.',
        'error'
      );
    }
  };

  const currentMeta = DOMAIN_MAP[activeDomain];
  const canReorder = !isViewer && !searchQuery.trim() && !isPdfExport;

  return (
    <div className="policy-view-container">
      {/* 1. 상단 도메인 탭 & 검색/등록 바 */}
      <div className="card policy-control-card">
        <div className="policy-top-tabs-row">
          <div
            className="policy-domain-tabs"
            role="tablist"
            aria-label="시선닷컴 도메인 탭"
          >
            {DOMAIN_META_LIST.map((dom) => (
              <button
                key={dom.key}
                type="button"
                role="tab"
                aria-selected={activeDomain === dom.key}
                className={`policy-domain-tab ${
                  activeDomain === dom.key ? 'active' : ''
                }`}
                onClick={() => handleSelectDomainTab(dom.key)}
              >
                {renderDomainIcon(dom.key, 16)}
                <span>{dom.label}</span>
                <span className="policy-domain-tab-count">
                  {domainCounts[dom.key]}
                </span>
              </button>
            ))}
          </div>

          {!isPdfExport && (
            <div className="policy-search-and-action">
              <div className="policy-search-input-wrap">
                <Search size={16} className="policy-search-icon" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="정책명 · 코드 · 기준 검색"
                  className="form-input policy-search-input"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="policy-search-clear-btn"
                    aria-label="검색어 지우기"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              {!isViewer && (
                <button
                  type="button"
                  onClick={handleOpenCreateModal}
                  className="btn btn-primary policy-add-main-btn"
                >
                  <Plus size={16} /> 정책 등록
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. 선택된 도메인 정책 목록 */}
      {visiblePolicies.length === 0 ? (
        <div className="card policy-empty-card">
          <p className="policy-empty-text">
            {searchQuery
              ? `'${currentMeta.label}' 도메인 내 '${searchQuery}' 검색 결과가 없습니다.`
              : `등록된 '${currentMeta.label}' 도메인 정책이 없습니다.`}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="btn btn-secondary"
            >
              검색 초기화
            </button>
          )}
        </div>
      ) : (
        <div className="policy-cards-list">
          {visiblePolicies.map((item, idx) => (
            <article key={item.id} className="card policy-item-card">
              <div className="policy-item-header">
                <div className="policy-item-title-row">
                  <span className="policy-code-badge">{item.code}</span>
                  <h3 className="policy-item-title">{item.title}</h3>
                </div>

                <div className="policy-item-header-right">
                  {item.workspaceUrl && (
                    <a
                      href={item.workspaceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="policy-link-btn is-workspace"
                      title="기획 워크스페이스 스토리보드 열기"
                    >
                      <FileText size={14} /> 연관 기획서
                    </a>
                  )}

                  {!isViewer && !isPdfExport && (
                    <div className="policy-item-admin-btns">
                      {canReorder && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleMovePolicy(item.id, 'up')}
                            disabled={idx === 0}
                            className="policy-icon-btn"
                            title="위로 이동"
                            aria-label="위로 이동"
                          >
                            <ChevronUp size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMovePolicy(item.id, 'down')}
                            disabled={idx === visiblePolicies.length - 1}
                            className="policy-icon-btn"
                            title="아래로 이동"
                            aria-label="아래로 이동"
                          >
                            <ChevronDown size={15} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(item)}
                        className="policy-icon-btn"
                        title="정책 수정"
                        aria-label="정책 수정"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePolicy(item)}
                        className="policy-icon-btn is-danger"
                        title="정책 삭제"
                        aria-label="정책 삭제"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {item.attachments && item.attachments.length > 0 && (
                <div className="policy-card-attachments-wrap">
                  <AttachmentRowList
                    attachments={item.attachments}
                    isViewer={true}
                    className="policy-card-attachments-list"
                  />
                </div>
              )}

              {item.rules && item.rules.length > 0 && (
                <div className="policy-rules-table-wrap">
                  <table className="policy-rules-table">
                    <thead>
                      <tr>
                        <th className="policy-col-class">구분</th>
                        <th className="policy-col-detail">상세 기준</th>
                        <th className="policy-col-note">예외 · 비고</th>
                      </tr>
                    </thead>
                    <tbody>
                      {item.rules.map((rule) => (
                        <tr key={rule.id}>
                          <td className="policy-td-class">
                            {rule.classification}
                          </td>
                          <td className="policy-td-detail">
                            {renderPolicyRuleDetail(rule.ruleDetail)}
                          </td>
                          <td className="policy-td-note">
                            {rule.exceptionNote || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* 3. 정책 등록 / 수정 모달 */}
      {isModalOpen && !isViewer && (
        <div
          className="modal-overlay"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="modal-box policy-modal-box"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title">
                {editingItem ? '정책 수정' : '정책 등록'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="tasks-modal-close-btn"
                aria-label="모달 닫기"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSavePolicy} className="tasks-modal-form">
              <div className="modal-body policy-modal-body">
                <div className="tasks-form-grid-3">
                  <div className="form-group">
                    <label className="form-label">도메인 분류 *</label>
                    <select
                      value={formDomain}
                      onChange={(e) =>
                        handleFormDomainChange(e.target.value as PolicyDomain)
                      }
                      className="form-select"
                    >
                      {DOMAIN_META_LIST.map((d) => (
                        <option key={d.key} value={d.key}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">정책 코드 *</label>
                    <input
                      type="text"
                      required
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value)}
                      placeholder="예: POL-PRD-004"
                      className="form-input"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">연관 기획서 URL (선택)</label>
                    <input
                      type="url"
                      value={formWorkspaceUrl}
                      onChange={(e) => setFormWorkspaceUrl(e.target.value)}
                      placeholder="https://bychoi-space.github.io/workspace/viewer.html?project=..."
                      className="form-input"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">정책명 *</label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="예: 반품 · 교환 기한 및 자동 구매확정"
                    className="form-input"
                  />
                </div>

                <AttachmentField
                  attachments={formAttachments}
                  isViewer={isViewer}
                  uploaderName={currentUser.name || '시스템'}
                  storageFolder="policies"
                  onAttachmentsChange={handleAttachmentsChange}
                  onShowToast={notify}
                />

                <div className="policy-rules-editor-section">
                  <div className="policy-rules-editor-header">
                    <label className="form-label">
                      세부 기준 표 ({formRules.length}개 행)
                    </label>
                    <button
                      type="button"
                      onClick={handleAddRuleRow}
                      className="btn btn-secondary policy-rule-add-btn"
                    >
                      <Plus size={14} /> 행 추가
                    </button>
                  </div>

                  <div className="policy-rules-editor-list">
                    {formRules.map((rule, rIdx) => (
                      <div key={rule.id} className="policy-rule-editor-row">
                        <div className="policy-rule-editor-num">#{rIdx + 1}</div>
                        <div className="policy-rule-editor-fields">
                          <input
                            type="text"
                            value={rule.classification}
                            onChange={(e) =>
                              handleUpdateRuleRow(
                                rule.id,
                                'classification',
                                e.target.value
                              )
                            }
                            placeholder="구분 (예: [결제완료] · [출고지정])"
                            className="form-input"
                          />
                          <textarea
                            rows={rule.ruleDetail.includes('\n\n') ? 6 : 2}
                            value={rule.ruleDetail}
                            onChange={(e) =>
                              handleUpdateRuleRow(
                                rule.id,
                                'ruleDetail',
                                e.target.value
                              )
                            }
                            placeholder="상세 기준"
                            className="form-textarea"
                          />
                          <input
                            type="text"
                            value={rule.exceptionNote || ''}
                            onChange={(e) =>
                              handleUpdateRuleRow(
                                rule.id,
                                'exceptionNote',
                                e.target.value
                              )
                            }
                            placeholder="예외 · 비고 (선택)"
                            className="form-input"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveRuleRow(rule.id)}
                          disabled={formRules.length <= 1}
                          className="policy-icon-btn is-danger"
                          title="행 삭제"
                          aria-label="행 삭제"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="btn btn-secondary"
                >
                  취소
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingItem ? '수정 저장' : '등록'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
