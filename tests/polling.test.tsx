/**
 * polling.test.tsx — 验收标准 3 + 衍生硬要求（30min 上限）
 * 离开页面后不再发起进度轮询请求；可见性切换；30 分钟上限。
 *
 * 3 个独立 it（unmount / visibility / 30min），确保 numTotalTests = 3。
 *
 * 策略：
 *  - vi.stubGlobal spy setInterval/clearInterval，手动触发回调
 *  - spy addEventListener 捕获 visibilitychange handler，直接调用
 *  - 避免 vi.useFakeTimers() 与 waitFor 冲突
 *  - 避免 dispatchEvent 在 jsdom 中不触发 visibilitychange 的问题
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProjectsPage from '@/pages/workbench/ip/projects';
import type { IPProject, ProjectListResponse } from '@/types/project';

// ─── Mock data ───

const processingProjects: IPProject[] = [
  {
    id: 'proj-0003-fake-uuid-3',
    title: 'AI 产品经理成长路径',
    column_type: '讲座',
    guests: ['孙七'],
    record_date: '2026-11-28',
    status: 'processing',
    progress: { current_step: '音频降噪', percent: 35 },
    auth_status: 'partial',
    sensitive_count: 1,
    review_status: 'pending',
    owner: '李编导',
    updated_at: '2026-12-07T08:00:00Z',
  },
];

// ─── Visibility mock ───

let mockVisibility = 'visible';

function setupVisibilityMock() {
  mockVisibility = 'visible';
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => mockVisibility,
  });
}

// ─── Event listener tracking ───
// 捕获 visibilitychange handler，直接调用，绕过 dispatchEvent 在 jsdom 中的问题

const visibilityHandlers: EventListener[] = [];
let addEventListenerSpy: ReturnType<typeof vi.spyOn>;
let removeEventListenerSpy: ReturnType<typeof vi.spyOn>;

function setupEventListenerTracking() {
  visibilityHandlers.length = 0;
  const origAdd = document.addEventListener.bind(document);
  const origRemove = document.removeEventListener.bind(document);

  addEventListenerSpy = vi.spyOn(document, 'addEventListener').mockImplementation(
    ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
      if (type === 'visibilitychange' && typeof listener === 'function') {
        visibilityHandlers.push(listener as EventListener);
      }
      return origAdd(type, listener, options);
    }) as typeof document.addEventListener,
  );

  removeEventListenerSpy = vi.spyOn(document, 'removeEventListener').mockImplementation(
    ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions) => {
      if (type === 'visibilitychange' && typeof listener === 'function') {
        const idx = visibilityHandlers.lastIndexOf(listener as EventListener);
        if (idx !== -1) visibilityHandlers.splice(idx, 1);
      }
      return origRemove(type, listener, options);
    }) as typeof document.removeEventListener,
  );
}

// ─── Fetch mock ───

let fetchCallCount = 0;
let pollCallCount = 0;

function mockFetchSetup() {
  fetchCallCount = 0;
  pollCallCount = 0;

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const urlStr = typeof input === 'string' ? input : input.toString();
      fetchCallCount++;

      if (urlStr.includes('ids=')) {
        pollCallCount++;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                id: 'proj-0003-fake-uuid-3',
                status: 'processing',
                progress: { current_step: '音频降噪', percent: 40 },
                updated_at: '2026-12-07T08:05:00Z',
              },
            ],
          }),
        } as Response;
      }

      const data: ProjectListResponse = {
        items: processingProjects,
        total: 1,
        page: 1,
        page_size: 20,
      };
      return {
        ok: true,
        status: 200,
        json: async () => data,
      } as Response;
    }),
  );
}

// ─── Interval spy ───

let setIntervalMock: ReturnType<typeof vi.fn>;
let clearIntervalMock: ReturnType<typeof vi.fn>;
const intervalCallbacks = new Map<unknown, () => void>();

function setupIntervalSpy() {
  intervalCallbacks.clear();

  setIntervalMock = vi.fn((cb: () => void, _ms?: number) => {
    const id = Symbol('interval');
    intervalCallbacks.set(id, cb);
    return id;
  });

  clearIntervalMock = vi.fn((id: unknown) => {
    intervalCallbacks.delete(id);
  });

  vi.stubGlobal('setInterval', setIntervalMock);
  vi.stubGlobal('clearInterval', clearIntervalMock);
}

/** 手动触发所有已注册的 interval 回调 */
async function triggerIntervals() {
  const callbacks = [...intervalCallbacks.values()];
  for (const cb of callbacks) {
    await act(async () => {
      await cb();
    });
  }
}

// ─── Render helper ───

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/workbench/ip/projects']}>
      <Routes>
        <Route path="/workbench/ip/projects" element={<ProjectsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

// ─── Setup / teardown ───

beforeEach(() => {
  mockFetchSetup();
  setupIntervalSpy();
  setupVisibilityMock();
  setupEventListenerTracking();
});

afterEach(() => {
  vi.unstubAllGlobals();
  addEventListenerSpy.mockRestore();
  removeEventListenerSpy.mockRestore();
  cleanup();
});

// ─── Tests ───

describe('Polling behavior', () => {
  it('stops polling after component unmount', async () => {
    const { unmount } = renderPage();

    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    expect(intervalCallbacks.size).toBeGreaterThan(0);

    await triggerIntervals();
    expect(pollCallCount).toBeGreaterThanOrEqual(1);

    const countAfterPoll = fetchCallCount;

    unmount();

    expect(clearIntervalMock).toHaveBeenCalled();
    expect(intervalCallbacks.size).toBe(0);

    await new Promise((r) => setTimeout(r, 50));
    expect(fetchCallCount).toBe(countAfterPoll);
  });

  it('stops polling on visibility hidden and resumes on visible', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    // 确认 visibilitychange handler 已注册
    expect(visibilityHandlers.length).toBeGreaterThan(0);

    const clearCallsBefore = clearIntervalMock.mock.calls.length;
    const setCallsBefore = setIntervalMock.mock.calls.length;

    // 模拟页面隐藏 — 直接调用 handler
    mockVisibility = 'hidden';
    visibilityHandlers.forEach((fn) => fn.call(document, new Event('visibilitychange')));

    // hidden 时 clearInterval 应被调用（停止轮询）
    expect(clearIntervalMock.mock.calls.length).toBeGreaterThan(clearCallsBefore);

    // 模拟页面恢复可见
    mockVisibility = 'visible';
    visibilityHandlers.forEach((fn) => fn.call(document, new Event('visibilitychange')));

    // visible 时 setInterval 应被调用（恢复轮询）
    expect(setIntervalMock.mock.calls.length).toBeGreaterThan(setCallsBefore);
  });

  it('stops polling after 30 minutes (180 polls) and shows timeout notice', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByTestId('table-wrapper')).toBeInTheDocument());

    expect(intervalCallbacks.size).toBeGreaterThan(0);

    for (let i = 0; i < 181; i++) {
      if (intervalCallbacks.size === 0) break;
      await triggerIntervals();
    }

    await waitFor(() => expect(screen.getByTestId('polling-timeout')).toBeInTheDocument());

    expect(intervalCallbacks.size).toBe(0);

    const countAtTimeout = fetchCallCount;

    await new Promise((r) => setTimeout(r, 50));
    expect(fetchCallCount).toBe(countAtTimeout);
  });
});
