import { Link, useLocation, useNavigate } from 'react-router-dom';

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();

  const handleSectionLink = (hash: string) => {
    if (location.pathname !== '/') {
      navigate(`/${hash}`);
      return;
    }
    const id = hash.replace('#', '');
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0B0D]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 sm:gap-8 px-4 py-2.5 sm:py-3.5 sm:px-8">
        <Link
          to="/"
          className="font-display text-base font-bold tracking-tight text-[#F4F4F0] hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          Sanyo Exhibition
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-400"
        >
          <Link
            to="/"
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              location.pathname === '/' ? 'text-white' : ''
            }`}
          >
            Exhibition Floor
          </Link>
          <button
            type="button"
            onClick={() => handleSectionLink('#featured')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Featured
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('#catalog')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Catalog
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          {location.pathname === '/' ? (
            <button
              type="button"
              onClick={() => handleSectionLink('#catalog')}
              className="px-4 py-2 text-xs font-semibold tracking-wide text-[#0B0B0D] bg-[#F4F4F0] rounded-sm hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse Catalog
            </button>
          ) : (
            <Link
              to="/"
              className="px-4 py-2 text-xs font-semibold tracking-wide text-[#0B0B0D] bg-[#F4F4F0] rounded-sm hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              All Projects
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
