import { http, HttpResponse, delay } from 'msw';
import type { IPProject, ProjectListResponse, ProjectStatus, AuthStatus, ColumnType } from '../types/project';
import { cloneSeed } from './data/projects';

/**
 * MSW mock handlers
 * 接口：
 *  1. GET /api/ip/projects           — 列表查询（筛选/搜索/分页）
 *  2. GET /api/ip/projects?ids=...   — 批量进度轮询
 *  3. POST /api/ip/projects/:id/retry — 重跑失败项目
 */

/** 运行时可变数据（每次 worker 启动重置） */
let runtimeProjects: IPProject[] = cloneSeed();

/** 按更新时间降序排序 */
function sortByUpdatedDesc(items: IPProject[]): IPProject[] {
  return [...items].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** 解析查询参数 */
function parseQuery(searchParams: URLSearchParams) {
  return {
    status: (searchParams.get('status') || '') as ProjectStatus | '',
    column_type: (searchParams.get('column_type') || '') as ColumnType | '',
    auth_status: (searchParams.get('auth_status') || '') as AuthStatus | '',
    owner: searchParams.get('owner') || '',
    keyword: searchParams.get('keyword') || '',
    page: parseInt(searchParams.get('page') || '1', 10),
    page_size: parseInt(searchParams.get('page_size') || '20', 10),
    ids: searchParams.get('ids') || '',
  };
}

/** 筛选 */
function filterProjects(items: IPProject[], q: ReturnType<typeof parseQuery>): IPProject[] {
  let result = items;

  if (q.status) {
    result = result.filter((p) => p.status === q.status);
  }
  if (q.column_type) {
    result = result.filter((p) => p.column_type === q.column_type);
  }
  if (q.auth_status) {
    result = result.filter((p) => p.auth_status === q.auth_status);
  }
  if (q.owner) {
    result = result.filter((p) => p.owner === q.owner);
  }
  if (q.keyword) {
    const kw = q.keyword.toLowerCase();
    result = result.filter(
      (p) =>
        p.title.toLowerCase().includes(kw) ||
        p.guests.some((g) => g.toLowerCase().includes(kw)),
    );
  }

  return result;
}

/** 分页 */
function paginate(items: IPProject[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

/** 模拟进度增长（轮询时 processing 项目的进度递增） */
function bumpProgress(p: IPProject): IPProject {
  if (p.status !== 'processing' && p.status !== 'transcoding') {
    return p;
  }
  const newPercent = Math.min(p.progress.percent + Math.floor(Math.random() * 8) + 2, 99);
  const steps = ['音频降噪', '视频剪辑', '字幕生成', '转码处理', '封面生成', '内容审核'];
  const currentStep =
    newPercent > 80 ? '内容审核' :
    newPercent > 60 ? '字幕生成' :
    newPercent > 40 ? '视频剪辑' :
    p.progress.current_step;
  return {
    ...p,
    progress: { ...p.progress, percent: newPercent, current_step: currentStep },
    updated_at: new Date().toISOString(),
  };
}

export const handlers = [
  // ─── 1. 列表查询 ───
  http.get('/api/ip/projects', async ({ request }) => {
    const url = new URL(request.url);
    const q = parseQuery(url.searchParams);

    // 如果带 ids 参数，走批量进度轮询逻辑
    if (q.ids) {
      const ids = q.ids.split(',').filter(Boolean);
      const updated = runtimeProjects.map((p) => {
        if (ids.includes(p.id) && (p.status === 'processing' || p.status === 'transcoding')) {
          return bumpProgress(p);
        }
        return p;
      });
      // 更新运行时数据
      runtimeProjects = updated;
      // 只返回请求的项目（精简字段）
      const result = updated
        .filter((p) => ids.includes(p.id))
        .map((p) => ({
          id: p.id,
          status: p.status,
          progress: p.progress,
          updated_at: p.updated_at,
        }));
      return HttpResponse.json({ items: result });
    }

    // 正常列表查询
    const filtered = filterProjects(runtimeProjects, q);
    const sorted = sortByUpdatedDesc(filtered);
    const pageItems = paginate(sorted, q.page, q.page_size);
    const response: ProjectListResponse = {
      items: pageItems,
      total: sorted.length,
      page: q.page,
      page_size: q.page_size,
    };
    return HttpResponse.json(response);
  }),

  // ─── 2. 单个项目详情 ───
  http.get('/api/ip/projects/:id', async ({ params }) => {
    const { id } = params;
    const project = runtimeProjects.find((p) => p.id === id);
    if (!project) {
      return HttpResponse.json({ error: 'not_found', message: '项目不存在' }, { status: 404 });
    }
    return HttpResponse.json(project);
  }),

  // ─── 3. 重跑失败项目 ───
  http.post('/api/ip/projects/:id/retry', async ({ params }) => {
    const { id } = params;
    const idx = runtimeProjects.findIndex((p) => p.id === id);
    if (idx === -1) {
      return HttpResponse.json({ error: 'not_found', message: '项目不存在' }, { status: 404 });
    }
    const project = runtimeProjects[idx];
    if (project.status !== 'failed') {
      return HttpResponse.json(
        { error: 'not_failed', message: '只有处理失败的项目可以重跑' },
        { status: 400 },
      );
    }
    // 更新为 processing
    runtimeProjects[idx] = {
      ...project,
      status: 'processing',
      progress: {
        current_step: '音频降噪',
        percent: 5,
      },
      updated_at: new Date().toISOString(),
    };
    // 返回 202 Accepted
    return HttpResponse.json(
      { id, status: 'processing', message: '已提交重跑' },
      { status: 202 },
    );
  }),
];

/** 重置运行时数据（测试用） */
export function resetMockData() {
  runtimeProjects = cloneSeed();
}

/** 获取运行时数据（测试用） */
export function getMockData(): IPProject[] {
  return runtimeProjects;
}
