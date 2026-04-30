import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  const { pathname } = useLocation();
  // Match the same hostname check App.tsx uses for defaultRoute
  const isEventHost = typeof window !== 'undefined' && window.location.hostname.startsWith('events');
  const isEventPath = isEventHost || pathname.startsWith('/events');
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = 'Page Not Found | Tuunz';
    headingRef.current?.focus();
  }, []);

  return (
    <div className="flex-1 flex flex-col items-center justify-center py-20 px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-zinc-200 p-8 sm:p-12 max-w-md w-full text-center">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-5xl font-bold text-zinc-900 mb-3 outline-none"
        >
          404 – Page not found
        </h1>
        <p className="text-zinc-500 mb-6">
          {isEventPath
            ? 'The event page you are looking for is not available.'
            : 'The page you are looking for is not available.'}
        </p>
        <Link
          to={isEventPath ? '/events' : '/table'}
          className="inline-flex items-center gap-2 bg-zinc-900 text-white py-2.5 px-5 rounded-xl text-sm font-semibold hover:bg-zinc-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {isEventPath ? 'Back to Events' : 'Back to Sales'}
        </Link>
      </div>
    </div>
  );
}
