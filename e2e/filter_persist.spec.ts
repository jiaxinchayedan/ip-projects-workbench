/**
 * filter_persist.spec.ts — 验收标准 2 补强（审查 M1 修复）
 * 真实浏览器中设置筛选 → page.reload → 断言筛选条件从 URL 恢复。
 * 与 vitest 的 remount 用例互补：这里是真实浏览器 + 真实刷新。
 */
import { test, expect } from '@playwright/test';

test.describe('Filter URL persistence (real browser reload)', () => {
  test('filters survive a real page reload at 1440px', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/workbench/ip/projects');

    // 等待表格加载
    await page.waitForSelector('[data-testid="table-wrapper"]', { timeout: 15000 });

    // 设置筛选：状态 = failed
    await page.selectOption('[data-testid="filter-status"]', 'failed');

    // URL 应包含 status=failed
    await expect(page).toHaveURL(/status=failed/);

    // 真实刷新页面
    await page.reload();
    await page.waitForSelector('[data-testid="table-wrapper"]', { timeout: 15000 });

    // 刷新后筛选条件保持
    const statusSelect = page.locator('[data-testid="filter-status"]');
    await expect(statusSelect).toHaveValue('failed');

    // URL 仍包含 status=failed
    await expect(page).toHaveURL(/status=failed/);
  });

  test('keyword search survives a real page reload at 1440px', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/workbench/ip/projects');

    await page.waitForSelector('[data-testid="table-wrapper"]', { timeout: 15000 });

    // 输入关键词
    const keywordInput = page.locator('[data-testid="filter-keyword"]');
    await keywordInput.fill('元宇宙');

    // URL 应包含 keyword
    await expect(page).toHaveURL(/keyword=/);

    // 真实刷新
    await page.reload();
    await page.waitForSelector('[data-testid="table-wrapper"]', { timeout: 15000 });

    // 刷新后关键词保持
    await expect(page.locator('[data-testid="filter-keyword"]')).toHaveValue('元宇宙');
    await expect(page).toHaveURL(/keyword=/);
  });
});
