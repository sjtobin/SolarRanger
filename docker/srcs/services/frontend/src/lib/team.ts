import { TeamMember, TeamStats, TeamInvitation, UserRole, OnlineStatus } from '@/types/team';

// Mock storage keys
const TEAM_KEY = 'ecoscout_team';
const INVITES_KEY = 'ecoscout_invites';

// Delay to simulate API
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Hardcoded mock team members (from prototype)
const MOCK_TEAM_MEMBERS: TeamMember[] = [
  {
    id: '1',
    fullName: 'Sarah Chen',
    email: 'sarah.chen@ecoscout.io',
    avatarUrl: 'https://i.pravatar.cc/150?u=sarah',
    role: 'admin',
    department: 'Engineering',
    lastActive: 'Just now',
    status: 'online',
    joinedAt: '2024-01-15',
  },
  {
    id: '2',
    fullName: 'Marcus Thorne',
    email: 'marcus.t@ecoscout.io',
    avatarUrl: 'https://i.pravatar.cc/150?u=marcus',
    role: 'user',
    department: 'Analysis',
    lastActive: '12 mins ago',
    status: 'online',
    joinedAt: '2024-02-20',
  },
  {
    id: '3',
    fullName: 'Elena Rodriguez',
    email: 'elena.r@ecoscout.io',
    avatarUrl: 'https://i.pravatar.cc/150?u=elena',
    role: 'user',
    department: 'Project Mgmt',
    lastActive: '2 hours ago',
    status: 'offline',
    joinedAt: '2024-03-10',
  },
  {
    id: '4',
    fullName: 'David Kim',
    email: 'david.kim@ecoscout.io',
    avatarUrl: 'https://i.pravatar.cc/150?u=david',
    role: 'admin',
    department: 'Operations',
    lastActive: '5 mins ago',
    status: 'away',
    joinedAt: '2023-11-05',
  },
  {
    id: '5',
    fullName: 'Olivia Sterne',
    email: 'olivia.s@ecoscout.io',
    avatarUrl: 'https://i.pravatar.cc/150?u=olivia',
    role: 'user',
    department: 'Analysis',
    lastActive: '1 hour ago',
    status: 'offline',
    joinedAt: '2024-04-01',
  },
];

// Mock pending invitations
const MOCK_INVITATIONS: TeamInvitation[] = [
  {
    id: 'inv1',
    email: 'newuser@example.com',
    role: 'user',
    invitedBy: '1',
    invitedAt: '2025-01-15',
    status: 'pending',
  },
  {
    id: 'inv2',
    email: 'another@example.com',
    role: 'user',
    invitedBy: '4',
    invitedAt: '2025-01-17',
    status: 'pending',
  },
  {
    id: 'inv3',
    email: 'third@example.com',
    role: 'admin',
    invitedBy: '1',
    invitedAt: '2025-01-18',
    status: 'pending',
  },
];

export const teamService = {
  async getMembers(): Promise<TeamMember[]> {
    await delay(500);
    
    // Get stored team or use mock
    const stored = localStorage.getItem(TEAM_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
    
    // Initialize with mock data
    localStorage.setItem(TEAM_KEY, JSON.stringify(MOCK_TEAM_MEMBERS));
    return MOCK_TEAM_MEMBERS;
  },

  async getStats(): Promise<TeamStats> {
    await delay(300);
    
    const members = await this.getMembers();
    const invites = await this.getInvitations();
    
    return {
      totalMembers: members.length,
      onlineNow: members.filter((m) => m.status === 'online').length,
      pendingInvites: invites.filter((i) => i.status === 'pending').length,
    };
  },

  async getInvitations(): Promise<TeamInvitation[]> {
    await delay(200);
    
    const stored = localStorage.getItem(INVITES_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
    
    localStorage.setItem(INVITES_KEY, JSON.stringify(MOCK_INVITATIONS));
    return MOCK_INVITATIONS;
  },

  async inviteColleague(email: string, role: UserRole): Promise<TeamInvitation> {
    await delay(800);
    
    const invites = await this.getInvitations();
    
    // Check if already invited
    if (invites.find((i) => i.email === email && i.status === 'pending')) {
      throw new Error('User already has a pending invitation');
    }
    
    const newInvite: TeamInvitation = {
      id: `inv${Date.now()}`,
      email,
      role,
      invitedBy: 'current_user', // In real app, get from auth
      invitedAt: new Date().toISOString(),
      status: 'pending',
    };
    
    invites.push(newInvite);
    localStorage.setItem(INVITES_KEY, JSON.stringify(invites));
    
    return newInvite;
  },

  async removeMember(memberId: string): Promise<void> {
    await delay(500);
    
    const members = await this.getMembers();
    const filtered = members.filter((m) => m.id !== memberId);
    localStorage.setItem(TEAM_KEY, JSON.stringify(filtered));
  },

  async updateMemberRole(memberId: string, newRole: UserRole): Promise<TeamMember> {
    await delay(500);
    
    const members = await this.getMembers();
    const member = members.find((m) => m.id === memberId);
    
    if (!member) {
      throw new Error('Member not found');
    }
    
    member.role = newRole;
    localStorage.setItem(TEAM_KEY, JSON.stringify(members));
    
    return member;
  },

  async updateUser(memberId: string, data: Partial<Pick<TeamMember, 'fullName' | 'department' | 'role'>>): Promise<TeamMember> {
    await delay(500);
    
    const members = await this.getMembers();
    const memberIndex = members.findIndex((m) => m.id === memberId);
    
    if (memberIndex === -1) {
      throw new Error('Member not found');
    }
    
    // Update fields
    if (data.fullName) members[memberIndex].fullName = data.fullName;
    if (data.department) members[memberIndex].department = data.department;
    if (data.role) members[memberIndex].role = data.role;
    
    localStorage.setItem(TEAM_KEY, JSON.stringify(members));
    
    return members[memberIndex];
  },

  // Mock real-time status updates (simulated)
  subscribeToStatusUpdates(onUpdate: (memberId: string, status: OnlineStatus) => void): () => void {
    const interval = setInterval(() => {
      // Randomly update a member's status every 30 seconds
      const statuses: OnlineStatus[] = ['online', 'offline', 'away'];
      const randomMemberId = String(Math.floor(Math.random() * 5) + 1);
      const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];
      onUpdate(randomMemberId, randomStatus);
    }, 30000);
    
    return () => clearInterval(interval);
  },
};
