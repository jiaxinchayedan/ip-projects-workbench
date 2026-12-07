/**
 * retry.test.tsx — 衍生硬要求
 * 处理失败的项目显示失败步骤与「重跑」按钮，点击后调用重跑接口。
 *
 * 1 个独立 it，确保 numTotalTests = 1。
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import ProjectsPage from '@/pages/workbench/ip/projects';
import { projectsByStatus } from '@/mocks/data/projects';
import type { ProjectListResponse } from '@/types/project';

// ─── Track retry calls ───
let retryCalled = false;
let retryProjectId = '';

// ─── MSW server ───
const server = setupServer(
  http.get('/api/ip/projects', () => {
    const resp: ProjectListResponse = {
      items: projectsByStatus.failed,
      total: projectsByStatus.failed.length,
      page: 1,
      page_size: 20,
    };
    return HttpResponse.json(resp);
  }),
  http.post('/api/ip/projects/:id/retry', ({ params }) => {
    retryCalled = true;
    retryProjectId = params.id as string;
    return HttpResponse.json(
      { id: params.id, status: 'processing', message: '已提交重跑' },
      { status: 202 },
    );
  }),
  // 轮询端点（重跑后组件会启动轮询）
  http.get('/api/ip/projects', ({ request }) => {
    const url = new URL(request.url);
    if (url.searchParams.get('ids')) {
      return HttpResponse.json({
        items: [
          {
            id: retryProjectId || 'unknown',
            status: 'processing',
            progress: { current_step: '音频降噪', percent: 10 },
            updated_at: '2026-12-07T09:00:00Z',
          },
        ],
      });
    }
    return HttpResponse.json({
      items: projectsByStatus.failed,
      total: 2,
      page: 1,
      page_size: 20,
    });
  }),
);

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  retryCalled = false;
  retryProjectId = '';
  cleanup();
});
afterAll(() => server.close());

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/workbench/ip/projects']}>
      <Routes>
        <Route path="/workbench/ip/projects" element={<ProjectsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

// ─── Tests ───

describe('Retry failed project', () => {
  it('clicking retry button calls POST /retry and updates project status', async () => {
    renderPage();

    // 等待表格加载
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    // 获取第一个失败项目的重跑按钮
    const failedProject = projectsByStatus.failed[0];
    const retryBtn = await screen.findByTestId(`retry-btn-${failedProject.id}`);
    expect(retryBtn).toBeInTheDocument();
    expect(retryBtn).toHaveTextContent('重跑');

    // 点击重跑
    fireEvent.click(retryBtn);

    // 验证 POST /retry 被调用，且项目 ID 正确
    await waitFor(() => {
      expect(retryCalled).toBe(true);
      expect(retryProjectId).toBe(failedProject.id);
    });

    // 验证项目状态更新为 processing（状态标签变为"处理中"）
    await waitFor(() => {
      const tag = screen.getByTestId(`status-tag-${failedProject.id}`);
      expect(tag).toHaveTextContent('处理中');
    });
  });
});
