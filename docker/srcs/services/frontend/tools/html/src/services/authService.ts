import { type UserLogin, type UserCreate, type UserResponse } from '@/types/user';
import { auth } from '@/lib/auth';

const API_URL = process.env.NEXT_PUBLIC_AUTH_API_URL || '/api/v1/auth';

export const authService = {
  async register(data: UserCreate): Promise<UserResponse> {
    const response = await fetch(`${API_URL}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (response.status === 404) {
      // TODO(auth-live): remove mock fallback once backend auth routes are available.
      // Real endpoint expected: POST /api/v1/auth/register
      return auth.register(data);
    }

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error_key || error.message || error.detail || 'Registration failed');
    }

    return response.json();
  },

  async login(data: UserLogin): Promise<UserResponse | { require2fa: boolean; userId: string }> {
    const response = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      credentials: 'include', // Important for cookies
    });

    // 202 = 2FA required (backend returns { require2fa, userId })
    if (response.status === 202) {
      return response.json();
    }

    if (response.status === 404) {
      // TODO(auth-live): remove mock fallback once backend auth routes are available.
      // Real endpoint expected: POST /api/v1/auth/login
      return auth.login(data);
    }

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error_key || error.message || error.detail || 'Login failed');
    }

    return response.json();
  },

  async logout(): Promise<void> {
    try {
      const response = await fetch(`${API_URL}/logout`, {
        method: 'POST',
        credentials: 'include',
      });
      if (response.status === 404) {
        // TODO(auth-live): remove mock fallback once backend auth routes are available.
        // Real endpoint expected: POST /api/v1/auth/logout
        await auth.logout();
      } else if (!response.ok) {
        // Backend responded but not successfully; preserve dev usability.
        await auth.logout();
      }
    } catch {
      // Backend unreachable — preserve dev usability via mock fallback.
      await auth.logout();
    }
    // Always delete cookie client-side as fallback
    document.cookie = 'auth_token=; Max-Age=0; path=/;';
  },

  async getMe(): Promise<UserResponse> {
    const response = await fetch(`${API_URL}/me`, {
      method: 'GET',
      credentials: 'include',
    });

    if (response.status === 404) {
      // TODO(auth-live): remove mock fallback once backend auth routes are available.
      // Real endpoint expected: GET /api/v1/auth/me
      const user = await auth.getCurrentUser();
      if (user) return user;
      throw new Error('Not authenticated');
    }

    if (!response.ok) {
      throw new Error('Not authenticated');
    }

    return response.json();
  },
};
