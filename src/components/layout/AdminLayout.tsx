'use client';

import { ReactNode, useMemo, useState } from 'react';
import { ClipboardCheck, FileClock, History, LogOut, ShieldCheck, Stamp, Users } from 'lucide-react';
import { CurrentUser, Role } from '@/lib/api/client';

export type Section = 'files' | 'seals' | 'approvals' | 'audit' | 'users';

interface AdminLayoutProps {
  user: CurrentUser;
  children?: ReactNode;
  activeSection?: Section;
  onSectionChange?: (section: Section) => void;
  onLogout?: () => void;
}

const menus: Array<{ id: Section; label: string; roles: Role[]; icon: typeof FileClock }> = [
  { id: 'files', label: '파일 이력', roles: ['ADMIN', 'OPERATOR', 'VIEWER'], icon: FileClock },
  { id: 'seals', label: '관인 관리', roles: ['ADMIN', 'OPERATOR', 'VIEWER'], icon: Stamp },
  { id: 'approvals', label: '결재 관리', roles: ['ADMIN', 'APPROVER', 'VIEWER'], icon: ClipboardCheck },
  { id: 'audit', label: '감사 로그', roles: ['ADMIN', 'VIEWER'], icon: History },
  { id: 'users', label: '사용자 관리', roles: ['ADMIN'], icon: Users }
];

export function AdminLayout({ user, children, activeSection, onSectionChange, onLogout }: AdminLayoutProps) {
  const visibleMenus = useMemo(
    () => menus.filter((menu) => menu.roles.some((role) => user.roles.includes(role))),
    [user.roles]
  );
  const [localSection, setLocalSection] = useState<Section>(visibleMenus[0]?.id ?? 'files');
  const selected = activeSection ?? localSection;

  function select(section: Section) {
    setLocalSection(section);
    onSectionChange?.(section);
  }

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <div className="sidebar-title">
          <ShieldCheck size={24} aria-hidden />
          <span>관인 관리</span>
        </div>
        <nav aria-label="관리 메뉴">
          {visibleMenus.map((menu) => {
            const Icon = menu.icon;
            return (
              <button
                key={menu.id}
                className={selected === menu.id ? 'nav-button active' : 'nav-button'}
                onClick={() => select(menu.id)}
                type="button"
              >
                <Icon size={18} aria-hidden />
                {menu.label}
              </button>
            );
          })}
        </nav>
        <button className="nav-button logout" type="button" onClick={onLogout}>
          <LogOut size={18} aria-hidden />
          로그아웃
        </button>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <div>
            <strong>{user.username}</strong>
            <span>{user.roles.join(', ')}</span>
          </div>
        </header>
        {children}
      </section>
    </div>
  );
}
