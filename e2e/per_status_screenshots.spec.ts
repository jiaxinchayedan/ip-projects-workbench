/**
 * per_status_screenshots.spec.ts — 验收标准 1 补强（critic 修复）
 * 为 6 种项目状态各截一张独立截图，满足「6 种项目状态的截图」交付要求。
 */
import { test, expect } from '@playwright/test';
import type { ProjectStatus } from '../src/types/project';

const STATUS_OPTIONS: { status: ProjectStatus; file: string }[] = [
  { status: 'draft', file: 'status-draft.png' },
  { status: 'processing', file: 'status-processing.png' },
  { status: 'transcoding', file: 'status-transcoding.png' },
  { status: 'reviewing', file: 'status-reviewing.png' },
  { status: 'failed', file: 'status-failed.png' },
  { status: 'published', file: 'status-published.png' },
];

test.describe('Per-status screenshots', () => {
  for (const { status, file } of STATUS_OPTIONS) {
    test(`screenshot for status: ${status}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      // 通过 URL 查询参数筛选该状态
      await page.goto(`/workbench/ip/projects?status=${status}`);
      await page.waitForSelector('[data-testid="table-wrapper"]', { timeout: 15000 });
      await page.waitForTimeout(800);

      // 确认表格里出现该状态标签
      await expect(page.locator('[data-testid^="status-tag-"]').first()).toContainText(
        { draft: '草稿', processing: '处理中', transcoding: '转码中', reviewing: '审核中', failed: '处理失败', published: '已发布' }[status],
      );

      await page.screenshot({
        path: `docs/screenshots/${file}`,
        fullPage: true,
      });
    });
  }
});
