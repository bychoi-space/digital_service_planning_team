import React from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { TaskStatus } from '../../types';
import { computeTaskStatusByDates, getTodayDateString } from '../../services/storage';

interface TaskScheduleFieldsProps {
  startDate: string;
  dueDate: string;
  status: TaskStatus;
  isViewer: boolean;
  onChange: (next: {
    startDate: string;
    dueDate: string;
    status: TaskStatus;
  }) => void;
}

const STATUS_OPTIONS: {
  key: 'backlog' | 'in_progress' | 'done';
  label: string;
  classKey: string;
}[] = [
  { key: 'backlog', label: '대기', classKey: 'status-backlog' },
  { key: 'in_progress', label: '진행중', classKey: 'status-in_progress' },
  { key: 'done', label: '완료', classKey: 'status-done' },
];

function normalizeModalTaskStatus(
  status?: TaskStatus | null
): 'backlog' | 'in_progress' | 'done' {
  if (status === 'done') return 'done';
  if (status === 'in_progress' || status === 'review') return 'in_progress';
  return 'backlog';
}

export const TaskScheduleFields: React.FC<TaskScheduleFieldsProps> = ({
  startDate,
  dueDate,
  status,
  isViewer,
  onChange,
}) => {
  const trimmedStart = (startDate || '').trim();
  const trimmedDue = (dueDate || '').trim();
  const isUndated = !trimmedStart && !trimmedDue;

  const resolvedStatus = normalizeModalTaskStatus(
    isUndated
      ? status
      : computeTaskStatusByDates(trimmedStart, trimmedDue, getTodayDateString(), status)
  );
  const statusCfg =
    STATUS_OPTIONS.find((item) => item.key === resolvedStatus) || STATUS_OPTIONS[0];

  const handleScheduleChange = (nextStart: string, nextDue: string) => {
    const cleanNextStart = (nextStart || '').trim();
    const cleanNextDue = (nextDue || '').trim();
    const hadAnyDate = Boolean(trimmedStart || trimmedDue);
    const hasNextAnyDate = Boolean(cleanNextStart || cleanNextDue);

    const nextStatus: TaskStatus = !hasNextAnyDate
      ? hadAnyDate
        ? 'backlog'
        : normalizeModalTaskStatus(status)
      : computeTaskStatusByDates(
          cleanNextStart,
          cleanNextDue,
          getTodayDateString(),
          status
        );

    onChange({
      startDate: cleanNextStart,
      dueDate: cleanNextDue,
      status: nextStatus,
    });
  };

  return (
    <div className="tasks-form-grid-3">
      <div className="form-group">
        <div className="tasks-date-label-row">
          <label className="form-label tasks-date-label">시작일</label>
          {!isViewer && trimmedStart && (
            <button
              type="button"
              onClick={() => handleScheduleChange('', trimmedDue)}
              className="tasks-date-clear-btn"
              title="시작일을 비움(미정)으로 변경"
              aria-label="시작일 비우기"
            >
              <X size={14} />
              <span>비우기</span>
            </button>
          )}
        </div>
        <input
          type="date"
          disabled={isViewer}
          value={startDate}
          onChange={(e) => handleScheduleChange(e.target.value, trimmedDue)}
          className={`form-input tasks-date-input ${!trimmedStart ? 'is-empty' : ''}`}
        />
      </div>

      <div className="form-group">
        <div className="tasks-date-label-row">
          <label className="form-label tasks-date-label">마감일</label>
          {!isViewer && trimmedDue && (
            <button
              type="button"
              onClick={() => handleScheduleChange(trimmedStart, '')}
              className="tasks-date-clear-btn"
              title="마감일을 비움(미정)으로 변경"
              aria-label="마감일 비우기"
            >
              <X size={14} />
              <span>비우기</span>
            </button>
          )}
        </div>
        <input
          type="date"
          disabled={isViewer}
          value={dueDate}
          onChange={(e) => handleScheduleChange(trimmedStart, e.target.value)}
          className={`form-input tasks-date-input ${!trimmedDue ? 'is-empty' : ''}`}
        />
      </div>

      <div className="form-group">
        <div className="tasks-date-label-row">
          <label className="form-label tasks-date-label">진행 상태</label>
        </div>
        {isUndated && !isViewer ? (
          <div className={`tasks-status-select-wrap ${statusCfg.classKey}`}>
            <span className={`tasks-status-dot ${statusCfg.classKey}`} />
            <select
              value={resolvedStatus}
              onChange={(e) =>
                onChange({
                  startDate: trimmedStart,
                  dueDate: trimmedDue,
                  status: e.target.value as TaskStatus,
                })
              }
              className={`tasks-status-select ${statusCfg.classKey}`}
              aria-label="진행 상태 선택"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="tasks-status-select-chevron" />
          </div>
        ) : (
          <div
            className={`tasks-auto-status-box ${statusCfg.classKey}`}
            aria-live="polite"
          >
            <span className="tasks-auto-status-main">
              <span className={`tasks-status-dot ${statusCfg.classKey}`} />
              <span>{statusCfg.label}</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
