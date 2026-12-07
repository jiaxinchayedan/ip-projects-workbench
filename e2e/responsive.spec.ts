/**
 * responsive.spec.ts — 验收标准 4
 * 1440 与 1920 宽度下表格无溢出。
 *
 * 使用 Playwright 真实浏览器布局引擎（jsdom 无布局引擎，不可用）。
 */
import { test, expect } from '@playwright/test';

test.describe('Responsive table layout', () => {
  test('table has no horizontal overflow at 1440px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/workbench/ip/projects');

    // 等待表格加载
    await page.waitForSelector('[data-testid="table-wrapper"]', { timeout: 15000 });

    // 检查表格容器无横向溢出
    const overflow = await page.evaluate(() => {
      const table = document.querySelector('[data-testid="table-wrapper"]');
      if (!table) return null;
      return {
        scrollWidth: table.scrollWidth,
        clientWidth: table.clientWidth,
        overflow: table.scrollWidth > table.clientWidth,
      };
    });

    expect(overflow).not.toBeNull();
    expect(overflow!.overflow).toBe(false);
  });

  test('table has no horizontal overflow at 1920px viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/workbench/ip/projects');

    // 等待表格加载
    await page.waitForSelector('[data-testid="table-wrapper"]', { timeout: 15000 });

    // 检查表格容器无横向溢出
    const overflow = await page.evaluate(() => {
      const table = document.querySelector('[data-testid="table-wrapper"]');
      if (!table) return null;
      return {
        scrollWidth: table.scrollWidth,
        clientWidth: table.clientWidth,
        overflow: table.scrollWidth > table.clientWidth,
      };
    });

    expect(overflow).not.toBeNull();
    expect(overflow!.overflow).toBe(false);
  });
});
