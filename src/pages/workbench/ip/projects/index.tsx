/**
 * ProjectsPage — 个人 IP 内容项目列表页
 * 路由: /workbench/ip/projects
 *
 * 功能:
 *  - 表格(项目标题/栏目类型/嘉宾/录制日期/状态/处理进度/授权状态/敏感标记/审核状态/负责人/更新时间/操作)
 *  - 四维筛选(状态/栏目类型/授权状态/负责人) + 关键词搜索(标题/嘉宾)
 *  - URL 查询参数持久化(useSearchParams)，刷新保持
 *  - 每页 20 条，分页参数写 URL
 *  - 处理失败项目显示失败步骤 + 重跑按钮(POST /api/ip/projects/:id/retry)
 *  - 处理中项目每 10s 轮询进度(visibilitychange 收放 + 30min 上限)
 *  - 空态/加载失败状态
 *  - 1440/1920 宽度无溢出(弹性列宽 + 省略号)
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Table, Tag, Button, Loading } from 'tdesign-react';
import type { IPProject, ProjectListResponse, ProjectStatus } from '../../../../types/project';
import {
  STATUS_LABELS,
  STATUS_THEMES,
  AUTH_LABELS,
  AUTH_COLORS,
  REVIEW_LABELS,
} from '../../../../types/project';

// ─── 常量 ───

const POLL_INTERVAL_MS = 10_000; // 10 秒
const POLL_MAX_COUNT = 180; // 180 × 10s = 30 分钟
const PAGE_SIZE = 20;

const STATUS_OPTIONS: { label: string; value: string }[] = [
  { label: '全部状态', value: '' },
  { label: '草稿', value: 'draft' },
  { label: '处理中', value: 'processing' },
  { label: '转码中', value: 'transcoding' },
  { label: '审核中', value: 'reviewing' },
  { label: '处理失败', value: 'failed' },
  { label: '已发布', value: 'published' },
];

const COLUMN_TYPE_OPTIONS: { label: string; value: string }[] = [
  { label: '全部类型', value: '' },
  { label: '对谈', value: '对谈' },
  { label: '现场版', value: '现场版' },
  { label: '讲座', value: '讲座' },
];

const AUTH_STATUS_OPTIONS: { label: string; value: string }[] = [
  { label: '全部授权', value: '' },
  { label: '未授权', value: 'missing' },
  { label: '部分授权', value: 'partial' },
  { label: '完全授权', value: 'complete' },
];

const OWNER_OPTIONS: { label: string; value: string }[] = [
  { label: '全部负责人', value: '' },
  { label: '李编导', value: '李编导' },
  { label: '陈策划', value: '陈策划' },
  { label: '王剪辑', value: '王剪辑' },
];

// ─── 工具函数 ───

function formatDateTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

// ─── 进度单元格子组件 ───

function ProgressCell({ project }: { project: IPProject }) {
  if (project.status === 'failed') {
    return (
      <div className="progress-cell" data-testid={`progress-${project.id}`}>
        <span className="failed-step">失败步骤：{project.progress.failed_step || project.progress.current_step}</span>
        <span className="progress-percent">{project.progress.percent}%</span>
      </div>
    );
  }
  return (
    <div className="progress-cell" data-testid={`progress-${project.id}`}>
      <span className="progress-step">{project.progress.current_step}</span>
      <span className="progress-percent">{project.progress.percent}%</span>
      <div className="progress-bar-wrapper">
        <div
          className="progress-bar"
          style={{ width: `${project.progress.percent}%` }}
          role="progressbar"
          aria-valuenow={project.progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </div>
  );
}

// ─── 主组件 ───

export default function ProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // 从 URL 读取筛选/分页参数
  const statusFilter = searchParams.get('status') || '';
  const columnTypeFilter = searchParams.get('column_type') || '';
  const authStatusFilter = searchParams.get('auth_status') || '';
  const ownerFilter = searchParams.get('owner') || '';
  const keywordFilter = searchParams.get('keyword') || '';
  const currentPage = parseInt(searchParams.get('page') || '1', 10);

  // 数据状态
  const [projects, setProjects] = useState<IPProject[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pollingTimedOut, setPollingTimedOut] = useState(false);
  const [hasProcessingItems, setHasProcessingItems] = useState(false);

  // 轮询 ref
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollCountRef = useRef(0);
  const processingIdsRef = useRef<string[]>([]);

  // ─── 更新 URL 参数 ───
  const updateParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(searchParams);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      // 筛选变化时重置到第 1 页（page 自身变化除外）
      if (key !== 'page') {
        next.set('page', '1');
      }
      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams],
  );

  // ─── 拉取列表 ───
  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (columnTypeFilter) params.set('column_type', columnTypeFilter);
      if (authStatusFilter) params.set('auth_status', authStatusFilter);
      if (ownerFilter) params.set('owner', ownerFilter);
      if (keywordFilter) params.set('keyword', keywordFilter);
      params.set('page', String(currentPage));
      params.set('page_size', String(PAGE_SIZE));

      const res = await fetch(`/api/ip/projects?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: ProjectListResponse = await res.json();
      setProjects(data.items);
      setTotal(data.total);

      // 收集需要轮询的项目 ID
      const ids = data.items
        .filter((p) => p.status === 'processing' || p.status === 'transcoding')
        .map((p) => p.id);
      processingIdsRef.current = ids;
      setHasProcessingItems(ids.length > 0);
      if (ids.length > 0) {
        setPollingTimedOut(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '未知错误');
      setProjects([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, columnTypeFilter, authStatusFilter, ownerFilter, keywordFilter, currentPage]);

  // 筛选/分页变化时重新拉取
  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // ─── 轮询进度 ───
  const pollProgress = useCallback(async () => {
    const ids = processingIdsRef.current;
    if (ids.length === 0) return;

    pollCountRef.current += 1;
    if (pollCountRef.current > POLL_MAX_COUNT) {
      setPollingTimedOut(true);
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      return;
    }

    try {
      const res = await fetch(`/api/ip/projects?ids=${ids.join(',')}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.items && Array.isArray(data.items)) {
        setProjects((prev) =>
          prev.map((p) => {
            const updated = data.items.find((u: { id: string }) => u.id === p.id);
            return updated ? { ...p, ...updated } : p;
          }),
        );
      }
    } catch {
      // 轮询失败静默处理
    }
  }, []);

  // ─── 轮询生命周期（依赖 hasProcessingItems，不依赖 projects）───
  useEffect(() => {
    if (!hasProcessingItems || pollingTimedOut) {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      return;
    }

    // 重置计数
    pollCountRef.current = 0;

    // 页面可见时启动轮询
    if (document.visibilityState !== 'hidden') {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
      pollIntervalRef.current = setInterval(pollProgress, POLL_INTERVAL_MS);
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [hasProcessingItems, pollingTimedOut, pollProgress]);

  // ─── 页面可见性变化 ───
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        // 页面隐藏：清除轮询（计数保留，恢复后继续累计 30 分钟窗口）
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
      } else {
        // 页面恢复可见：如有处理中项目且未超时，恢复轮询
        // 计数守卫：仅在恢复启动时重置一次，避免 hidden→visible 抖动重置 30min 窗口
        if (hasProcessingItems && !pollIntervalRef.current && !pollingTimedOut) {
          pollCountRef.current = 0;
          pollIntervalRef.current = setInterval(pollProgress, POLL_INTERVAL_MS);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      // interval 的生命周期由 polling effect 管理，此处不清除
    };
  }, [hasProcessingItems, pollingTimedOut, pollProgress]);

  // ─── 重跑失败项目 ───
  const handleRetry = useCallback(async (projectId: string) => {
    try {
      const res = await fetch(`/api/ip/projects/${projectId}/retry`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      // 更新该项目状态为 processing
      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                status: 'processing' as ProjectStatus,
                progress: { current_step: '音频降噪', percent: 5 },
              }
            : p,
        ),
      );

      // 加入轮询列表
      if (!processingIdsRef.current.includes(projectId)) {
        processingIdsRef.current = [...processingIdsRef.current, projectId];
      }
      setHasProcessingItems(true);
      setPollingTimedOut(false);
    } catch {
      // 重跑失败，静默处理（真实环境可弹 toast）
    }
  }, []);

  // ─── 表格列定义 ───
  const columns = [
    {
      colKey: 'title',
      title: '项目标题',
      ellipsis: true,
      minWidth: 160,
    },
    {
      colKey: 'column_type',
      title: '栏目类型',
      width: 90,
    },
    {
      colKey: 'guests',
      title: '嘉宾',
      ellipsis: true,
      minWidth: 100,
      cell: ({ row }: { row: IPProject }) => row.guests.join('、'),
    },
    {
      colKey: 'record_date',
      title: '录制日期',
      width: 110,
    },
    {
      colKey: 'status',
      title: '状态',
      width: 100,
      cell: ({ row }: { row: IPProject }) => (
        <Tag
          theme={STATUS_THEMES[row.status] as 'default' | 'primary' | 'warning' | 'danger' | 'success'}
          data-testid={`status-tag-${row.id}`}
        >
          {STATUS_LABELS[row.status]}
        </Tag>
      ),
    },
    {
      colKey: 'progress',
      title: '处理进度',
      minWidth: 180,
      cell: ({ row }: { row: IPProject }) => <ProgressCell project={row} />,
    },
    {
      colKey: 'auth_status',
      title: '授权状态',
      width: 100,
      cell: ({ row }: { row: IPProject }) => (
        <Tag
          className={AUTH_COLORS[row.auth_status]}
          data-testid={`auth-tag-${row.id}`}
        >
          {AUTH_LABELS[row.auth_status]}
        </Tag>
      ),
    },
    {
      colKey: 'sensitive_count',
      title: '敏感标记',
      width: 90,
      cell: ({ row }: { row: IPProject }) => (
        <span
          className={row.sensitive_count > 0 ? 'sensitive-count--active' : ''}
          data-testid={`sensitive-${row.id}`}
        >
          {row.sensitive_count}
        </span>
      ),
    },
    {
      colKey: 'review_status',
      title: '审核状态',
      width: 90,
      cell: ({ row }: { row: IPProject }) => REVIEW_LABELS[row.review_status],
    },
    {
      colKey: 'owner',
      title: '负责人',
      width: 80,
    },
    {
      colKey: 'updated_at',
      title: '更新时间',
      width: 150,
      cell: ({ row }: { row: IPProject }) => formatDateTime(row.updated_at),
    },
    {
      colKey: 'operation',
      title: '操作',
      width: 80,
      cell: ({ row }: { row: IPProject }) =>
        row.status === 'failed' ? (
          <Button
            size="small"
            theme="primary"
            variant="outline"
            onClick={() => handleRetry(row.id)}
            data-testid={`retry-btn-${row.id}`}
          >
            重跑
          </Button>
        ) : null,
    },
  ];

  const totalPages = Math.ceil(total / PAGE_SIZE);

  // ─── 渲染 ───
  return (
    <div className="page-container">
      <div className="page-header">
        <h2>个人 IP 内容项目列表</h2>
      </div>

      {/* 筛选栏 */}
      <div className="filter-bar" data-testid="filter-bar">
        <select
          data-testid="filter-status"
          value={statusFilter}
          onChange={(e) => updateParam('status', e.target.value)}
          className="filter-select"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          data-testid="filter-column-type"
          value={columnTypeFilter}
          onChange={(e) => updateParam('column_type', e.target.value)}
          className="filter-select"
        >
          {COLUMN_TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          data-testid="filter-auth-status"
          value={authStatusFilter}
          onChange={(e) => updateParam('auth_status', e.target.value)}
          className="filter-select"
        >
          {AUTH_STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <select
          data-testid="filter-owner"
          value={ownerFilter}
          onChange={(e) => updateParam('owner', e.target.value)}
          className="filter-select"
        >
          {OWNER_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <input
          data-testid="filter-keyword"
          type="text"
          placeholder="搜索标题或嘉宾"
          value={keywordFilter}
          onChange={(e) => updateParam('keyword', e.target.value)}
          className="keyword-input"
        />
      </div>

      {/* 加载失败 */}
      {error && !loading && (
        <div className="error-state" data-testid="error-state">
          <p>加载失败：{error}</p>
          <Button theme="primary" onClick={() => fetchList()} style={{ marginTop: 12 }}>
            重试
          </Button>
        </div>
      )}

      {/* 空态 */}
      {!error && !loading && projects.length === 0 && (
        <div className="empty-state" data-testid="empty-state">
          <div className="empty-icon">📋</div>
          <p>暂无项目数据</p>
        </div>
      )}

      {/* 表格 */}
      {!error && projects.length > 0 && (
        <div className="td-table-wrapper" data-testid="table-wrapper">
          <Table
            data={projects}
            columns={columns}
            rowKey="id"
            loading={loading}
            tableLayout="auto"
            stripe
            hover
          />
        </div>
      )}

      {/* 加载中遮罩（首次加载且无数据时） */}
      {loading && projects.length === 0 && (
        <div className="loading-state" data-testid="loading-state">
          <Loading />
        </div>
      )}

      {/* 轮询超时提示 */}
      {pollingTimedOut && (
        <div className="polling-timeout-notice" data-testid="polling-timeout">
          进度轮询已达 30 分钟上限，请手动刷新页面获取最新进度
        </div>
      )}

      {/* 分页 */}
      {!error && total > PAGE_SIZE && (
        <div className="pagination-wrapper" data-testid="pagination">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => updateParam('page', String(currentPage - 1))}
          >
            上一页
          </button>
          <span className="page-info">
            第 {currentPage} 页 / 共 {totalPages} 页（共 {total} 条）
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => updateParam('page', String(currentPage + 1))}
          >
            下一页
          </button>
        </div>
      )}
    </div>
  );
}
