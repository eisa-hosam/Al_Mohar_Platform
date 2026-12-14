import {Menu, ShieldCheck, UserCheck, X} from 'lucide-react';
import {useState} from 'react';

interface NavbarProps {
  isTeacherAuthenticated: boolean;
  onOpenTeacherLogin: () => void;
  onOpenDashboard: () => void;
}

const NAV_LINKS = [
  {href: '#hero', label: 'الرئيسية'},
  {href: '#grades', label: 'الصفوف الأزهرية'},
  {href: '#videos', label: 'الدروس'},
  {href: '#ask-teacher', label: 'اسأل المستر'},
  {href: '#reviews', label: 'التقييمات'},
];

export default function Navbar({
  isTeacherAuthenticated,
  onOpenTeacherLogin,
  onOpenDashboard,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#C8A24E]/20 bg-[#061812]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <a
          href="#hero"
          className="font-amiri text-2xl font-bold tracking-tight text-[#E4CA88] whitespace-nowrap shrink-0 transition-colors hover:text-[#F4EFE6]"
        >
          منصة المهر
        </a>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#D8CFC0]"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 border-b border-transparent py-1 transition-colors hover:border-[#C8A24E] hover:text-[#F4EFE6]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {isTeacherAuthenticated ? (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#C8A24E] px-4 py-2 text-xs font-bold text-[#061812] whitespace-nowrap shrink-0 transition-colors hover:bg-[#E4CA88] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E4CA88]"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>لوحة التحكم</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenTeacherLogin}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#C8A24E]/60 bg-[#0B261D] px-4 py-2 text-xs font-semibold text-[#E4CA88] whitespace-nowrap shrink-0 transition-colors hover:border-[#C8A24E] hover:bg-[#103629] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E4CA88]"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>دخول المعلم</span>
            </button>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#C8A24E]/25 text-[#E4CA88] md:hidden hover:bg-[#0B261D]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="قائمة الهاتف"
          className="border-t border-[#C8A24E]/15 bg-[#071D16] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#E5DEC9] hover:bg-[#0F3025] hover:text-[#E4CA88]"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
