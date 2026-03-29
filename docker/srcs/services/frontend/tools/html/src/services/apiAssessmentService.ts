import type { 
  SavedAssessment, 
  CreateAssessmentInput, 
  IAssessmentService 
} from '@/types/assessment';

const API_BASE = '/api/v1/users/me/assessments';

class ApiAssessmentService implements IAssessmentService {
  async list(options?: { offset?: number; limit?: number }): Promise<SavedAssessment[]> {
    const url = new URL(API_BASE, window.location.origin);
    if (options?.offset !== undefined) {
      url.searchParams.set('offset', String(options.offset));
    }
    if (options?.limit !== undefined) {
      url.searchParams.set('limit', String(options.limit));
    }

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch assessments');
    const data = await res.json();
    return data;
  }

  async create(input: CreateAssessmentInput): Promise<SavedAssessment> {
    // We construct the payload matching AssessmentCreate schema
    const payload = {
      name: input.name,
      areaHectares: input.areaHectares,
      centerLat: input.centerLat,
      centerLng: input.centerLng,
      
      systemSizeKW: input.systemSizeKW ?? 0,
      annualEnergyMWh: input.annualEnergyMWh ?? 0,
      investmentCost: input.investmentCost ?? 0,
      annualRevenue: input.annualRevenue ?? 0,
      paybackYears: input.paybackYears ?? 0,
      roiPercent: input.roiPercent ?? 0,
      co2SavingsTons: input.co2SavingsTons ?? 0,
      monthlyData: input.monthlyData ?? [],
      polygon: input.polygon,
      overlayUrls: input.overlayUrls,
      overlayBBox: input.overlayBBox,
      legend: input.legend,
    };

    const res = await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error('Failed to save assessment');
    return res.json();
  }

  async getById(id: string): Promise<SavedAssessment | null> {
    // Optimistic fallback: list all and find (since we don't have a GET /id endpoint)
    const all = await this.list();
    return all.find(a => a.id === id) || null;
  }

  async delete(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete assessment');
  }
}

export const assessmentService: IAssessmentService = new ApiAssessmentService();
