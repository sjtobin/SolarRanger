import { TeamMember, TeamStats, TeamInvitation, UserRole, OnlineStatus } from '@/types/team';

// Base URL — assuming team routes are mounted at /api/v1/team
// Trailing slash is important: avoids 307 redirect from Nginx (FastAPI route ends with '/')
const API_URL = (process.env.NEXT_PUBLIC_AUTH_API_URL || '/api/v1/auth').replace(/\/auth$/, '/team');

// Mock data for endpoints that don't exist on the backend yet
const INVITES_KEY = 'ecoscout_invites';

// Utility to calculate time ago
function timeAgo(dateString: string | null): string {
  if (!dateString) return 'Never';
  
  const date = new Date(dateString);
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
    try {
      // The current backend returns simple Invite objects (email, status). We'll try fetching it.
      const response = await fetch(`${API_URL}/invitations`, {
        method: 'GET',
        credentials: 'include',
      });
  
      if (response.ok) {
        const backendInvites = await response.json();
        return backendInvites.map((inv: any, idx: number) => ({
          id: inv.id || `inv-${idx}`,
          email: inv.email,
          role: inv.role || 'user',
          invitedBy: inv.invitedBy || 'Admin',
          invitedAt: inv.invitedAt || new Date().toISOString(),
          status: inv.status || 'pending',
        }));
      }
    } catch (e) {
      console.warn("Failed to fetch real invitations, falling back to mock");
    }

    // Fallback Mock
    const stored = localStorage.getItem(INVITES_KEY);
    return stored ? JSON.parse(stored) : [];
  },

  /**
   * Invite a new colleague
   * POST /api/v1/team/invite
   */
  async inviteColleague(email: string, role: UserRole): Promise<TeamInvitation> {
    try {
      const response = await fetch(`${API_URL}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }), // Basic backend only takes email currently
        credentials: 'include',
      });
  
      if (response.ok) {
        const inv = await response.json();
        return {
          id: inv.id || `inv-${Date.now()}`,
          email: inv.email,
          role: role,
          invitedBy: 'Admin',
          invitedAt: new Date().toISOString(),
          status: 'pending'
        };
      }
    } catch (e) {
      console.warn("Real invite endpoint failed, adding to mock storage");
    }

    // Fallback Mock
    const invites = await this.getInvitations();
    if (invites.find((i) => i.email === email && i.status === 'pending')) {
      throw new Error('User already has a pending invitation');
    }
    
    const newInvite: TeamInvitation = {
      id: `inv${Date.now()}`,
      email,
      role,
      invitedBy: 'current_user',
      invitedAt: new Date().toISOString(),
      status: 'pending',
    };
    
    invites.push(newInvite);
    localStorage.setItem(INVITES_KEY, JSON.stringify(invites));
    return newInvite;
  },

  /**
   * Remove a member from the team
   * (Mocked since DELETE /api/v1/team/{memberId} doesn't exist)
   */
  async removeMember(memberId: string): Promise<void> {
    console.warn("Remove member is mocked locally (endpoint missing)");
    return new Promise(resolve => setTimeout(resolve, 500));
  },

  /**
   * Update team member details
   * (Mocked since PATCH /api/v1/team/{memberId} doesn't exist)
   */
  async updateUser(memberId: string, data: Partial<Pick<TeamMember, 'fullName' | 'role'>>): Promise<TeamMember> {
    console.warn("Update member is mocked locally (endpoint missing)");
    return new Promise(resolve => setTimeout(() => {
        resolve({
            id: memberId,
            fullName: data.fullName || 'Updated User',
            email: 'updated@ecoscout.io',
            avatarUrl: null,
            role: data.role || 'user',
            lastActive: 'Just now',
            status: 'online',
            joinedAt: new Date().toISOString()
        });
    }, 500));
  },

  /**
   * Real-time status updates via WebSocket
   * WS /ws/status
   */
  subscribeToStatusUpdates(onUpdate: (memberId: string, status: OnlineStatus) => void): () => void {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/status`;
    
    let ws: WebSocket | null = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      const pingInterval = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 30000);
      
      ws!.addEventListener('close', () => clearInterval(pingInterval));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'status_update' && data.userId && data.status) {
          onUpdate(data.userId, data.status as OnlineStatus);
        }
      } catch (err) {
        console.error('WebSocket parsing error:', err);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket connection error:', error);
    };

    return () => {
      if (ws) {
        ws.close();
        ws = null;
      }
    };
  },
};
