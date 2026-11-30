import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ProjectDetailPage } from './pages/ProjectDetailPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

function NotFoundPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-bold text-white">Exhibit Route Not Found</h1>
      <p className="mt-3 text-neutral-400">
        The requested exhibition route does not exist. Return to the main catalog to explore all registered games.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block px-5 py-2.5 rounded-sm bg-[#F4F4F0] text-[#0B0B0D] text-sm font-semibold hover:bg-white"
      >
        Back to Exhibition
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F0]">
        <Navbar />
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/project/:projectCode" element={<ProjectDetailPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
