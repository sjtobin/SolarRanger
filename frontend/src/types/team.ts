import type { UserRole } from './user';

export type OnlineStatus = 'online' | 'offline' | 'away';

// Re-export UserRole for convenience
export type { UserRole };

export interface TeamMember {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
  department: string;
  lastActive: string; // ISO date string or relative like "Just now"
  status: OnlineStatus;
  joinedAt: string;
}

export interface TeamStats {
  totalMembers: number;
  onlineNow: number;
  pendingInvites: number;
}

export interface TeamInvitation {
  id: string;
  email: string;
  role: UserRole;
  invitedBy: string;
  invitedAt: string;
  status: 'pending' | 'accepted' | 'expired';
}
