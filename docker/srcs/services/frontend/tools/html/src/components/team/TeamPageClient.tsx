'use client';

import { useState, useEffect, useMemo } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { TeamMember, TeamStats as TeamStatsType, UserRole, OnlineStatus } from '@/types/team';
import { teamService } from '@/lib/team';
import { useAppStore } from '@/stores/useAppStore';
import { TeamStats } from './TeamStats';
import { TeamToolbar } from './TeamToolbar';
import { TeamList } from './TeamList';
import { InviteModal } from './InviteModal';
import { EditUserModal } from './EditUserModal';
import { DeleteUserDialog } from './DeleteUserDialog';
import { Button } from '@/components/ui/button';
import { Plus, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';

const ITEMS_PER_PAGE = 5;

export function TeamPageClient() {
  const t = useTranslations('team');
  const router = useRouter();
  const locale = useLocale();
  const { user, isAuthenticated } = useAppStore();
  
  // State
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [stats, setStats] = useState<TeamStatsType>({ totalMembers: 0, onlineNow: 0, pendingInvites: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<OnlineStatus | 'all'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  
  // Edit/Delete modal state
  const [editingUser, setEditingUser] = useState<TeamMember | null>(null);
  const [deletingUser, setDeletingUser] = useState<TeamMember | null>(null);

  // Admin check - redirect non-admin users
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    // If not authenticated or not admin, redirect to dashboard
    if (!isLoading && isAuthenticated && !isAdmin) {
      router.push(`/${locale}/dashboard`);
    }
  }, [isAdmin, isAuthenticated, isLoading, router]);

  // Load data + polling every 30s for real-time status updates
  useEffect(() => {
    const loadData = async (showLoading = true) => {
      if (showLoading) setIsLoading(true);
      try {
        // Fetch members and invitations in parallel (no double-fetch: stats are computed locally)
        const [membersData, invitesData] = await Promise.all([
          teamService.getMembers(),
          teamService.getInvitations(),
        ]);
        setMembers(membersData);
        // Compute stats locally from fetched data — avoids a second getMembers() call
        setStats({
          totalMembers: membersData.length,
          onlineNow: membersData.filter((m) => m.status === 'online').length,
          pendingInvites: invitesData.filter((i) => i.status === 'pending').length,
        });
      } catch (error) {
        console.error('Failed to load team data:', error);
      } finally {
        if (showLoading) setIsLoading(false);
      }
    };

    loadData(true);

    // Poll every 30s for live online status updates (replaces WebSocket)
    const pollInterval = setInterval(() => loadData(false), 30_000);

    return () => clearInterval(pollInterval);
  }, []);

  // Filtered + sorted members (admin first, then alphabetical)
  const filteredMembers = useMemo(() => {
    return members
      .filter((member: TeamMember) => {
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          if (
            !member.fullName.toLowerCase().includes(query) &&
            !member.email.toLowerCase().includes(query)
          ) return false;
        }
        if (roleFilter !== 'all' && member.role !== roleFilter) return false;
        if (statusFilter !== 'all' && member.status !== statusFilter) return false;
        return true;
      })
      .sort((a: TeamMember, b: TeamMember) => {
        // Admin first
        if (a.role === 'admin' && b.role !== 'admin') return -1;
        if (a.role !== 'admin' && b.role === 'admin') return 1;
        // Then alphabetical by name
        return a.fullName.localeCompare(b.fullName);
      });
  }, [members, searchQuery, roleFilter, statusFilter]);

  // Paginated members
  const paginatedMembers = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredMembers.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredMembers, currentPage]);

  const totalPages = Math.ceil(filteredMembers.length / ITEMS_PER_PAGE);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter, statusFilter]);

  const refreshData = async () => {
    const [membersData, invitesData] = await Promise.all([
      teamService.getMembers(),
      teamService.getInvitations(),
    ]);
    setMembers(membersData);
    setStats({
      totalMembers: membersData.length,
      onlineNow: membersData.filter((m) => m.status === 'online').length,
      pendingInvites: invitesData.filter((i) => i.status === 'pending').length,
    });
  };

  const handleInviteSent = async () => {
    await refreshData();
  };

  // Handle Edit User
  const handleEditUser = async (userId: string, data: { fullName: string; role: UserRole }) => {
    try {
      await teamService.updateUser(userId, data);
      await refreshData();
      toast.success(t('editUser.saveChanges') || 'Changes saved successfully');
    } catch (error: any) {
      console.error('Failed to update user:', error);
      toast.error(error.message || t('editUser.updateUserError'));
    }
  };

  // Handle Delete User
  const handleDeleteUser = async (userId: string) => {
    const isSelf = user?.id === userId;
    try {
      await teamService.removeMember(userId);
      setDeletingUser(null);

      if (isSelf) {
        // Admin deleted themselves — log out and redirect to login
        const { useMapStore } = await import('@/stores/useMapStore');
        const { useAppStore: appStore } = await import('@/stores/useAppStore');
        await appStore.getState().logout();
        useMapStore.getState().resetStore();
        appStore.getState().resetStore();
        router.replace(`/${locale}/auth/login`);
      } else {
        await refreshData();
        toast.success(t('memberRemoved') || 'Member removed successfully');
      }
    } catch (error: any) {
      console.error('Failed to remove member:', error);
      toast.error(error.message || 'Failed to remove member');
    }
  };

  // Show access denied if not admin (after all hooks are called)
  if (!isLoading && isAuthenticated && !isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
        <ShieldAlert className="h-16 w-16 text-destructive" />
        <h2 className="text-2xl font-bold">Access Denied</h2>
        <p className="text-muted-foreground">You need Admin privileges to access this page.</p>
        <Button onClick={() => router.push(`/${locale}/dashboard`)}>
          Go to Dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl md:text-4xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground text-base">{t('description')}</p>
        </div>
        <Button
          onClick={() => setIsInviteModalOpen(true)}
          className="flex items-center gap-2 shadow-[0_0_20px_rgba(19,236,91,0.2)] hover:shadow-[0_0_30px_rgba(19,236,91,0.4)]"
        >
          <Plus className="h-5 w-5" />
          {t('inviteColleague')}
        </Button>
      </div>

      {/* Stats Cards */}
      <TeamStats stats={stats} isLoading={isLoading} />

      {/* Toolbar */}
      <TeamToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        roleFilter={roleFilter}
        onRoleFilterChange={setRoleFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
      />

      {/* Team List */}
      <TeamList
        members={paginatedMembers}
        totalMembers={filteredMembers.length}
        isLoading={isLoading}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        isAdmin={isAdmin}
        onEditMember={(member: TeamMember) => setEditingUser(member)}
        onDeleteMember={(member: TeamMember) => setDeletingUser(member)}
      />

      {/* Invite Modal */}
      <InviteModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        onInviteSent={handleInviteSent}
      />

      {/* Edit User Modal */}
      <EditUserModal
        user={editingUser}
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        onSave={handleEditUser}
      />

      {/* Delete User Dialog */}
      <DeleteUserDialog
        user={deletingUser}
        isOpen={!!deletingUser}
        onClose={() => setDeletingUser(null)}
        onConfirm={handleDeleteUser}
      />
    </div>
  );
}
