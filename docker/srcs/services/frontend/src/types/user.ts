// User and authentication types

export type UserRole = 'admin' | 'user';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl: string | null;
  locale: 'en' | 'de' | 'fr';
  oauthProvider: string | null;
  totpEnabled: boolean;
  isActive: boolean;
  isVerified: boolean;
  isOnline: boolean;
  lastSeen: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface LoginEvent {
  id: string;
  timestamp: string;
  ipAddress: string;
  userAgent: string;
  success: boolean;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}


export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  locale?: 'en' | 'de' | 'fr';
}

export interface LoginRequest {
  email: string;
  password: string;
  totpCode?: string;
}

// Aliases for compatibility with authService
export type UserCreate = RegisterRequest;
export type UserLogin = LoginRequest;
export type UserResponse = User;

