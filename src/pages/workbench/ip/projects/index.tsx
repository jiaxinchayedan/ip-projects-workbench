/**
 * ProjectsPage 占位组件 — 骨架阶段，后续替换为完整实现。
 * 确保路由 /workbench/ip/projects 可访问，dev server 能启动。
 */
export default function ProjectsPage() {
  return (
    <div className="page-container">
      <div className="page-header">
        <h2>个人 IP 内容项目列表</h2>
      </div>
      <div className="empty-state">
        <div className="empty-icon">📋</div>
        <p>页面开发中 — mock 数据已就绪</p>
      </div>
    </div>
  );
}
