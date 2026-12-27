import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import Loader from '@/components/common/Loader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/components/ui/toast';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import {
  Users,
  Activity,
  MessageCircle,
  MessageSquare,
  Crown,
  Trash2,
  Power,
  Shield,
  ArrowLeft,
  LogOut,
  Search,
  User as UserIcon,
} from 'lucide-react';

const AdminDashboard = () => {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState({});
  const [confirmState, setConfirmState] = useState(null); // { type: 'delete' | 'role', userItem }

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const [statsResponse, usersResponse] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/users'),
      ]);
      setStats(statsResponse.data.stats);
      setUsers(usersResponse.data);
    } catch (error) {
      if (error.response?.status === 403) navigate('/chat');
      else toast('Failed to load dashboard data', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [navigate, toast]);

  useEffect(() => {
    if (user?.role !== 'admin') {
      navigate('/chat');
      return;
    }
    fetchDashboardData();
  }, [user, navigate, fetchDashboardData]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.username || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q)
    );
  }, [users, search]);

  const executeConfirm = async () => {
    if (!confirmState) return;
    const { type, userItem } = confirmState;
    setConfirmState(null);
    const userId = userItem._id;
    setActionLoading((prev) => ({ ...prev, [userId]: true }));

    try {
      if (type === 'delete') {
        await api.delete(`/admin/users/${userId}`);
        setUsers((prev) => prev.filter((u) => u._id !== userId));
        setStats((prev) => (prev ? { ...prev, totalUsers: Math.max(0, prev.totalUsers - 1) } : prev));
        toast(`Deleted ${userItem.username}`, { variant: 'success' });
      } else if (type === 'role') {
        const newRole = userItem.role === 'admin' ? 'user' : 'admin';
        await api.patch(`/admin/users/${userId}/role`, { role: newRole });
        setUsers((prev) => prev.map((u) => (u._id === userId ? { ...u, role: newRole } : u)));
        toast(`${userItem.username} is now ${newRole}`, { variant: 'success' });
      }
    } catch {
      toast(type === 'delete' ? t('admin.failedToDelete') : t('admin.failedToUpdateRole'), {
        variant: 'error',
      });
    } finally {
      setActionLoading((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const handleToggleStatus = async (userId, currentStatus) => {
    setActionLoading((prev) => ({ ...prev, [userId]: true }));
    try {
      await api.patch(`/admin/users/${userId}/status`, { isActive: !currentStatus });
      setUsers((prev) =>
        prev.map((u) => (u._id === userId ? { ...u, isActive: !currentStatus } : u))
      );
      toast(currentStatus ? 'User deactivated' : 'User activated', { variant: 'success' });
    } catch {
      toast(t('admin.failedToUpdateStatus'), { variant: 'error' });
    } finally {
      setActionLoading((prev) => ({ ...prev, [userId]: false }));
    }
  };

  if (loading) {
    return <Loader title={t('admin.loadingDashboard')} subtitle={t('admin.fetchingData')} />;
  }

  const statCards = stats
    ? [
        { label: t('admin.totalUsers'), value: stats.totalUsers, sub: `${stats.onlineUsers} ${t('admin.onlineNow')}`, icon: Users, tone: 'bg-primary-soft text-primary-soft-foreground' },
        { label: t('admin.onlineUsers'), value: stats.onlineUsers, sub: t('admin.activeNow'), icon: Activity, tone: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400' },
        { label: t('admin.conversations'), value: stats.totalConversations, sub: t('admin.totalChats'), icon: MessageCircle, tone: 'bg-sky-500/12 text-sky-600 dark:text-sky-400' },
        { label: t('admin.messages'), value: stats.totalMessages, sub: t('admin.totalMessagesSent'), icon: MessageSquare, tone: 'bg-violet-500/12 text-violet-600 dark:text-violet-400' },
      ]
    : [];

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border/75 bg-card/88 backdrop-blur-md pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-primary-foreground shadow-sm"
              style={{ background: 'linear-gradient(135deg, var(--bubble-own) 0%, var(--bubble-own-end) 100%)' }}
            >
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-foreground">{t('admin.title')}</h1>
              <p className="text-xs text-muted-foreground">{t('admin.subtitle')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button onClick={() => navigate('/chat')} variant="outline" size="sm" className="rounded-xl h-9 text-xs">
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span className="hidden sm:inline">{t('admin.backToChat')}</span>
            </Button>
            <Button onClick={logout} variant="outline" size="sm" className="rounded-xl h-9 text-xs text-destructive border-destructive/25 hover:bg-destructive/10">
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('auth.logout')}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {statCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.25 }}
                className="rounded-3xl border border-border/80 bg-card p-5 shadow-soft"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${card.tone}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
                  {card.value}
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">{card.sub}</p>
              </motion.div>
            );
          })}
        </div>

        {/* User Management */}
        <div className="rounded-3xl border border-border/80 bg-card shadow-card overflow-hidden">
          <div className="p-5 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-primary" />
                {t('admin.userManagement')}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">{t('admin.manageAllUsers')}</p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter users..."
                className="h-9 rounded-xl ps-9 text-xs bg-surface-subtle/60 border-transparent focus-visible:border-primary/40"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full hidden md:table">
              <thead>
                <tr className="border-b border-border/60 bg-surface-subtle/40 text-xs text-muted-foreground">
                  <th className="text-start px-5 py-3 font-semibold">{t('admin.user')}</th>
                  <th className="text-start px-4 py-3 font-semibold">{t('admin.email')}</th>
                  <th className="text-start px-4 py-3 font-semibold">{t('admin.status')}</th>
                  <th className="text-start px-4 py-3 font-semibold">{t('admin.role')}</th>
                  <th className="text-start px-4 py-3 font-semibold">{t('admin.joined')}</th>
                  <th className="text-end px-5 py-3 font-semibold">{t('admin.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {filteredUsers.map((userItem) => {
                  const isSelf = userItem._id === user?._id;
                  return (
                    <tr key={userItem._id} className="hover:bg-accent/45 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="relative w-9 h-9 rounded-full avatar-soft flex items-center justify-center text-xs font-bold">
                            {userItem.username?.charAt(0).toUpperCase()}
                            <span
                              className={`absolute -bottom-0.5 -end-0.5 w-2.5 h-2.5 rounded-full ${
                                userItem.isOnline ? 'status-online' : 'status-offline'
                              }`}
                            />
                          </div>
                          <span className="text-sm font-semibold text-foreground">{userItem.username}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">{userItem.email}</td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant={userItem.isActive ? 'secondary' : 'destructive'}
                          className={`rounded-full text-[11px] ${
                            userItem.isActive ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400' : ''
                          }`}
                        >
                          {userItem.isActive ? t('admin.active') : t('admin.inactive')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant={userItem.role === 'admin' ? 'default' : 'outline'}
                          className="rounded-full text-[11px] gap-1"
                        >
                          {userItem.role === 'admin' && <Crown className="h-3 w-3" />}
                          {userItem.role}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {new Date(userItem.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleStatus(userItem._id, userItem.isActive)}
                            disabled={actionLoading[userItem._id] || isSelf}
                            className="h-8 rounded-lg text-xs"
                          >
                            <Power className="h-3 w-3" />
                            {userItem.isActive ? t('admin.deactivate') : t('admin.activate')}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmState({ type: 'role', userItem })}
                            disabled={actionLoading[userItem._id] || isSelf}
                            className="h-8 rounded-lg text-xs"
                          >
                            <Shield className="h-3 w-3" />
                            {userItem.role === 'admin' ? t('admin.makeUser') : t('admin.makeAdmin')}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setConfirmState({ type: 'delete', userItem })}
                            disabled={actionLoading[userItem._id] || isSelf}
                            className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
                            title={t('admin.delete')}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-border/60">
              {filteredUsers.map((userItem) => {
                const isSelf = userItem._id === user?._id;
                return (
                  <div key={userItem._id} className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full avatar-soft flex items-center justify-center text-sm font-bold shrink-0">
                          {userItem.username?.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{userItem.username}</p>
                          <p className="text-xs text-muted-foreground truncate">{userItem.email}</p>
                        </div>
                      </div>
                      <Badge variant={userItem.role === 'admin' ? 'default' : 'outline'} className="rounded-full text-[10px]">
                        {userItem.role}
                      </Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleToggleStatus(userItem._id, userItem.isActive)}
                        disabled={actionLoading[userItem._id] || isSelf}
                        className="flex-1 h-8 rounded-xl text-xs"
                      >
                        {userItem.isActive ? t('admin.deactivate') : t('admin.activate')}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmState({ type: 'role', userItem })}
                        disabled={actionLoading[userItem._id] || isSelf}
                        className="flex-1 h-8 rounded-xl text-xs"
                      >
                        {userItem.role === 'admin' ? t('admin.makeUser') : t('admin.makeAdmin')}
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        onClick={() => setConfirmState({ type: 'delete', userItem })}
                        disabled={actionLoading[userItem._id] || isSelf}
                        className="h-8 w-8 rounded-xl text-destructive border-destructive/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredUsers.length === 0 && (
              <div className="py-12 text-center">
                <UserIcon className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">{t('admin.noUsersFound')}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation dialog */}
      <AlertDialog open={!!confirmState} onOpenChange={(open) => !open && setConfirmState(null)}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmState?.type === 'delete' ? 'Delete user account?' : 'Change user role?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmState?.type === 'delete'
                ? t('admin.confirmDelete', { username: confirmState.userItem.username })
                : t('admin.confirmRoleChange', {
                    username: confirmState?.userItem.username,
                    role: confirmState?.userItem.role === 'admin' ? 'user' : 'admin',
                  })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeConfirm}
              className={`rounded-xl ${
                confirmState?.type === 'delete'
                  ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                  : ''
              }`}
            >
              {t('common.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminDashboard;
