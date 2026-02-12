'use client';

import { User } from '@/types/user';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1/auth';

// Storage keys
const PENDING_2FA_USER_KEY = 'pending_2fa_user';

// Types
export interface TwoFactorSecret {
  secret: string;
  qrCodeUrl: string;
  manualEntryKey: string;
}

export interface BackupCodes {
  codes: string[];
  createdAt: string;
}

export const twoFactor = {
  /**
   * Generate a new 2FA secret for setup
   * Requires authenticated user (auth_token cookie)
   */
  async generateSecret(): Promise<TwoFactorSecret> {
    const response = await fetch(`${API_URL}/2fa/generate`, {
      method: 'POST',
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('2FA generate error:', error);
      throw new Error(error.detail || 'Failed to generate 2FA secret');
    }

    return response.json();
  },

  /**
   * Verify a 6-digit TOTP code during login
   * Uses 2fa_token cookie set during login
   */
  async verifyCode(code: string): Promise<User> {
    const response = await fetch(`${API_URL}/2fa/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('2FA verify error:', error);
      throw new Error(error.detail || 'Invalid 2FA code');
    }

    // Backend returns UserResponse + sets auth_token cookie
    return response.json();
  },

  /**
   * Enable 2FA for a user after successful verification
   */
  async enable2FA(userId: string): Promise<BackupCodes> {
    const response = await fetch(`${API_URL}/2fa/enable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('2FA enable error:', error);
      throw new Error(error.detail || 'Failed to enable 2FA');
    }

    return response.json();
  },

  /**
   * Disable 2FA for a user (requires password confirmation)
   */
  async disable2FA(userId: string, password: string): Promise<boolean> {
    const response = await fetch(`${API_URL}/2fa/disable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, password }),
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('2FA disable error:', error);
      throw new Error(error.detail || 'Failed to disable 2FA');
    }

    return true;
  },

  /**
   * Store pending 2FA user ID for verification flow
   */
  setPending2FAUserId(userId: string): void {
    sessionStorage.setItem(PENDING_2FA_USER_KEY, userId);
  },

  /**
   * Get pending 2FA user ID
   */
  getPending2FAUserId(): string | null {
    return sessionStorage.getItem(PENDING_2FA_USER_KEY);
  },

  /**
   * Clear pending 2FA user after successful verification
   */
  clearPending2FAUser(): void {
    sessionStorage.removeItem(PENDING_2FA_USER_KEY);
  },
};
