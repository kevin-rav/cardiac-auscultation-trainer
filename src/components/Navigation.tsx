import type { MouseEvent, ReactNode } from 'react';
import { ClipboardCheck, House, PencilRuler, Stethoscope, type LucideIcon } from 'lucide-react';
import { ThemeToggle } from './theme';

interface NavigationProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export type NavSection = 'home' | 'listen' | 'quiz' | 'instructor';

/** Which top-level section a route belongs to, for highlighting the nav. */
export function sectionFor(path: string): NavSection {
  if (path.startsWith('/3d') || path.startsWith('/torso')) return 'listen';
  if (path.startsWith('/quiz')) return 'quiz';
  if (path.startsWith('/builder') || path.startsWith('/audio-tuner')) return 'instructor';
  return 'home';
}

interface NavItem {
  section: NavSection;
  path: string;
  label: string;
  Icon: LucideIcon;
}

/** What students use. Staff tools live under Instructor tools, out of this list. */
const STUDENT_ITEMS: NavItem[] = [
  { section: 'home', path: '/', label: 'Home', Icon: House },
  { section: 'listen', path: '/3d', label: 'Listen', Icon: Stethoscope },
  { section: 'quiz', path: '/quiz', label: 'Quiz', Icon: ClipboardCheck },
];

const INSTRUCTOR_ITEM: NavItem = {
  section: 'instructor',
  path: '/builder',
  label: 'Instructor tools',
  Icon: PencilRuler,
};

const STAFF_TOOLS = [
  { path: '/builder', label: 'Quiz builder', testId: 'nav-builder' },
  { path: '/audio-tuner', label: 'Audio tuner', testId: 'nav-tuner' },
];

const TEST_IDS: Record<NavSection, string> = {
  home: 'nav-main',
  listen: 'nav-3d',
  quiz: 'nav-quiz',
  instructor: 'nav-instructor',
};

const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');

interface NavLinkProps {
  path: string;
  onNavigate: (path: string) => void;
  current: boolean;
  className: string;
  children: ReactNode;
  testId?: string;
}

/** A real link (so it can be opened in a new tab) that navigates in place on a plain click. */
function NavLink({ path, onNavigate, current, className, children, testId }: NavLinkProps) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <a
      href={BASE_PATH + path}
      onClick={handleClick}
      aria-current={current ? 'page' : undefined}
      className={className}
      data-testid={testId}
    >
      {children}
    </a>
  );
}

const linkClass = (current: boolean) =>
  `h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${
    current
      ? 'bg-accent text-accent-foreground'
      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
  }`;

/** The app header: brand, student sections, theme and staff tools. */
export function Navigation({ currentPath, onNavigate }: NavigationProps) {
  const section = sectionFor(currentPath);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4 md:h-16 md:px-6">
        <NavLink
          path="/"
          onNavigate={onNavigate}
          current={false}
          className="flex items-center gap-2 rounded-lg font-semibold tracking-tight text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Stethoscope className="size-6 text-primary" aria-hidden />
          <span className="text-base whitespace-nowrap md:text-lg">Auscultation Trainer</span>
        </NavLink>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {STUDENT_ITEMS.map((item) => (
            <NavLink
              key={item.section}
              path={item.path}
              onNavigate={onNavigate}
              current={section === item.section}
              className={`inline-flex ${linkClass(section === item.section)}`}
              testId={TEST_IDS[item.section]}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <NavLink
            path={INSTRUCTOR_ITEM.path}
            onNavigate={onNavigate}
            current={section === 'instructor'}
            className={`hidden md:inline-flex ${linkClass(section === 'instructor')} border border-border`}
            testId={TEST_IDS.instructor}
          >
            <PencilRuler className="size-4" aria-hidden />
            {INSTRUCTOR_ITEM.label}
          </NavLink>
        </div>
      </div>

      {section === 'instructor' && (
        <div className="border-t border-border bg-muted/50">
          <nav
            aria-label="Instructor tools"
            className="mx-auto flex h-12 w-full max-w-6xl items-center gap-1 overflow-x-auto px-4 md:px-6"
          >
            {STAFF_TOOLS.map((tool) => {
              const current = currentPath.startsWith(tool.path);
              return (
                <NavLink
                  key={tool.path}
                  path={tool.path}
                  onNavigate={onNavigate}
                  current={current}
                  className={`inline-flex shrink-0 ${linkClass(current)}`}
                  testId={tool.testId}
                >
                  {tool.label}
                </NavLink>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}

/** Bottom tab bar for phones; the header's section links take over from md up. */
export function MobileTabBar({ currentPath, onNavigate }: NavigationProps) {
  const section = sectionFor(currentPath);
  const items = [...STUDENT_ITEMS, { ...INSTRUCTOR_ITEM, label: 'Instructor' }];

  return (
    <nav
      aria-label="Sections"
      className="sticky bottom-0 z-40 grid grid-cols-4 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {items.map(({ section: itemSection, path, label, Icon }) => {
        const current = section === itemSection;
        return (
          <NavLink
            key={itemSection}
            path={path}
            onNavigate={onNavigate}
            current={current}
            testId={`tab-${itemSection}`}
            className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${
              current ? 'text-primary' : 'text-muted-foreground'
            }`}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </NavLink>
        );
      })}
    </nav>
  );
}
