import type { IPProject, ProjectStatus, AuthStatus, ColumnType, ReviewStatus, JobProgress } from '../../types/project';

/**
 * 12 条虚构 seed 数据，覆盖 6 种项目状态各 2 条。
 * 全部为虚构数据，不含任何真实个人信息或企业信息。
 */

/** 生成 UUID（虚构） */
function uid(prefix: string, n: number): string {
  return `${prefix}-${String(n).padStart(4, '0')}-fake-uuid-${n}`;
}

/** 构造进度 */
function prog(step: string, percent: number, failedStep?: string): JobProgress {
  return { current_step: step, percent, failed_step: failedStep };
}

/** 标准时间戳（虚构，2026 年） */
function ts(month: number, day: number, hour = 10, min = 0): string {
  return `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:00Z`;
}

// ─── 6 种状态各 2 条 ───

// 1. draft（草稿）×2
const draft1: IPProject = {
  id: uid('proj', 1),
  title: '张三的创业故事（草稿）',
  column_type: '对谈',
  guests: ['张三'],
  record_date: '2026-11-20',
  status: 'draft',
  progress: prog('待录制', 0),
  auth_status: 'missing',
  sensitive_count: 0,
  review_status: 'not_required',
  owner: '李编导',
  updated_at: ts(11, 25, 14, 30),
};

const draft2: IPProject = {
  id: uid('proj', 2),
  title: '行业峰会圆桌（待启动）',
  column_type: '现场版',
  guests: ['王五', '赵六'],
  record_date: '2026-12-05',
  status: 'draft',
  progress: prog('待录制', 0),
  auth_status: 'missing',
  sensitive_count: 0,
  review_status: 'not_required',
  owner: '陈策划',
  updated_at: ts(12, 1, 9, 15),
};

// 2. processing（处理中）×2 — 轮询演示用
const processing1: IPProject = {
  id: uid('proj', 3),
  title: 'AI 产品经理成长路径',
  column_type: '讲座',
  guests: ['孙七'],
  record_date: '2026-11-28',
  status: 'processing',
  progress: prog('音频降噪', 35),
  auth_status: 'partial',
  sensitive_count: 1,
  review_status: 'pending',
  owner: '李编导',
  updated_at: ts(12, 7, 8, 0),
};

const processing2: IPProject = {
  id: uid('proj', 4),
  title: '跨境电商实战分享',
  column_type: '对谈',
  guests: ['周八', '吴九'],
  record_date: '2026-12-03',
  status: 'processing',
  progress: prog('视频剪辑', 60),
  auth_status: 'complete',
  sensitive_count: 0,
  review_status: 'pending',
  owner: '陈策划',
  updated_at: ts(12, 7, 10, 30),
};

// 3. transcoding（转码中）×2
const transcoding1: IPProject = {
  id: uid('proj', 5),
  title: '智能制造工厂探访',
  column_type: '现场版',
  guests: ['郑十'],
  record_date: '2026-11-15',
  status: 'transcoding',
  progress: prog('转码 720p→1080p', 80),
  auth_status: 'complete',
  sensitive_count: 0,
  review_status: 'not_required',
  owner: '王剪辑',
  updated_at: ts(12, 6, 16, 45),
};

const transcoding2: IPProject = {
  id: uid('proj', 6),
  title: '新能源车续航实测',
  column_type: '现场版',
  guests: ['钱十一'],
  record_date: '2026-11-22',
  status: 'transcoding',
  progress: prog('转码 480p→720p', 50),
  auth_status: 'partial',
  sensitive_count: 2,
  review_status: 'not_required',
  owner: '王剪辑',
  updated_at: ts(12, 6, 11, 20),
};

// 4. reviewing（审核中）×2
const reviewing1: IPProject = {
  id: uid('proj', 7),
  title: 'Web3 区块链入门',
  column_type: '讲座',
  guests: ['孙七', '冯十二'],
  record_date: '2026-11-10',
  status: 'reviewing',
  progress: prog('内容审核', 95),
  auth_status: 'complete',
  sensitive_count: 0,
  review_status: 'pending',
  owner: '李编导',
  updated_at: ts(12, 5, 9, 0),
};

const reviewing2: IPProject = {
  id: uid('proj', 8),
  title: '初创公司融资避坑指南',
  column_type: '对谈',
  guests: ['陈十三', '褚十四'],
  record_date: '2026-11-18',
  status: 'reviewing',
  progress: prog('法务审核', 90),
  auth_status: 'complete',
  sensitive_count: 1,
  review_status: 'pending',
  owner: '陈策划',
  updated_at: ts(12, 5, 14, 30),
};

// 5. failed（处理失败）×2 — 重跑演示用
const failed1: IPProject = {
  id: uid('proj', 9),
  title: '元宇宙峰会特别报道',
  column_type: '现场版',
  guests: ['卫十五'],
  record_date: '2026-11-12',
  status: 'failed',
  progress: prog('音频降噪', 30, '音频降噪'),
  auth_status: 'partial',
  sensitive_count: 0,
  review_status: 'not_required',
  owner: '王剪辑',
  updated_at: ts(12, 4, 17, 10),
};

const failed2: IPProject = {
  id: uid('proj', 10),
  title: 'SaaS 行业深度对谈',
  column_type: '对谈',
  guests: ['蒋十六', '沈十七'],
  record_date: '2026-11-08',
  status: 'failed',
  progress: prog('视频合成', 70, '视频合成'),
  auth_status: 'complete',
  sensitive_count: 3,
  review_status: 'not_required',
  owner: '李编导',
  updated_at: ts(12, 3, 13, 45),
};

// 6. published（已发布）×2
const published1: IPProject = {
  id: uid('proj', 11),
  title: '2026 科技趋势前瞻',
  column_type: '讲座',
  guests: ['韩十八'],
  record_date: '2026-10-28',
  status: 'published',
  progress: prog('完成', 100),
  auth_status: 'complete',
  sensitive_count: 0,
  review_status: 'approved',
  owner: '陈策划',
  updated_at: ts(11, 30, 10, 0),
};

const published2: IPProject = {
  id: uid('proj', 12),
  title: '创始人的至暗时刻',
  column_type: '对谈',
  guests: ['杨十九', '朱二十'],
  record_date: '2026-10-15',
  status: 'published',
  progress: prog('完成', 100),
  auth_status: 'complete',
  sensitive_count: 0,
  review_status: 'approved',
  owner: '李编导',
  updated_at: ts(11, 28, 15, 30),
};

/** 全部 seed 数据 */
export const seedProjects: IPProject[] = [
  draft1, draft2,
  processing1, processing2,
  transcoding1, transcoding2,
  reviewing1, reviewing2,
  failed1, failed2,
  published1, published2,
];

/** 按状态分组的快捷访问 */
export const projectsByStatus: Record<ProjectStatus, IPProject[]> = {
  draft: [draft1, draft2],
  processing: [processing1, processing2],
  transcoding: [transcoding1, transcoding2],
  reviewing: [reviewing1, reviewing2],
  failed: [failed1, failed2],
  published: [published1, published2],
};

/** 可变的运行时数据副本（mock 操作后更新） */
export function cloneSeed(): IPProject[] {
  return seedProjects.map((p) => ({
    ...p,
    guests: [...p.guests],
    progress: { ...p.progress },
  }));
}
