/**
 * status_render.test.tsx — 验收标准 1
 * mock 数据覆盖 6 种项目状态，各状态标签与进度显示正确。
 *
 * 6 个独立 it（每状态 1 个），确保 numTotalTests = 6。
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';
import ProjectsPage from '@/pages/workbench/ip/projects';
import type { IPProject, ProjectListResponse, ProjectStatus } from '@/types/project';
import { STATUS_LABELS, STATUS_THEMES } from '@/types/project';
import { projectsByStatus } from '@/mocks/data/projects';

// ─── MSW server ───
const server = setupServer();

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

// ─── Helpers ───

function listResponse(projects: IPProject[]): ProjectListResponse {
  return { items: projects, total: projects.length, page: 1, page_size: 20 };
}

function mockSingleStatus(status: ProjectStatus) {
  const projects = projectsByStatus[status];
  server.use(
    http.get('/api/ip/projects', () => {
      return HttpResponse.json(listResponse(projects));
    }),
    http.get('/api/ip/projects/:id', () => {
      return HttpResponse.json(projects[0]);
    }),
    http.post('/api/ip/projects/:id/retry', () => {
      return HttpResponse.json({ id: 'x', status: 'processing' }, { status: 202 });
    }),
  );
}

function renderPage(initialUrl = '/workbench/ip/projects') {
  return render(
    <MemoryRouter initialEntries={[initialUrl]}>
      <Routes>
        <Route path="/workbench/ip/projects" element={<ProjectsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

// ─── Tests ───

describe('Status rendering — 6 statuses', () => {
  it('renders draft status label and progress', async () => {
    mockSingleStatus('draft');
    renderPage();
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    const p = projectsByStatus.draft[0];
    const tag = screen.getByTestId(`status-tag-${p.id}`);
    expect(tag).toHaveTextContent(STATUS_LABELS.draft);
    expect(tag.className).toContain(STATUS_THEMES.draft);

    const prog = screen.getByTestId(`progress-${p.id}`);
    expect(prog).toHaveTextContent(p.progress.current_step);
    expect(prog).toHaveTextContent(`${p.progress.percent}%`);
  });

  it('renders processing status label and progress', async () => {
    mockSingleStatus('processing');
    renderPage();
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    const p = projectsByStatus.processing[0];
    const tag = screen.getByTestId(`status-tag-${p.id}`);
    expect(tag).toHaveTextContent(STATUS_LABELS.processing);
    expect(tag.className).toContain(STATUS_THEMES.processing);

    const prog = screen.getByTestId(`progress-${p.id}`);
    expect(prog).toHaveTextContent(p.progress.current_step);
    expect(prog).toHaveTextContent(`${p.progress.percent}%`);
  });

  it('renders transcoding status label and progress', async () => {
    mockSingleStatus('transcoding');
    renderPage();
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    const p = projectsByStatus.transcoding[0];
    const tag = screen.getByTestId(`status-tag-${p.id}`);
    expect(tag).toHaveTextContent(STATUS_LABELS.transcoding);
    expect(tag.className).toContain(STATUS_THEMES.transcoding);

    const prog = screen.getByTestId(`progress-${p.id}`);
    expect(prog).toHaveTextContent(p.progress.current_step);
  });

  it('renders reviewing status label and progress', async () => {
    mockSingleStatus('reviewing');
    renderPage();
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    const p = projectsByStatus.reviewing[0];
    const tag = screen.getByTestId(`status-tag-${p.id}`);
    expect(tag).toHaveTextContent(STATUS_LABELS.reviewing);
    expect(tag.className).toContain(STATUS_THEMES.reviewing);

    const prog = screen.getByTestId(`progress-${p.id}`);
    expect(prog).toHaveTextContent(p.progress.current_step);
  });

  it('renders failed status with failed step label', async () => {
    mockSingleStatus('failed');
    renderPage();
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    const p = projectsByStatus.failed[0];
    const tag = screen.getByTestId(`status-tag-${p.id}`);
    expect(tag).toHaveTextContent(STATUS_LABELS.failed);
    expect(tag.className).toContain(STATUS_THEMES.failed);

    const prog = screen.getByTestId(`progress-${p.id}`);
    expect(prog).toHaveTextContent('失败步骤');
    expect(prog).toHaveTextContent(p.progress.failed_step || p.progress.current_step);
  });

  it('renders published status with 100% progress', async () => {
    mockSingleStatus('published');
    renderPage();
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    const p = projectsByStatus.published[0];
    const tag = screen.getByTestId(`status-tag-${p.id}`);
    expect(tag).toHaveTextContent(STATUS_LABELS.published);
    expect(tag.className).toContain(STATUS_THEMES.published);

    const prog = screen.getByTestId(`progress-${p.id}`);
    expect(prog).toHaveTextContent('100%');
  });
});
