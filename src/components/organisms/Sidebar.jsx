import React from 'react';
import PropTypes from 'prop-types';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Box,
  Zap,
  UserPlus,
  CreditCard,
  Settings,
  Target,
  Rocket,
  PlusSquare,
  Shield,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePermissions, PERMISSIONS } from '../../hooks/usePermissions';
import { ROUTES } from '../../constants';

// A collapsible sidebar component that provides main navigation links for the workspace.
const Sidebar = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const location = useLocation();
  const title = user?.jobTitle?.toLowerCase() || '';

  // Close sidebar on Escape key
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (location.pathname === '/pricing') return null;

  const navItems = [
    {
      name: title.includes('cto')
        ? 'Dashboard'
        : title.includes('vp engineering')
          ? 'Ops Dashboard'
          : user?.role === 'ENGINEERING_MANAGER' ||
              title.includes('engineering manager')
            ? 'Team Overview'
            : user?.role === 'TECH_LEAD' || title.includes('tech lead')
              ? 'Dashboard'
              : title.includes('qa lead')
                ? 'Quality Overview'
                : user?.role === 'HR_MANAGER' ||
                    title.includes('hr') ||
                    title.includes('hr manager')
                  ? 'Dashboard'
                  : title.includes('senior qa engineer')
                    ? 'Dashboard'
                    : user?.role === 'QA_ENGINEER' ||
                        title.includes('qa engineer')
                      ? 'Test Dashboard'
                      : user?.role === 'SENIOR_ENGINEER' ||
                          title.includes('senior engineer')
                        ? 'Dashboard'
                        : title.includes('junior engineer')
                          ? 'Dashboard'
                          : user?.role === 'INTERN' || title.includes('intern')
                            ? 'Dashboard'
                            : user?.role === 'WORKSPACE_ADMIN'
                              ? 'Dashboard'
                              : 'My Dashboard',
      path: title.includes('cto')
        ? '/cto-dashboard'
        : title.includes('vp engineering')
          ? '/execution-commander'
          : user?.role === 'ENGINEERING_MANAGER' ||
              title.includes('engineering manager')
            ? '/team-command-center'
            : user?.role === 'TECH_LEAD' || title.includes('tech lead')
              ? '/system-health-control'
              : title.includes('qa lead')
                ? '/quality-command'
                : user?.role === 'HR_MANAGER' ||
                    title.includes('hr') ||
                    title.includes('hr manager')
                  ? '/hr'
                  : title.includes('senior qa engineer')
                    ? '/quality-strategy'
                    : user?.role === 'QA_ENGINEER' ||
                        title.includes('qa engineer')
                      ? '/quality-control'
                      : user?.role === 'SENIOR_ENGINEER' ||
                          title.includes('senior engineer')
                        ? '/execution-control'
                        : title.includes('junior engineer')
                          ? '/guided-assistant'
                          : user?.role === 'INTERN' || title.includes('intern')
                            ? '/learning-workspace'
                            : user?.role === 'WORKSPACE_ADMIN'
                              ? ROUTES.ADMIN_PANEL
                              : '/work-console',
      icon: <Shield size={20} />,
      permission: null, // Allow visibility based on user detection
    },
    {
      name: 'Team',
      path: user?.assignedProjectId
        ? `/team/project/${user.assignedProjectId._id || user.assignedProjectId}`
        : '/teams',
      icon: <Users size={20} />,
      permission: null,
    },
    {
      name: 'Billing',
      path: ROUTES.BILLING,
      icon: <CreditCard size={20} />,
      permission: PERMISSIONS.MANAGE_BILLING,
      disabled: false,
    },
    {
      name: 'Settings',
      path: ROUTES.SETTINGS,
      icon: <Settings size={20} />,
      permission: PERMISSIONS.MANAGE_ROLES,
      disabled: false,
    },
  ]
    .filter(Boolean)
    .filter(
    (item) =>
      (!item.permission || hasPermission(item.permission)) && !item.hidden
  );

  const canInvite = hasPermission(PERMISSIONS.INVITE_USERS);

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-background-dark/80 backdrop-blur-sm z-40 md:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      <aside
        className={`w-64 bg-black border-r border-white/10 flex flex-col fixed inset-y-0 left-0 z-50 transition-all duration-300 transform ${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 shadow-3xl md:shadow-none`}
        style={{
          backgroundColor: 'var(--color-background-dark)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div
          className="h-14 px-6 flex items-center justify-between shrink-0 border-b border-white/10"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <Link to="/" className="flex items-center group" aria-label="NexaSetu Home">
            <img
              src="/Logo.svg"
              alt="NexaSetu"
              className="h-7 w-auto object-contain"
            />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="md:hidden p-1.5 text-text-subtle hover:text-text hover:bg-background-elevated rounded-md transition-colors cursor-pointer"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 mt-2 px-0 space-y-1 overflow-y-auto custom-scrollbar">
          <div
            className="text-xs font-semibold text-white/60 uppercase tracking-wider px-6 mb-2"
            style={{ color: 'var(--color-text-subtle)' }}
          >
            Workspace
          </div>
          {navItems.map((item) => {
            const isCustomActive =
              item.path === ROUTES.SETTINGS
                ? location.pathname === ROUTES.SETTINGS ||
                  location.pathname === '/admin/settings'
                : undefined;

            return (
              <NavLink
                key={item.name}
                to={item.path}
                className={({ isActive: navIsActive }) => {
                  const isActive =
                    isCustomActive !== undefined ? isCustomActive : navIsActive;
                  return `relative flex items-center gap-3 px-6 h-9 text-[13px] font-medium tracking-wide transition-all group ${
                    item.disabled
                      ? 'opacity-40 cursor-not-allowed'
                      : isActive
                        ? 'text-primary bg-primary/10 font-semibold'
                        : 'text-text-muted hover:text-text hover:bg-background-elevated/50'
                  }`;
                }}
                onClick={(e) => {
                  if (item.disabled) e.preventDefault();
                  else onClose();
                }}
              >
                {({ isActive: navIsActive }) => {
                  const isActive =
                    isCustomActive !== undefined ? isCustomActive : navIsActive;
                  return (
                    <>
                      {!item.disabled && isActive && (
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />
                      )}

                      <span
                        className={`transition-all ${
                          !item.disabled && isActive
                            ? 'text-primary'
                            : 'text-white/40 group-hover:text-white/70'
                        }`}
                      >
                        {item.icon}
                      </span>

                      {item.name}
                    </>
                  );
                }}
              </NavLink>
            );
          })}

          <div className="pt-4">
            <div
              className="text-xs font-semibold text-white/60 uppercase tracking-wider px-6 mb-2"
              style={{ color: 'var(--color-text-subtle)' }}
            >
              Management
            </div>
            {[
              {
                name: 'Task Board',
                path: user?.assignedProjectId
                  ? `/project/${user.assignedProjectId._id || user.assignedProjectId}`
                  : '/my-tasks?filter=active&scope=workspace&view=list',
                icon: <Box size={18} />,
              },
              {
                name: 'Sprints',
                path: ROUTES.SPRINTS,
                icon: <Rocket size={18} />,
              },
              {
                name: 'New Project',
                path: '/project-setup',
                icon: <PlusSquare size={18} />,
                permission: PERMISSIONS.CREATE_PROJECT,
                hidden: user?.role !== 'WORKSPACE_ADMIN',
              },
            ]
              .filter((item) => {
                if (item.hidden) return false;
                if (item.permission && !hasPermission(item.permission))
                  return false;

                // Ensure "Sprints" is visible to everyone
                if (item.name === 'Sprints') return true;

                const isAdmin = user?.role === 'WORKSPACE_ADMIN';
                if (isAdmin) {
                  // Admins primarily focus on "New Project" but must also access "Task Board"
                  if (item.name === 'New Project' || item.name === 'Task Board')
                    return true;
                  return false;
                }

                return true;
              })
              .map((item) => (
                <NavLink
                  key={item.name}
                  to={item.path}
                  onClick={item.disabled ? (e) => e.preventDefault() : onClose}
                  className={({ isActive }) =>
                    `relative flex items-center gap-3 px-6 h-9 text-[13px] font-medium tracking-wide transition-all group ${
                      item.disabled
                        ? 'opacity-40 cursor-not-allowed'
                        : isActive
                          ? 'text-primary bg-primary/10 font-semibold'
                          : 'text-text-muted hover:text-text hover:bg-background-elevated/50'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary" />
                      )}
                      <span
                        className={`transition-all ${
                          isActive
                            ? 'text-primary'
                            : 'text-text-subtler group-hover:text-text-muted'
                        }`}
                      >
                        {item.icon}
                      </span>
                      {item.name}
                    </>
                  )}
                </NavLink>
              ))}
          </div>

          {/* Invite Member */}
          {canInvite && (
            <Link
              to="/team/add"
              onClick={onClose}
              className="w-full flex items-center gap-3 px-6 h-9 text-[13px] font-medium tracking-wide text-primary hover:bg-primary/10 transition-all group mt-3 border-t border-border-subtler pt-2 mb-4"
            >
              <span className="transition-colors">
                <UserPlus size={14} />
              </span>
              Invite Members
            </Link>
          )}
        </nav>
      </aside>
    </>
  );
};

Sidebar.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default Sidebar;
