import React, { useState, useEffect, useMemo, useCallback } from 'react';
import type {
  DesignVoteFrameLink,
  DesignVoteImage,
  DesignVoteOption,
  DesignVotePoll,
  DesignVoteResponse,
  DesignVoteStatus,
  User,
} from '../types';
import {
  DesignVoteService,
  buildPublicVoteUrl,
  createDefaultAbOptions,
} from '../services/designVoteService';
import {
  Plus,
  Copy,
  Check,
  ExternalLink,
  Edit3,
  Trash2,
  Lock,
  Unlock,
  RefreshCw,
  Upload,
  Image as ImageIcon,
  Layers,
  X,
  Download,
  Loader2,
  ArrowUp,
  ArrowDown,
  Search,
} from 'lucide-react';

interface DesignVoteViewProps {
  currentUser: User;
  isViewer: boolean;
  onShowToast: (msg: string, type: 'success' | 'error' | 'info') => void;
}

interface PollFormState {
  id?: string;
  title: string;
  description: string;
  figmaOverviewUrl: string;
  status: DesignVoteStatus;
  dueDate: string;
  showLiveResults: boolean;
  options: DesignVoteOption[];
}

function formatDateTimeKst(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
}

function buildPastedDesignFilename(ext: string): string {
  const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
  return `시안_붙여넣기_${stamp}.${ext}`;
}

function parseDirectionLines(summary?: string): string[] {
  if (!summary) return [];
  return summary
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-•*·]\s*/, '').trim())
    .filter((line) => line.length > 0);
}

