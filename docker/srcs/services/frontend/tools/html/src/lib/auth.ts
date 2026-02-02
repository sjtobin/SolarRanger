import { User } from '@/types/user';

// Mock storage keys
const USERS_KEY = 'ecoscout_users';
const CURRENT_USER_KEY = 'ecoscout_current_user';
const TOKEN_KEY = 'auth_token';

// Type definitions for auth operations
interface RegisterData {
  fullName: string;
  email: string;
  password: string;
}

interface LoginData {
  email: string;
  password: string;
}

interface StoredUser extends User {
  password: string;
}

// Delay to simulate API
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const auth = {
  async register(data: RegisterData): Promise<User> {
    await delay(800);
    
    // Get existing users
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    
    // Check if email exists
    if (users.find((u: StoredUser) => u.email === data.email)) {
      throw new Error('Email already exists');
    }

    // Create new user - First user becomes Admin!
    const isFirstUser = users.length === 0;
    const newUser: User = {
      id: Math.random().toString(36).substr(2, 9),
      fullName: data.fullName,
      email: data.email,
      role: isFirstUser ? 'admin' : 'user', // First user is Admin!
      locale: 'en',
      createdAt: new Date().toISOString(),
      avatarUrl: null,
      oauthProvider: null,
      totpEnabled: false,
      isActive: true,
      isVerified: false,
      isOnline: true,
      lastSeen: new Date().toISOString(),
      updatedAt: null
    } as User;

    // Save user
    users.push({ ...newUser, password: data.password }); // In real app, hash password!
    localStorage.setItem(USERS_KEY, JSON.stringify(users));

    // Auto login removed - user must login manually
    // this.setSession(newUser);
    return newUser;
  },

  async login(data: LoginData): Promise<User> {
    await delay(800);

    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    const user = users.find((u: StoredUser) => u.email === data.email && u.password === data.password);

    if (!user) {
      throw new Error('Invalid credentials');
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _, ...userWithoutPassword } = user;
    this.setSession(userWithoutPassword);
    return userWithoutPassword;
  },

  async logout(): Promise<void> {
    await delay(300);
    localStorage.removeItem(CURRENT_USER_KEY);
    // Remove cookie
    document.cookie = `${TOKEN_KEY}=; path=/; max-age=0`;
  },

  async getCurrentUser(): Promise<User | null> {
    // Check if cookie exists
    const hasToken = document.cookie.split(';').some((item) => item.trim().startsWith(`${TOKEN_KEY}=`));
    if (!hasToken) return null;

    const userStr = localStorage.getItem(CURRENT_USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  },

  setSession(user: User) {
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
    // Set cookie for middleware
    document.cookie = `${TOKEN_KEY}=mock_jwt_${user.id}; path=/; max-age=86400`; // 1 day
  }
};
