import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

/**
 * MSW browser worker — 开发环境拦截 API 请求返回 mock 数据。
 * 在 main.tsx 中通过 enableMocking() 启动。
 */
export const worker = setupWorker(...handlers);
