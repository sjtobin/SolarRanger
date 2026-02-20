/**
 * Mock Assessment Service
 * 
 * Uses localStorage to simulate backend API.
 * When backend is ready, replace this with apiAssessmentService.ts
 * 
 * @see IAssessmentService for API contract
 */

import type { 
  SavedAssessment, 
  CreateAssessmentInput, 
  IAssessmentService 
} from '@/types/assessment';
import { generateMockData } from './mockDashboardData';

const STORAGE_KEY = 'ecoscout_saved_assessments';

/**
 * Generate unique ID (UUID v4 format)
 */
function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Get assessments from localStorage
 */
function getFromStorage(): SavedAssessment[] {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
}

/**
 * Save assessments to localStorage
 */
function saveToStorage(assessments: SavedAssessment[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(assessments));
}

/**
 * Mock implementation of AssessmentService
 * Stores data in localStorage for persistence
 */
class MockAssessmentService implements IAssessmentService {
  /**
   * Get all saved assessments
   */
  async list(): Promise<SavedAssessment[]> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 100));
    return getFromStorage().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  /**
   * Create a new assessment
   */
  async create(input: CreateAssessmentInput): Promise<SavedAssessment> {
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Generate calculated data using mock formula
    const data = generateMockData(input.areaHectares);

    const newAssessment: SavedAssessment = {
      id: generateId(),
      name: input.name,
      areaHectares: input.areaHectares,
      centerLat: input.centerLat,
      centerLng: input.centerLng,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      // Calculated results
      systemSizeKW: data.solar.systemSizeKW,
      annualEnergyMWh: data.solar.totalAnnualEnergy / 1000,
      annualRevenue: data.financial.annualRevenue,
      paybackYears: data.financial.paybackPeriod,
      co2SavingsTons: data.financial.co2Savings,
    };

    const assessments = getFromStorage();
    assessments.push(newAssessment);
    saveToStorage(assessments);

    return newAssessment;
  }

  /**
   * Get assessment by ID
   */
  async getById(id: string): Promise<SavedAssessment | null> {
    await new Promise((resolve) => setTimeout(resolve, 50));
    const assessments = getFromStorage();
    return assessments.find((a) => a.id === id) || null;
  }

  /**
   * Delete assessment by ID
   */
  async delete(id: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const assessments = getFromStorage();
    const filtered = assessments.filter((a) => a.id !== id);
    saveToStorage(filtered);
  }
}

// Export singleton instance
export const assessmentService: IAssessmentService = new MockAssessmentService();