export const DesignVoteView: React.FC<DesignVoteViewProps> = ({
  currentUser,
  isViewer,
  onShowToast,
}) => {
  const [polls, setPolls] = useState<DesignVotePoll[]>([]);
  const [selectedPollId, setSelectedPollId] = useState<string>('');
  const [responses, setResponses] = useState<DesignVoteResponse[]>([]);
  const [isLoadingPolls, setIsLoadingPolls] = useState<boolean>(true);
  const [isLoadingResponses, setIsLoadingResponses] = useState<boolean>(false);
  const [copiedPollId, setCopiedPollId] = useState<string>('');

  // 응답 필터 상태
  const [filterOptionId, setFilterOptionId] = useState<string>('all');
  const [filterDepartment, setFilterDepartment] = useState<string>('all');
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  // 투표 생성/편집 모달 상태
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isSavingPoll, setIsSavingPoll] = useState<boolean>(false);
  const [uploadingOptionId, setUploadingOptionId] = useState<string>('');
  const [removedStoragePaths, setRemovedStoragePaths] = useState<string[]>([]);
  const [formState, setFormState] = useState<PollFormState>({
    title: '',
    description: '',
    figmaOverviewUrl: '',
    status: 'open',
    dueDate: '',
    showLiveResults: true,
    options: createDefaultAbOptions(),
  });

  const loadPolls = useCallback(async (preferredId?: string) => {
    await Promise.resolve();
    setIsLoadingPolls(true);
    try {
      const list = await DesignVoteService.listPolls();
      setPolls(list);
      setSelectedPollId((prev) => {
        if (preferredId && list.some((p) => p.id === preferredId)) {
          return preferredId;
        }
        if (prev && list.some((p) => p.id === prev)) {
          return prev;
        }
        return list[0]?.id || '';
      });
    } finally {
      setIsLoadingPolls(false);
    }
  }, []);

  const loadResponses = useCallback(async (pollId: string) => {
    await Promise.resolve();
    if (!pollId) {
      setResponses([]);
      return;
    }
    setIsLoadingResponses(true);
    try {
      const list = await DesignVoteService.listResponses(pollId);
      setResponses(list);
    } finally {
      setIsLoadingResponses(false);
    }
  }, []);

  const handleSelectPollTab = (pollId: string) => {
    setSelectedPollId(pollId);
    setFilterOptionId('all');
    setFilterDepartment('all');
    setSearchKeyword('');
  };

  useEffect(() => {
    let active = true;
    void DesignVoteService.listPolls().then((list) => {
      if (!active) return;
      setPolls(list);
      setSelectedPollId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev;
        return list[0]?.id || '';
      });
      setIsLoadingPolls(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedPollId) return undefined;
    void DesignVoteService.listResponses(selectedPollId).then((list) => {
      if (!active) return;
      setResponses(list);
      setIsLoadingResponses(false);
    });
    return () => {
      active = false;
    };
  }, [selectedPollId]);

  const selectedPoll = useMemo(
    () => polls.find((p) => p.id === selectedPollId) || null,
    [polls, selectedPollId]
  );

  const optionMap = useMemo(() => {
    const map: Record<string, DesignVoteOption> = {};
    selectedPoll?.options.forEach((opt) => {
      map[opt.id] = opt;
    });
    return map;
  }, [selectedPoll]);

  const tallyStats = useMemo(() => {
    const total = responses.length;
    const countByOption: Record<string, number> = {};
    responses.forEach((r) => {
      countByOption[r.optionId] = (countByOption[r.optionId] || 0) + 1;
    });
    return { total, countByOption };
  }, [responses]);

  const responseDepartments = useMemo(() => {
    const set = new Set<string>();
    responses.forEach((r) => {
      if (r.department) set.add(r.department);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ko'));
  }, [responses]);

  const filteredResponses = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return responses.filter((r) => {
      if (filterOptionId !== 'all' && r.optionId !== filterOptionId) return false;
      if (filterDepartment !== 'all' && r.department !== filterDepartment) return false;
      if (kw) {
        const hay = `${r.department} ${r.voterName} ${r.comment}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [responses, filterOptionId, filterDepartment, searchKeyword]);

  const handleCopyPublicUrl = async (pollId: string) => {
    const url = buildPublicVoteUrl(pollId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPollId(pollId);
      onShowToast('누구나 접속 가능한 공개 투표 링크가 복사되었습니다.', 'success');
      window.setTimeout(() => {
        setCopiedPollId((prev) => (prev === pollId ? '' : prev));
      }, 2200);
    } catch {
      window.prompt('아래 공개 투표 URL을 복사해 주세요.', url);
    }
  };

  const handleOpenCreateModal = () => {
    if (isViewer) return;
    setRemovedStoragePaths([]);
    setFormState({
      title: '',
      description: '',
      figmaOverviewUrl: '',
      status: 'open',
      dueDate: '',
      showLiveResults: true,
      options: createDefaultAbOptions(),
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (poll: DesignVotePoll) => {
    if (isViewer) return;
    setRemovedStoragePaths([]);
    setFormState({
      id: poll.id,
      title: poll.title,
      description: poll.description,
      figmaOverviewUrl: poll.figmaOverviewUrl || '',
      status: poll.status,
      dueDate: poll.dueDate || '',
      showLiveResults: poll.showLiveResults,
      options: poll.options.map((opt) => ({
        ...opt,
        frameLinks: opt.frameLinks.map((f) => ({ ...f })),
        images: opt.images.map((img) => ({ ...img })),
      })),
    });
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (poll: DesignVotePoll) => {
    if (isViewer) return;
    const nextStatus: DesignVoteStatus = poll.status === 'open' ? 'closed' : 'open';
    try {
      const updated = await DesignVoteService.updatePollStatus(
        poll.id,
        nextStatus,
        currentUser
      );
      setPolls((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      onShowToast(
        nextStatus === 'closed'
          ? '투표가 마감 처리되었습니다.'
          : '투표가 다시 진행중으로 열렸습니다.',
        'success'
      );
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : '상태 변경에 실패했습니다.',
        'error'
      );
    }
  };

  const handleDeletePoll = async (poll: DesignVotePoll) => {
    if (isViewer) return;
    const confirmed = window.confirm(
      `'${poll.title}' 투표와 수집된 모든 응답 데이터를 영구 삭제하시겠습니까?`
    );
    if (!confirmed) return;

    try {
      await DesignVoteService.deletePoll(poll, currentUser);
      onShowToast('디자인 시안 투표가 삭제되었습니다.', 'info');
      await loadPolls();
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : '투표 삭제에 실패했습니다.',
        'error'
      );
    }
  };

  const handleDeleteResponse = async (resp: DesignVoteResponse) => {
    if (isViewer) return;
    const confirmed = window.confirm(
      `${resp.department} ${resp.voterName}님의 투표 응답을 삭제하시겠습니까?`
    );
    if (!confirmed) return;

    try {
      await DesignVoteService.deleteResponse(resp.id, currentUser);
      setResponses((prev) => prev.filter((r) => r.id !== resp.id));
      onShowToast('선택한 응답이 삭제되었습니다.', 'info');
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : '응답 삭제에 실패했습니다.',
        'error'
      );
    }
  };

  const handleExportCsv = () => {
    if (!selectedPoll || responses.length === 0) {
      onShowToast('내보낼 투표 응답이 없습니다.', 'info');
      return;
    }
    const header = ['부서', '이름', '디자인 투표', '기타 의견', '투표 일시'];
    const rows = responses.map((r) => {
      const opt = optionMap[r.optionId];
      const choiceText = opt ? `${opt.badge} (${opt.title})` : r.optionId;
      return [
        r.department,
        r.voterName,
        choiceText,
        r.comment.replace(/\r?\n/g, ' '),
        formatDateTimeKst(r.updatedAt),
      ].map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`);
    });
    const csvContent =
      '\uFEFF' + [header.join(','), ...rows.map((row) => row.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedPoll.title.replace(/[\\/:*?"<>|]/g, '_')}_투표결과.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 모달 내 시안 옵션 편집 헬퍼
  const updateOptionField = <K extends keyof DesignVoteOption>(
    optionId: string,
    field: K,
    value: DesignVoteOption[K]
  ) => {
    setFormState((prev) => ({
      ...prev,
      options: prev.options.map((opt) =>
        opt.id === optionId ? { ...opt, [field]: value } : opt
      ),
    }));
  };

  const handleAddOption = () => {
    setFormState((prev) => {
      const nextIdx = prev.options.length;
      const letter = String.fromCharCode(65 + nextIdx);
      const newOpt: DesignVoteOption = {
        id: `option-${letter.toLowerCase()}-${Date.now().toString(36)}`,
        badge: `${letter}안`,
        title: `디자인 ${letter}안`,
        summary: '',
        figmaUrl: '',
        frameLinks: [],
        images: [],
      };
      return {
        ...prev,
        options: [...prev.options, newOpt],
      };
    });
  };

  const handleRemoveOption = (optionId: string) => {
    setFormState((prev) => {
      if (prev.options.length <= 2) return prev;
      const target = prev.options.find((o) => o.id === optionId);
      if (target) {
        const paths = target.images.map((i) => i.storagePath).filter(Boolean);
        if (paths.length > 0) {
          setRemovedStoragePaths((old) => [...old, ...paths]);
        }
      }
      return {
        ...prev,
        options: prev.options.filter((o) => o.id !== optionId),
      };
    });
  };

  const handleUploadFilesForOption = async (optionId: string, fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.size > 0);
    if (files.length === 0) return;

    setUploadingOptionId(optionId);
    try {
      const uploaded: DesignVoteImage[] = [];
      for (const file of files) {
        const img = await DesignVoteService.uploadOptionImage(file, currentUser.name);
        uploaded.push(img);
      }
      setFormState((prev) => ({
        ...prev,
        options: prev.options.map((opt) =>
          opt.id === optionId
            ? { ...opt, images: [...opt.images, ...uploaded] }
            : opt
        ),
      }));
      onShowToast(`시안 이미지 ${uploaded.length}건이 첨부되었습니다.`, 'success');
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : '이미지 업로드에 실패했습니다.',
        'error'
      );
    } finally {
      setUploadingOptionId('');
    }
  };

  const handlePasteImagesForOption = (
    optionId: string,
    e: React.ClipboardEvent<HTMLDivElement>
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          const ext = item.type.split('/')[1] || 'png';
            const namedFile = new File([blob], buildPastedDesignFilename(ext), {
              type: item.type,
            });
          imageFiles.push(namedFile);
        }
      }
    }
    if (imageFiles.length > 0) {
      e.preventDefault();
      void handleUploadFilesForOption(optionId, imageFiles);
    }
  };

  const handleMoveImage = (optionId: string, idx: number, dir: -1 | 1) => {
    setFormState((prev) => ({
      ...prev,
      options: prev.options.map((opt) => {
        if (opt.id !== optionId) return opt;
        const targetIdx = idx + dir;
        if (targetIdx < 0 || targetIdx >= opt.images.length) return opt;
        const nextImages = [...opt.images];
        const [moved] = nextImages.splice(idx, 1);
        nextImages.splice(targetIdx, 0, moved);
        return { ...opt, images: nextImages };
      }),
    }));
  };

  const handleRemoveImage = (optionId: string, imageId: string, storagePath: string) => {
    if (storagePath) {
      setRemovedStoragePaths((prev) => [...prev, storagePath]);
    }
    setFormState((prev) => ({
      ...prev,
      options: prev.options.map((opt) =>
        opt.id === optionId
          ? { ...opt, images: opt.images.filter((img) => img.id !== imageId) }
          : opt
      ),
    }));
  };

  const handleAddFrameLink = (optionId: string) => {
    setFormState((prev) => ({
      ...prev,
      options: prev.options.map((opt) => {
        if (opt.id !== optionId) return opt;
        const newFrame: DesignVoteFrameLink = {
          id: `frame-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          label: '',
          figmaUrl: '',
        };
        return { ...opt, frameLinks: [...opt.frameLinks, newFrame] };
      }),
    }));
  };

  const handleUpdateFrameLink = (
    optionId: string,
    frameId: string,
    field: 'label' | 'figmaUrl',
    value: string
  ) => {
    setFormState((prev) => ({
      ...prev,
      options: prev.options.map((opt) => {
        if (opt.id !== optionId) return opt;
        return {
          ...opt,
          frameLinks: opt.frameLinks.map((f) =>
            f.id === frameId ? { ...f, [field]: value } : f
          ),
        };
      }),
    }));
  };

  const handleRemoveFrameLink = (optionId: string, frameId: string) => {
    setFormState((prev) => ({
      ...prev,
      options: prev.options.map((opt) =>
        opt.id === optionId
          ? { ...opt, frameLinks: opt.frameLinks.filter((f) => f.id !== frameId) }
          : opt
      ),
    }));
  };

  const handleSavePollForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewer) return;

    setIsSavingPoll(true);
    try {
      const saved = await DesignVoteService.savePoll(formState, currentUser);
      for (const path of removedStoragePaths) {
        await DesignVoteService.removeOptionImageFromStorage(path);
      }
      setRemovedStoragePaths([]);
      setIsModalOpen(false);
      onShowToast(
        formState.id
          ? '디자인 시안 투표 설정이 저장되었습니다.'
          : '새 디자인 시안 투표가 생성되었습니다.',
        'success'
      );
      await loadPolls(saved.id);
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : '투표 저장에 실패했습니다.',
        'error'
      );
    } finally {
      setIsSavingPoll(false);
    }
  };

  return (
    <div className="dv-manage-container">
      {/* 상단 투표 선택 및 생성 바 */}
      <div className="dv-manage-header-card">
        <div className="dv-manage-header-top">
          <div className="dv-manage-intro">
            <h2 className="dv-manage-heading">공개 디자인 A/B 투표 운영 및 결과 집계</h2>
            <p className="dv-manage-sub">
              로그인 계정이 없는 사내 임직원 누구나 공개 링크로 접속해 Figma 인터랙티브 시안과 첨부 이미지를 비교하고 투표할 수 있습니다.
            </p>
          </div>

          {!isViewer && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleOpenCreateModal}
            >
              <Plus size={16} /> 새 디자인 투표 만들기
            </button>
          )}
        </div>

        {isLoadingPolls ? (
          <div className="dv-inline-loading">
            <Loader2 size={18} className="dv-spin" />
            <span>투표 목록을 불러오는 중...</span>
          </div>
        ) : polls.length === 0 ? (
          <div className="dv-empty-polls-box">
            <p>등록된 디자인 시안 투표가 없습니다.</p>
          </div>
        ) : (
          <div className="dv-poll-tabs-row">
            {polls.map((p) => {
              const active = p.id === selectedPollId;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`dv-poll-select-pill ${active ? 'is-active' : ''}`}
                  onClick={() => handleSelectPollTab(p.id)}
                >
                  <span
                    className={`dv-dot-indicator ${
                      p.status === 'open' ? 'is-open' : 'is-closed'
                    }`}
                  />
                  <span className="dv-poll-pill-title">{p.title}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 선택된 투표 상세 대시보드 */}
      {selectedPoll && (
        <>
          <section className="dv-active-poll-panel">
            <div className="dv-active-poll-top">
              <div className="dv-active-poll-info">
                <div className="dv-hero-meta-row">
                  <span
                    className={`dv-status-badge ${
                      selectedPoll.status === 'open' ? 'is-open' : 'is-closed'
                    }`}
                  >
                    {selectedPoll.status === 'open' ? '투표 진행중' : '투표 마감'}
                  </span>
                  {selectedPoll.dueDate && (
                    <span className="dv-due-text">마감 기한: {selectedPoll.dueDate}</span>
                  )}
                  <span className="dv-due-text">
                    등록/수정: {selectedPoll.updatedBy} ({formatDateTimeKst(selectedPoll.updatedAt)})
                  </span>
                </div>
                <h3 className="dv-active-poll-title">{selectedPoll.title}</h3>
                {selectedPoll.description && (
                  <p className="dv-active-poll-desc">{selectedPoll.description}</p>
                )}
              </div>

              <div className="dv-active-poll-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleCopyPublicUrl(selectedPoll.id)}
                >
                  {copiedPollId === selectedPoll.id ? (
                    <Check size={15} />
                  ) : (
                    <Copy size={15} />
                  )}
                  <span>
                    {copiedPollId === selectedPoll.id
                      ? '링크 복사 완료'
                      : '공개 투표 링크 복사'}
                  </span>
                </button>

                <a
                  href={`#/vote/${encodeURIComponent(selectedPoll.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <ExternalLink size={15} /> 공개 투표 화면 열기
                </a>

                {!isViewer && (
                  <>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleOpenEditModal(selectedPoll)}
                    >
                      <Edit3 size={15} /> 시안 · 문항 편집
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleToggleStatus(selectedPoll)}
                    >
                      {selectedPoll.status === 'open' ? (
                        <>
                          <Lock size={15} /> 투표 마감
                        </>
                      ) : (
                        <>
                          <Unlock size={15} /> 다시 열기
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary dv-danger-btn"
                      onClick={() => handleDeletePoll(selectedPoll)}
                    >
                      <Trash2 size={15} /> 삭제
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* 공개 링크 주소 박스 */}
            <div className="dv-share-url-bar">
              <span className="dv-share-url-label">외부 공유용 주소 (비로그인 접속 가능)</span>
              <code className="dv-share-url-code">
                {buildPublicVoteUrl(selectedPoll.id)}
              </code>
            </div>

            {/* 시안별 득표 현황 카드 그리드 */}
            <div className="dv-tally-cards-grid">
              {selectedPoll.options.map((opt) => {
                const count = tallyStats.countByOption[opt.id] || 0;
                const share =
                  tallyStats.total > 0
                    ? Math.round((count / tallyStats.total) * 100)
                    : 0;
                const maxCount = Math.max(
                  0,
                  ...selectedPoll.options.map(
                    (o) => tallyStats.countByOption[o.id] || 0
                  )
                );
                const isLeading = count > 0 && count === maxCount;
                const directionLines = parseDirectionLines(opt.summary);

                return (
                  <div
                    key={opt.id}
                    className={`dv-tally-summary-card ${isLeading ? 'is-leading' : ''}`}
                  >
                    <div className="dv-tally-card-head">
                      <div className="dv-option-heading-group">
                        <span
                          className={`dv-option-badge ${isLeading ? 'is-selected' : ''}`}
                        >
                          {opt.badge}
                        </span>
                        <strong className="dv-tally-card-title">{opt.title}</strong>
                      </div>
                      <div className="dv-tally-score-box">
                        <strong className="dv-tally-count">{count}표</strong>
                        <span className="dv-tally-pct">{share}%</span>
                      </div>
                    </div>

                    {directionLines.length > 0 && (
                      <ul className="dv-direction-list is-compact">
                        {directionLines.map((line, lineIdx) => (
                          <li key={`${opt.id}-mdir-${lineIdx}`} className="dv-direction-item">
                            <span className="dv-direction-dot" aria-hidden="true" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <svg
                      className="dv-bar-svg"
                      viewBox="0 0 100 10"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <rect className="dv-bar-track" x="0" y="0" width="100" height="10" rx="5" />
                      <rect
                        className={`dv-bar-fill ${isLeading ? 'is-selected' : ''}`}
                        x="0"
                        y="0"
                        width={share}
                        height="10"
                        rx="5"
                      />
                    </svg>

                    <div className="dv-tally-card-meta">
                      <span className="dv-meta-chip">
                        <ImageIcon size={14} /> 첨부 이미지 {opt.images.length}장
                      </span>
                      {opt.frameLinks.length > 0 && (
                        <span className="dv-meta-chip">
                          <Layers size={14} /> 세부 화면 노드 {opt.frameLinks.length}개
                        </span>
                      )}
                      {opt.figmaUrl && (
                        <a
                          href={opt.figmaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="dv-inline-figma-anchor"
                        >
                          <ExternalLink size={14} /> Figma 시안 열기
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 참여자별 응답 목록 테이블 */}
          <section className="dv-responses-panel">
            <div className="dv-responses-header">
              <div className="dv-responses-title-row">
                <h3 className="dv-section-heading">
                  참여자 응답 내역 ({filteredResponses.length} / 총 {responses.length}명)
                </h3>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void loadResponses(selectedPoll.id)}
                >
                  <RefreshCw size={14} /> 새로고침
                </button>
              </div>

              <div className="dv-responses-filters">
                <div className="dv-search-input-wrap">
                  <Search size={15} className="dv-search-icon" />
                  <input
                    type="text"
                    placeholder="부서, 이름, 의견 검색"
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    className="form-input dv-search-input"
                  />
                </div>

                <select
                  value={filterOptionId}
                  onChange={(e) => setFilterOptionId(e.target.value)}
                  className="form-select dv-filter-select"
                >
                  <option value="all">전체 시안</option>
                  {selectedPoll.options.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.badge} ({opt.title})
                    </option>
                  ))}
                </select>

                <select
                  value={filterDepartment}
                  onChange={(e) => setFilterDepartment(e.target.value)}
                  className="form-select dv-filter-select"
                >
                  <option value="all">전체 부서</option>
                  {responseDepartments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleExportCsv}
                >
                  <Download size={15} /> CSV 다운로드
                </button>
              </div>
            </div>

            {isLoadingResponses ? (
              <div className="dv-inline-loading">
                <Loader2 size={18} className="dv-spin" />
                <span>응답 데이터를 불러오는 중...</span>
              </div>
            ) : filteredResponses.length === 0 ? (
              <div className="dv-empty-responses">
                <p>
                  {responses.length === 0
                    ? '아직 제출된 투표 응답이 없습니다. 공개 투표 링크를 공유해 의견을 수집해 보세요.'
                    : '검색 조건에 일치하는 응답이 없습니다.'}
                </p>
              </div>
            ) : (
              <div className="dv-table-scroll">
                <table className="dv-responses-table">
                  <thead>
                    <tr>
                      <th>부서</th>
                      <th>이름</th>
                      <th>디자인 투표</th>
                      <th>기타 의견</th>
                      <th>참여 일시</th>
                      {!isViewer && <th>관리</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredResponses.map((resp) => {
                      const opt = optionMap[resp.optionId];
                      return (
                        <tr key={resp.id}>
                          <td className="dv-td-dept">{resp.department}</td>
                          <td className="dv-td-name">
                            <strong>{resp.voterName}</strong>
                          </td>
                          <td className="dv-td-choice">
                            <span className="dv-choice-pill">
                              {opt ? opt.badge : resp.optionId}
                            </span>
                          </td>
                          <td className="dv-td-comment">
                            {resp.comment ? resp.comment : <span className="dv-muted-dash">-</span>}
                          </td>
                          <td className="dv-td-date">
                            {formatDateTimeKst(resp.updatedAt)}
                          </td>
                          {!isViewer && (
                            <td className="dv-td-action">
                              <button
                                type="button"
                                className="dv-row-del-btn"
                                onClick={() => void handleDeleteResponse(resp)}
                                title="응답 삭제"
                              >
                                <Trash2 size={15} />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* 투표 생성 / 편집 모달 */}
      {isModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => !isSavingPoll && setIsModalOpen(false)}
        >
          <div
            className="modal-box dv-editor-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 className="modal-title">
                {formState.id ? '디자인 시안 투표 편집' : '새 디자인 시안 투표 만들기'}
              </h3>
              <button
                type="button"
                className="tasks-modal-close-btn"
                onClick={() => setIsModalOpen(false)}
                disabled={isSavingPoll}
                aria-label="닫기"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSavePollForm} className="tasks-modal-form">
              <div className="modal-body dv-editor-modal-body">
                <div className="form-group">
                  <label className="form-label">투표 제목 *</label>
                  <input
                    type="text"
                    required
                    placeholder="예: 시선닷컴 04. 주문 (장바구니 · 주문서 · 주문완료) 디자인 A/B안 투표"
                    value={formState.title}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">투표 안내 설명</label>
                  <textarea
                    rows={2}
                    placeholder="참여자에게 안내할 비교 포인트나 배경 설명을 입력해 주세요."
                    value={formState.description}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="form-textarea"
                  />
                </div>

                <div className="dv-form-grid-3">
                  <div className="form-group">
                    <label className="form-label">진행 상태</label>
                    <select
                      value={formState.status}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          status: e.target.value as DesignVoteStatus,
                        }))
                      }
                      className="form-select"
                    >
                      <option value="open">투표 진행중</option>
                      <option value="closed">투표 마감</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">마감 기한 (선택)</label>
                    <input
                      type="date"
                      value={formState.dueDate}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, dueDate: e.target.value }))
                      }
                      className="form-input"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">투표 후 실시간 득표 공개</label>
                    <select
                      value={formState.showLiveResults ? 'yes' : 'no'}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          showLiveResults: e.target.value === 'yes',
                        }))
                      }
                      className="form-select"
                    >
                      <option value="yes">참여 완료 후 득표 현황 표시</option>
                      <option value="no">비공개 (포털 관리 화면에서만 확인)</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">전체 Figma 파일 대표 링크 (선택)</label>
                  <input
                    type="url"
                    placeholder="https://www.figma.com/design/..."
                    value={formState.figmaOverviewUrl}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        figmaOverviewUrl: e.target.value,
                      }))
                    }
                    className="form-input"
                  />
                </div>

                {/* 시안 옵션 (A안 / B안 ...) 설정 영역 */}
                <div className="dv-options-editor-section">
                  <div className="dv-options-editor-header">
                    <h4 className="dv-options-editor-title">비교 디자인 시안 구성</h4>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={handleAddOption}
                    >
                      <Plus size={15} /> 시안 항목 추가
                    </button>
                  </div>

                  <div className="dv-options-editor-list">
                    {formState.options.map((opt) => (
                      <div
                        key={opt.id}
                        className="dv-option-edit-card"
                        onPaste={(e) => handlePasteImagesForOption(opt.id, e)}
                      >
                        <div className="dv-option-edit-top">
                          <span className="dv-option-badge is-selected">{opt.badge}</span>
                          {formState.options.length > 2 && (
                            <button
                              type="button"
                              className="dv-row-del-btn"
                              onClick={() => handleRemoveOption(opt.id)}
                            >
                              <Trash2 size={15} /> 항목 삭제
                            </button>
                          )}
                        </div>

                        <div className="dv-form-grid-2">
                          <div className="form-group">
                            <label className="form-label">구분 배지명 *</label>
                            <input
                              type="text"
                              required
                              placeholder="예: A안"
                              value={opt.badge}
                              onChange={(e) =>
                                updateOptionField(opt.id, 'badge', e.target.value)
                              }
                              className="form-input"
                            />
                          </div>

                          <div className="form-group">
                            <label className="form-label">시안 명칭 *</label>
                            <input
                              type="text"
                              required
                              placeholder="예: 주문 플로우 디자인 A안"
                              value={opt.title}
                              onChange={(e) =>
                                updateOptionField(opt.id, 'title', e.target.value)
                              }
                              className="form-input"
                            />
                          </div>
                        </div>

                        <div className="form-group">
                          <label className="form-label">
                            시안 방향성 요약 (선택 — 줄바꿈 시 항목별 불릿으로 표시)
                          </label>
                          <textarea
                            rows={3}
                            placeholder={'- 구분선을 활용해 정보 영역을 구분하는 스타일\n- 상품정보와 금액·혜택 정보를 각각 그룹핑하여 구성'}
                            value={opt.summary}
                            onChange={(e) =>
                              updateOptionField(opt.id, 'summary', e.target.value)
                            }
                            className="form-textarea"
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">
                            Figma 시안 URL (인터랙티브 임베드 및 원본 연결)
                          </label>
                          <input
                            type="url"
                            placeholder="https://www.figma.com/design/...?node-id=..."
                            value={opt.figmaUrl}
                            onChange={(e) =>
                              updateOptionField(opt.id, 'figmaUrl', e.target.value)
                            }
                            className="form-input"
                          />
                        </div>

                        {/* 세부 화면별 Figma 프레임 노드 링크 */}
                        <div className="dv-subframes-editor">
                          <div className="dv-subframes-editor-head">
                            <span className="form-label">
                              세부 화면별 Figma 노드 탭 ({opt.frameLinks.length})
                            </span>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => handleAddFrameLink(opt.id)}
                            >
                              <Plus size={14} /> 화면 탭 추가
                            </button>
                          </div>

                          {opt.frameLinks.length > 0 && (
                            <div className="dv-subframes-rows">
                              {opt.frameLinks.map((frame) => (
                                <div key={frame.id} className="dv-subframe-edit-row">
                                  <input
                                    type="text"
                                    placeholder="화면명 (예: PC 장바구니)"
                                    value={frame.label}
                                    onChange={(e) =>
                                      handleUpdateFrameLink(
                                        opt.id,
                                        frame.id,
                                        'label',
                                        e.target.value
                                      )
                                    }
                                    className="form-input dv-subframe-label-input"
                                  />
                                  <input
                                    type="url"
                                    placeholder="Figma 프레임 URL (node-id 포함)"
                                    value={frame.figmaUrl}
                                    onChange={(e) =>
                                      handleUpdateFrameLink(
                                        opt.id,
                                        frame.id,
                                        'figmaUrl',
                                        e.target.value
                                      )
                                    }
                                    className="form-input"
                                  />
                                  <button
                                    type="button"
                                    className="dv-row-del-btn"
                                    onClick={() =>
                                      handleRemoveFrameLink(opt.id, frame.id)
                                    }
                                    title="화면 탭 삭제"
                                  >
                                    <X size={16} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* 시안 이미지 파일 첨부 (다중 업로드 & 클립보드 Ctrl+V 붙여넣기 지원) */}
                        <div className="dv-image-upload-zone">
                          <div className="dv-image-upload-head">
                            <div>
                              <strong className="dv-upload-title">
                                시안 이미지 첨부 ({opt.images.length}장)
                              </strong>
                              <p className="dv-upload-hint">
                                PNG · JPG · WebP 파일 다중 선택 또는 이 카드 영역에서 클립보드 이미지(Ctrl+V)를 바로 붙여넣을 수 있습니다.
                              </p>
                            </div>
                            <label className="btn btn-secondary dv-upload-btn-label">
                              {uploadingOptionId === opt.id ? (
                                <>
                                  <Loader2 size={15} className="dv-spin" />
                                  <span>업로드 중...</span>
                                </>
                              ) : (
                                <>
                                  <Upload size={15} />
                                  <span>이미지 파일 선택</span>
                                </>
                              )}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                                multiple
                                disabled={uploadingOptionId === opt.id}
                                onChange={(e) => {
                                  if (e.target.files) {
                                    void handleUploadFilesForOption(
                                      opt.id,
                                      e.target.files
                                    );
                                    e.target.value = '';
                                  }
                                }}
                                className="dv-hidden-file-input"
                              />
                            </label>
                          </div>

                          {opt.images.length > 0 && (
                            <div className="dv-uploaded-images-list">
                              {opt.images.map((img, idx) => (
                                <div key={img.id} className="dv-uploaded-img-row">
                                  <img
                                    src={img.url}
                                    alt={img.label}
                                    className="dv-uploaded-thumb"
                                  />
                                  <input
                                    type="text"
                                    value={img.label}
                                    placeholder="화면 표시명 (예: PC 장바구니)"
                                    onChange={(e) => {
                                      const nextLabel = e.target.value;
                                      setFormState((prev) => ({
                                        ...prev,
                                        options: prev.options.map((o) =>
                                          o.id === opt.id
                                            ? {
                                                ...o,
                                                images: o.images.map((item) =>
                                                  item.id === img.id
                                                    ? { ...item, label: nextLabel }
                                                    : item
                                                ),
                                              }
                                            : o
                                        ),
                                      }));
                                    }}
                                    className="form-input"
                                  />
                                  <div className="dv-uploaded-row-btns">
                                    <button
                                      type="button"
                                      className="dv-order-btn"
                                      disabled={idx === 0}
                                      onClick={() => handleMoveImage(opt.id, idx, -1)}
                                      title="위로 이동"
                                    >
                                      <ArrowUp size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      className="dv-order-btn"
                                      disabled={idx === opt.images.length - 1}
                                      onClick={() => handleMoveImage(opt.id, idx, 1)}
                                      title="아래로 이동"
                                    >
                                      <ArrowDown size={15} />
                                    </button>
                                    <button
                                      type="button"
                                      className="dv-row-del-btn"
                                      onClick={() =>
                                        handleRemoveImage(
                                          opt.id,
                                          img.id,
                                          img.storagePath
                                        )
                                      }
                                      title="이미지 삭제"
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={isSavingPoll}
                  onClick={() => setIsModalOpen(false)}
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSavingPoll || Boolean(uploadingOptionId)}
                >
                  {isSavingPoll ? (
                    <>
                      <Loader2 size={15} className="dv-spin" />
                      <span>저장 중...</span>
                    </>
                  ) : (
                    <span>투표 저장</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
