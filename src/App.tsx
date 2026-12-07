import { Routes, Route, Navigate } from 'react-router-dom';
import ProjectsPage from './pages/workbench/ip/projects';

export default function App() {
  return (
    <Routes>
      <Route path="/workbench/ip/projects" element={<ProjectsPage />} />
      <Route path="*" element={<Navigate to="/workbench/ip/projects" replace />} />
    </Routes>
  );
}
