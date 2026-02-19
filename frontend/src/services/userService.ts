import { type UserResponse } from '@/types/user';

// Base URL — strips /auth suffix if present in NEXT_PUBLIC_API_URL
const BASE_URL = 'http://localhost:8000/api/v1';
const API_URL = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL
  ? process.env.NEXT_PUBLIC_API_URL.replace(/\/auth$/, '')
  : BASE_URL;

export const userService = {
  /**
   * Update profile fields (fullName and/or locale)
   * PATCH /api/v1/users/me
   */
  async updateProfile(data: { fullName?: string; locale?: 'en' | 'de' | 'fr' }): Promise<UserResponse> {
    const response = await fetch(`${API_URL}/users/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to update profile');
    }

    return response.json();
  },

  /**
   * Upload avatar image
   * POST /api/v1/users/me/avatar
   * Accepted: image/jpeg, image/png, image/webp (max ~5MB)
   */
  async uploadAvatar(file: File): Promise<{ avatarUrl: string }> {
    const formData = new FormData();
    formData.append('avatar', file);

    const response = await fetch(`${API_URL}/users/me/avatar`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
      // Note: Do NOT set Content-Type header — browser sets it with boundary automatically
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || error.message || 'Failed to upload avatar');
    }

    return response.json(); // { avatarUrl: "..." }
  },

  /**
   * Delete user account
   * DELETE /api/v1/users/me
   */
  async deleteAccount(confirmation: string): Promise<void> {
    const response = await fetch(`${API_URL}/users/me`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation }),
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || error.message || 'Failed to delete account');
    }

    // Clear client-side auth state
    document.cookie = 'auth_token=; Max-Age=0; path=/;';
  },
};
