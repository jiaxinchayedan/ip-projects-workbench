/**
 * IP 内容项目相关类型定义
 */

/** 项目状态（6 种） */
export type ProjectStatus =
  | 'draft'        // 草稿
  | 'processing'   // 处理中
  | 'transcoding'  // 转码中
  | 'reviewing'    // 审核中
  | 'failed'       // 处理失败
  | 'published';   // 已发布

/** 授权状态（3 种） */
export type AuthStatus = 'missing' | 'partial' | 'complete';

/** 栏目类型 */
export type ColumnType = '对谈' | '现场版' | '讲座';

/** 审核状态汇总 */
export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'not_required';

/** 处理进度 */
export interface JobProgress {
  current_step: string;
  percent: number;
  failed_step?: string;
}

/** IP 内容项目（列表行数据） */
export interface IPProject {
  id: string;
  title: string;
  column_type: ColumnType;
  guests: string[];
  record_date: string;
  status: ProjectStatus;
  progress: JobProgress;
  auth_status: AuthStatus;
  sensitive_count: number;
  review_status: ReviewStatus;
  owner: string;
  updated_at: string;
}

/** 列表查询参数（对应 URL 查询参数） */
export interface ProjectQuery {
  status?: ProjectStatus | '';
  column_type?: ColumnType | '';
  auth_status?: AuthStatus | '';
  owner?: string;
  keyword?: string;
  page?: number;
  page_size?: number;
}

/** 列表响应 */
export interface ProjectListResponse {
  items: IPProject[];
  total: number;
  page: number;
  page_size: number;
}

/** 状态标签配置 */
export const STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: '草稿',
  processing: '处理中',
  transcoding: '转码中',
  reviewing: '审核中',
  failed: '处理失败',
  published: '已发布',
};

/** 状态颜色映射（TDesign Tag theme） */
export const STATUS_THEMES: Record<ProjectStatus, string> = {
  draft: 'default',
  processing: 'primary',
  transcoding: 'primary',
  reviewing: 'warning',
  failed: 'danger',
  published: 'success',
};

/** 授权状态标签 */
export const AUTH_LABELS: Record<AuthStatus, string> = {
  missing: '未授权',
  partial: '部分授权',
  complete: '完全授权',
};

/** 授权状态颜色（CSS class 前缀） */
export const AUTH_COLORS: Record<AuthStatus, string> = {
  missing: 'auth-missing',
  partial: 'auth-partial',
  complete: 'auth-complete',
};

/** 审核状态标签 */
export const REVIEW_LABELS: Record<ReviewStatus, string> = {
  pending: '待审核',
  approved: '已通过',
  rejected: '已驳回',
  not_required: '免审',
};
