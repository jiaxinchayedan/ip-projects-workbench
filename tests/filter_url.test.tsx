/**
 * filter_url.test.tsx — 验收标准 2
 * 筛选与搜索条件写入 URL 查询参数，刷新后保持。
 *
 * 2 个独立 it（set + persist），确保 numTotalTests = 2。
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useSearchParams } from 'react-router-dom';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import ProjectsPage from '@/pages/workbench/ip/projects';
import { seedProjects } from '@/mocks/data/projects';
import type { ProjectListResponse } from '@/types/project';

// ─── MSW server ───
const server = setupServer(
  http.get('/api/ip/projects', () => {
    const resp: ProjectListResponse = {
      items: seedProjects,
      total: seedProjects.length,
      page: 1,
      page_size: 20,
    };
    return HttpResponse.json(resp);
  }),
  http.post('/api/ip/projects/:id/retry', () => {
    return HttpResponse.json({ id: 'x', status: 'processing' }, { status: 202 });
  }),
);

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

// ─── Location probe ───
// 捕获当前 URL search params，用于断言筛选条件已写入 URL
let capturedSearch = '';

function LocationProbe() {
  const [sp] = useSearchParams();
  capturedSearch = sp.toString();
  return null;
}

function renderPage(initialUrl = '/workbench/ip/projects') {
  return render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <Routes>
        <Route
          path="/workbench/ip/projects"
          element={
            <>
              <LocationProbe />
              <ProjectsPage />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

// ─── Tests ───

describe('Filter URL persistence', () => {
  it('writes filter selection to URL query params', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    // 初始 URL 应无 status 参数
    expect(capturedSearch).not.toContain('status=');

    // 切换状态筛选为 failed
    const statusSelect = screen.getByTestId('filter-status') as HTMLSelectElement;
    fireEvent.change(statusSelect, { target: { value: 'failed' } });

    // URL 应包含 status=failed
    await waitFor(() => {
      expect(capturedSearch).toContain('status=failed');
    });

    // page 参数应被重置为 1
    expect(capturedSearch).toContain('page=1');
  });

  it('preserves filters from URL after remount (refresh simulation)', async () => {
    // 首次渲染，带 URL 参数
    const initialUrl = '/workbench/ip/projects?status=failed&keyword=元宇宙';
    const { unmount } = renderPage(initialUrl);
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    // 验证 select 反映了 URL 参数
    const statusSelect = screen.getByTestId('filter-status') as HTMLSelectElement;
    expect(statusSelect.value).toBe('failed');

    const keywordInput = screen.getByTestId('filter-keyword') as HTMLInputElement;
    expect(keywordInput.value).toBe('元宇宙');

    // 模拟刷新：卸载后用同一 URL 重新挂载
    unmount();
    cleanup();

    renderPage(initialUrl);
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    // 刷新后筛选条件保持
    const statusSelectAfter = screen.getByTestId('filter-status') as HTMLSelectElement;
    expect(statusSelectAfter.value).toBe('failed');

    const keywordInputAfter = screen.getByTestId('filter-keyword') as HTMLInputElement;
    expect(keywordInputAfter.value).toBe('元宇宙');
  });
});
