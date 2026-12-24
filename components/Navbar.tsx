'use client'; // This directive is essential for using client-side hooks

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useSession, signIn, signOut } from 'next-auth/react';
import { Loader2, MenuIcon, X } from 'lucide-react'; // Import Menu and X icons
import { Silkscreen } from 'next/font/google';
import SettingsDialog from './SettingsDialog';

const pixelFont = Silkscreen({ weight: '400', subsets: ['latin'] });

export default function Navbar() {
  const pathname = usePathname();
  const { status } = useSession();
  const [isMenuOpen, setIsMenuOpen] = useState(false); // State to manage the mobile menu
  const [showPatterns, setShowPatterns] = useState(true);

  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/settings')
      .then((res) => res.json())
      .then((data) => setShowPatterns(!!data.showPatterns))
      .catch(() => {});
  }, [status]);

  const toggleMenu = () => setIsMenuOpen(!isMenuOpen);

  const linkClass = (path: string, primary = false) => {
    if (primary) {
      return `block px-4 py-1.5 rounded-lg text-[14px] font-medium transition-all ${pathname === path
          ? 'bg-primary text-primary-foreground shadow-sm'
          : 'bg-muted text-foreground hover:bg-accent'
        }`;
    }
    return `block px-3 py-1.5 rounded-md text-[14px] font-medium transition-colors ${pathname === path
        ? 'text-foreground'
        : 'text-muted-foreground hover:text-foreground'
      }`;
  };

  const mobileLinkClass = 'night-btn-dim justify-start px-4 py-3 text-[14px] font-medium';

  return (
    <nav className="bg-background/80 backdrop-blur-sm border-b border-border sticky top-0 z-50">
      <div className="max-w-4xl mx-auto flex justify-between items-center px-4 py-3">
        <Link href="/" className={`${pixelFont.className} text-base text-foreground`} aria-label="Repsheet home">
          REPSHEET
        </Link>

        {/* Mobile menu button, visible only on smaller screens */}
        <div className="md:hidden">
          <button
            onClick={toggleMenu}
            className="night-btn-dim p-2"
            data-pressed={isMenuOpen}
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMenuOpen}
          >
            {isMenuOpen ? <X size={22} /> : <MenuIcon size={22} />}
          </button>
        </div>

        {/* Desktop menu, visible only on medium screens and larger */}
        <div className="hidden md:flex items-center gap-4">
          {status === 'loading' && (
            <div className="flex items-center justify-center w-20">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          )}

          {status === 'authenticated' && (
            <>
              <div className="flex items-center gap-1">
                <Link href="/dashboard" className={linkClass('/dashboard')}>Dashboard</Link>
                <Link href="/problems" className={linkClass('/problems')}>Problems</Link>
                {showPatterns && <Link href="/patterns" className={linkClass('/patterns')}>Patterns</Link>}
              </div>

              <Link href="/review" className={linkClass('/review', true)}>Review</Link>

              <div className="h-4 w-px bg-border mx-3" aria-hidden="true" />

              <div className="flex items-center gap-2">
                <SettingsDialog />
                <button
                  onClick={() => signOut({ callbackUrl: '/' })}
                  className="px-3 py-1.5 text-[14px] font-medium text-muted-foreground hover:text-foreground transition-colors rounded-md"
                >
                  Log out
                </button>
              </div>
            </>
          )}

          {status === 'unauthenticated' && (
            <button
              onClick={() => signIn(undefined, { callbackUrl: pathname === "/" ? "/dashboard" : pathname })}
              className={`night-btn px-4 py-1.5 text-[16px] ${pixelFont.className}`}
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      {/* Mobile-only collapsible menu — a pixel panel in the night theme (globals.css). */}
      {isMenuOpen && (
        <div className="md:hidden absolute left-2 right-2 top-full z-[60] mt-2 night-panel">
          <div className="flex flex-col gap-1.5 p-2">
            {status === 'loading' && (
              <div className="w-full py-4 text-center">
                <Loader2 className="mx-auto w-6 h-6 animate-spin text-white" />
              </div>
            )}

            {status === 'authenticated' && (
              <>
                <Link href="/dashboard" onClick={toggleMenu} data-pressed={pathname === '/dashboard'} className={mobileLinkClass}>Dashboard</Link>
                <Link href="/problems" onClick={toggleMenu} data-pressed={pathname === '/problems'} className={mobileLinkClass}>Problems</Link>
                {showPatterns && <Link href="/patterns" onClick={toggleMenu} data-pressed={pathname === '/patterns'} className={mobileLinkClass}>Patterns</Link>}
                <Link
                  href="/review"
                  onClick={toggleMenu}
                  className="night-btn justify-start px-4 py-3 text-[14px] font-medium"
                >
                  ★ Review
                </Link>
                <div className="w-full border-t-2 border-dashed border-[#1f2e38] my-1" aria-hidden="true" />
                <div className="w-full flex justify-start">
                  <SettingsDialog />
                </div>
                <button
                  onClick={() => {
                    toggleMenu();
                    signOut({ callbackUrl: '/' });
                  }}
                  className="night-btn-dim justify-start px-4 py-3 text-[14px] font-medium"
                >
                  Sign Out
                </button>
              </>
            )}

            {status === 'unauthenticated' && (
              <button
                onClick={() => {
                  toggleMenu();
                  signIn(undefined, { callbackUrl: pathname === "/" ? "/dashboard" : pathname });
                }}
                className="night-btn justify-start px-4 py-3 text-[14px] font-medium"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}