import { TeamMember, TeamStats, TeamInvitation, UserRole, OnlineStatus } from '@/types/team';

// Base URL — assuming team routes are mounted at /api/v1/team
// Trailing slash is important: avoids 307 redirect from Nginx (FastAPI route ends with '/')
const API_URL = (process.env.NEXT_PUBLIC_AUTH_API_URL || '/api/v1/auth').replace(/\/auth$/, '/team');



// Utility to calculate time ago
function timeAgo(dateString: string | null): string {
  if (!dateString) return 'Never';
  
  // Ensure UTC parsing by appending 'Z' if it's missing (PostgreSQL fallback)
  const utcDateString = dateString.endsWith('Z') ? dateString : `${dateString}Z`;
  const date = new Date(utcDateString);
  const now = new Date();
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  
  if (seconds < 60) return 'Just now';
  
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min${minutes !== 1 ? 's' : ''} ago`;
  
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  
  const days = Math.round(hours / 24);
  return `${days} day${days !== 1 ? 's' : ''} ago`;
}

export const teamService = {
  /**
   * Get all team members
   * GET /api/v1/team
   */
  async getMembers(): Promise<TeamMember[]> {
    const response = await fetch(`${API_URL}/`, {    // trailing slash avoids Nginx 307 redirect
      method: 'GET',
      credentials: 'include',
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('Unauthorized');
      }
      throw new Error('Failed to fetch team members');
    }

    const users = await response.json();
    
    // Map backend User format to frontend TeamMember format
    return users.map((user: any) => ({
      id: user.id || user.email,
      fullName: user.fullName || 'Unknown User',
      email: user.email,
      avatarUrl: user.avatarUrl || null,
      role: user.role === 'admin' ? 'admin' : 'user',
      lastActive: timeAgo(user.lastSeen || user.updatedAt || user.createdAt),
      status: (user.isOnline ? 'online' : 'offline') as OnlineStatus,
      joinedAt: user.createdAt,
    }));
  },

  /**
   * Get team statistics
   * (Mocked since endpoint doesn't exist on backend)
   */
  async getStats(): Promise<TeamStats> {
    try {
      const members = await this.getMembers();
      const invites = await this.getInvitations();
      
      return {
        totalMembers: members.length,
        onlineNow: members.filter((m) => m.status === 'online').length,
        pendingInvites: invites.filter((i) => i.status === 'pending').length,
      };
    } catch (e) {
      // Fallback if APIs fail
      return { totalMembers: 0, onlineNow: 0, pendingInvites: 0 };
    }
  },

  /**
   * Get pending invitations
   * GET /api/v1/team/invitations
   */
  async getInvitations(): Promise<TeamInvitation[]> {
    const response = await fetch(`${API_URL}/invitations`, {
      method: 'GET',
      credentials: 'include',
    });

    if (!response.ok) throw new Error('Failed to fetch invitations');

    const backendInvites = await response.json();
    return backendInvites.map((inv: any, idx: number) => ({
      id: inv.id || `inv-${idx}`,
      email: inv.email,
      role: inv.role || 'user',
      invitedBy: inv.invitedBy || 'Admin',
      invitedAt: inv.invitedAt || new Date().toISOString(),
      status: inv.status || 'pending',
    }));
  },

  /**
   * Invite a new colleague
   * POST /api/v1/team/invite
   */
  async inviteColleague(email: string, role: UserRole): Promise<TeamInvitation> {
    const response = await fetch(`${API_URL}/invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, role }),
      credentials: 'include',
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const message = typeof err.detail === 'object' ? err.detail.message : (err.detail || err.message);
      throw new Error(message || 'Failed to send invitation');
    }

    const inv = await response.json();
    return {
      id: inv.id || `inv-${Date.now()}`,
      email: inv.email,
      role,
      invitedBy: 'Admin',
      invitedAt: new Date().toISOString(),
      status: 'pending',
    };
  },

  /**
   * Remove a member from the team
   * DELETE /api/v1/admin/users/{memberId}
   */
  // TODO: change endpoint to /me and add header admin: True
  // TODO: does the current endpoint also have to be hit?
  // TODO: should i rather add call to /me rather than replacing?
//  async removeMember(memberId: string): Promise<void> {
//    const ADMIN_URL = (process.env.NEXT_PUBLIC_AUTH_API_URL || '/api/v1/auth').replace(/\/auth$/, '/admin');
//  
//  
//    const responseMe = await fetch(`/me`, {
//      method: 'DELETE',
//      headers: {
//	'Content-Type': 'application/json',
//      	'admin': 'true',
//	'user-id': memberId,
//      },
//      credentials: 'include',
//    });
//    // TODO: errors
//    if (responseMe.ok && responseMe.status == 200) {
//
//	    const response = await fetch(`${ADMIN_URL}/users/${memberId}`, {
//	      method: 'DELETE',
//	      credentials: 'include',
//	    });
//	    if (!response.ok && response.status !== 204) {
//	      const err = await response.json().catch(() => ({}));
//	      const message = typeof err.detail === 'object' ? err.detail.message : (err.detail || err.message);
//	      throw new Error(message || 'Failed to remove member');
//	    }
//	  },
//    }
async removeMember(memberId: string): Promise<void> {
  const ADMIN_URL = (process.env.NEXT_PUBLIC_AUTH_API_URL || '/api/v1/auth').replace(/\/auth$/, '/admin');

  const responseMe = await fetch(`/me`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'admin': 'true',
      'user-id': memberId,
    },
    credentials: 'include',
  });

  if (!responseMe.ok) {
    const err = await responseMe.json().catch(() => ({}));
    const message = typeof err.detail === 'object' ? err.detail.message : (err.detail || err.message);
    throw new Error(message || 'Failed to remove data');
  }

  const response = await fetch(`${ADMIN_URL}/users/${memberId}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!response.ok && response.status !== 204) {
    const err = await response.json().catch(() => ({}));
    const message = typeof err.detail === 'object' ? err.detail.message : (err.detail || err.message);
    throw new Error(message || 'Failed to remove member');
  }
},


  /**
   * Update team member role
   * PATCH /api/v1/admin/users/{memberId}
   */
  async updateUser(memberId: string, data: Partial<Pick<TeamMember, 'fullName' | 'role'>>): Promise<TeamMember> {
    const ADMIN_URL = (process.env.NEXT_PUBLIC_AUTH_API_URL || '/api/v1/auth').replace(/\/auth$/, '/admin');
    const response = await fetch(`${ADMIN_URL}/users/${memberId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: data.role }),
      credentials: 'include',
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const message = typeof err.detail === 'object' ? err.detail.message : (err.detail || err.message);
      throw new Error(message || 'Failed to update member');
    }
    const user = await response.json();
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      avatarUrl: user.avatarUrl || null,
      role: user.role === 'admin' ? 'admin' : 'user',
      lastActive: timeAgo(user.lastSeen || user.updatedAt || user.createdAt),
      status: (user.isOnline ? 'online' : 'offline') as OnlineStatus,
      joinedAt: user.createdAt,
    };
  },

};
