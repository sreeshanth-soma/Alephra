import { idbStorage } from './idb-storage';

export interface ExtractedMedicines {
  medicines: Array<{
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
    instructions?: string;
  }>;
}

export interface PrescriptionRecord {
  id: string;
  reportData: string;
  summary: string;
  uploadedAt: Date;
  fileName: string;
  fileUrl?: string;
  fileType?: string;
  fileSize?: number;
  extractedData?: ExtractedMedicines;
  category?: string;
  status?: string;
  reportDate?: Date;
  isMetadata?: boolean;
}

export class PrescriptionStorage {
  private readonly STORAGE_KEY = 'medscan_prescriptions';
  private cache: PrescriptionRecord[] | null = null;
  private cacheTimestamp: number = 0;
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes cache
  private pendingRequest: Promise<PrescriptionRecord[]> | null = null;
  private isHydrated = false;

  constructor() {
    // Cannot hydrate async in constructor. 
    // Hydration happens lazily in getAllPrescriptions or savePrescription.
  }

  // Hydrate cache from IDB (Async)
  private async hydrateFromIDB() {
    if (typeof window !== 'undefined') {
      try {
        const stored = await idbStorage.get<any[]>(this.STORAGE_KEY);
        if (stored && Array.isArray(stored)) {
          console.log(`📦 Hydrated ${stored.length} reports from IndexedDB`);
          // Convert date strings back to Date objects
          this.cache = stored.map((p: any) => ({
            ...p,
            uploadedAt: new Date(p.uploadedAt),
            reportDate: p.reportDate ? new Date(p.reportDate) : undefined
          }));
          this.cacheTimestamp = Date.now(); 
        } else {
            // Optional: Try localStorage migration if IDB empty? 
            // For now, let's start fresh or rely on server fetch.
        }
      } catch (e) {
        console.error("Failed to hydrate from IndexedDB", e);
      }
    }
  }

  // Save prescription (with server sync if user is logged in)
  async savePrescription(
    reportData: string, 
    summary: string, 
    fileName: string,
    fileUrl?: string,
    fileType?: string,
    fileSize?: number,
    extractedData?: any
  ): Promise<PrescriptionRecord | null> {
    const newPrescription: PrescriptionRecord = {
      id: this.generateId(),
      reportData,
      summary,
      uploadedAt: new Date(),
      fileName,
      fileUrl,
      fileType,
      fileSize,
      extractedData,
      category: 'General'
    };

    // Try to save to server first
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', // Include session cookies
        body: JSON.stringify({
          fileName,
          fileUrl,
          fileType,
          fileSize,
          reportText: reportData,
          summary,
          extractedData,
          reportDate: new Date().toISOString(),
          category: 'General'
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const isDev = process.env.NODE_ENV !== 'production';
        if (isDev) console.log('Report saved to server:', data.report.id);
        
        // Invalidate cache to force fresh fetch next time?
        // Or update cache locally?
        // Updating locally is faster.
        
        // Update local storage with server ID
        newPrescription.id = data.report.id;
        await this.saveToLocalCache(newPrescription);
        return newPrescription;
      } else {
        // Server failed, save locally
        console.warn('Server save failed, using local cache');
        await this.saveToLocalCache(newPrescription);
        return newPrescription;
      }
    } catch (error) {
      // Network error, save locally
      console.error('Network error, saving locally:', error);
      await this.saveToLocalCache(newPrescription);
      return newPrescription;
    }
  }

  // Save to IDB cache
  private async saveToLocalCache(prescription: PrescriptionRecord): Promise<void> {
    if (typeof window === 'undefined') return;
    
    // We need to fetch current cache (from IDB or memory)
    // If not hydrated, hydrate first? 
    // Actually, saveToLocalCache is usually called after we have data.
    // Let's assume this.cache is partial?
    // Safer: Read from IDB, append, Write.
    try {
        const stored = await idbStorage.get<any[]>(this.STORAGE_KEY) || [];
        const prescriptions = stored;

        // Add new prescription to start
        prescriptions.unshift({
        ...prescription,
        uploadedAt: prescription.uploadedAt.toISOString(), // Store dates as strings
        reportDate: prescription.reportDate ? prescription.reportDate.toISOString() : undefined
        });

        // Limit local history to 50
        if (prescriptions.length > 50) {
        prescriptions.splice(50);
        }

        // Update memory cache
        this.cache = prescriptions.map((p: any) => ({
             ...p,
             uploadedAt: new Date(p.uploadedAt),
             reportDate: p.reportDate ? new Date(p.reportDate) : undefined
        }));
        this.cacheTimestamp = Date.now();

        await idbStorage.set(this.STORAGE_KEY, prescriptions);
        console.log('💾 Saved new report to IndexedDB');
    } catch (e) {
        console.error("Failed to save to IDB", e);
    }
  }

  // Add a report the server already saved (POST /api/reports/analyze) to the local cache.
  async addSavedReport(report: {
    id: string; fileName: string; fileUrl: string | null; fileType: string | null; fileSize: number | null;
    reportText: string; summary: string | null; extractedData: any; uploadDate: string; reportDate?: string;
    category: string | null; status: string;
  }): Promise<void> {
    await this.saveToLocalCache({
      id: report.id,
      reportData: report.reportText,
      summary: report.summary ?? '',
      uploadedAt: new Date(report.uploadDate),
      fileName: report.fileName,
      fileUrl: report.fileUrl ?? undefined,
      fileType: report.fileType ?? undefined,
      fileSize: report.fileSize ?? undefined,
      extractedData: report.extractedData ?? undefined,
      category: report.category ?? 'General',
      status: report.status,
      reportDate: report.reportDate ? new Date(report.reportDate) : undefined,
    });
  }

  // Get all prescriptions from IDB (now just returns cache)
  getAllPrescriptionsLocal(): PrescriptionRecord[] {
    return this.cache || [];
  }

  // Get all prescriptions (server + IDB hybrid with caching)
  async getAllPrescriptions(fetchFull: boolean = false): Promise<PrescriptionRecord[]> {
    
    // Ensure IDB hydration is done
    if (!this.isHydrated) {
        await this.hydrateFromIDB();
        this.isHydrated = true;
    }

    const now = Date.now();
    
    // Check if cache actually has full data
    const isCacheFull = this.cache && this.cache.length > 0 && (!!this.cache[0].fileUrl || !!this.cache[0].reportData);
    
    // Use cache if:
    // 1. We only want metadata (!fetchFull) AND cache exists
    // 2. OR We want full data AND cache HAS full data
    const canUseCache = this.cache && (now - this.cacheTimestamp) < this.CACHE_DURATION && (!fetchFull || isCacheFull);

    if (canUseCache) {
      console.log('📦 Returning from cache:', this.cache!.length, 'reports');
      return this.cache!;
    }

    // Existing pending request check...
    if (this.pendingRequest && !fetchFull) {
        return this.pendingRequest;
    }

    this.pendingRequest = this.fetchPrescriptions(fetchFull);
    try {
      const result = await this.pendingRequest;
      return result;
    } finally {
      this.pendingRequest = null;
    }
  }

  private async fetchPrescriptions(fetchFull: boolean): Promise<PrescriptionRecord[]> {
    try {
      // Try to fetch from server with 60s timeout (increased for full data load)
      console.log(`🌐 Fetching reports from /api/reports?full=${fetchFull}...`);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);
      
      const response = await fetch(`/api/reports?full=${fetchFull}`, {
        credentials: 'include', 
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        
        // Transform dates
        const serverReports = data.reports.map((report: any) => ({
          id: report.id,
          fileName: report.fileName,
          fileUrl: report.fileUrl,
          fileType: report.fileType, 
          fileSize: report.fileSize,
          reportData: report.reportText || '',
          summary: report.summary,
          extractedData: report.extractedData,
          uploadedAt: new Date(report.uploadDate),
          reportDate: report.reportDate ? new Date(report.reportDate) : undefined,
          category: report.category || 'General',
          status: report.status || 'processed',
          isMetadata: !fetchFull 
        }));

        this.cache = serverReports;
        this.cacheTimestamp = Date.now();
        
        // Cache to IDB
        if (typeof window !== 'undefined') {
          // Fire and forget
          idbStorage.set(this.STORAGE_KEY, serverReports).then(() => {
              console.log('💾 Cached to IndexedDB');
          }).catch(e => console.error("Failed to save to IDB", e));
        }
        return serverReports;
      }
      
      throw new Error(`Response status: ${response.status}`);
      
    } catch (error) {
      console.error('❌ Network error:', error);
      // Fallback to cache (IDB already hydrated)
      if (this.cache) return this.cache;
      return [];
    }
  }

  // Invalidate cache (call this after creating/deleting reports)
  invalidateCache(): void {
    this.cache = null;
    this.cacheTimestamp = 0;
    this.isHydrated = false; 
    const isDev = process.env.NODE_ENV !== 'production';
    if (isDev) console.log('🗑️ Cache invalidated');
  }

  // Get prescription by ID with full report text (lazy loading)
  async getPrescriptionById(id: string): Promise<PrescriptionRecord | null> {
    try {
      // Try to fetch from server with full reportText
      const response = await fetch(`/api/reports/${id}`, {
        credentials: 'include' // Include session cookies
      });
      
      if (response.ok) {
        const data = await response.json();
        const report = data.report;
        return {
          id: report.id,
          reportData: report.reportText,
          summary: report.summary || report.reportText.substring(0, 250) + '...',
          uploadedAt: new Date(report.uploadDate),
          fileName: report.fileName,
          fileUrl: report.fileUrl,
          fileType: report.fileType,
          fileSize: report.fileSize,
          extractedData: report.extractedData,
          category: report.category,
        };
      } else if (response.status === 401) {
        // User not authenticated - fall back to cache/localStorage silently
        const isDev = process.env.NODE_ENV !== 'production';
        if (isDev) console.log('User not authenticated, using local cache for report:', id);
      }
    } catch (error) {
      // Suppress error for expected 401, log others
      const isDev = process.env.NODE_ENV !== 'production';
      if (isDev && !(error instanceof Error && error.message.includes('401'))) {
        console.error('Error fetching report by ID:', error);
      }
    }
    
    // Fallback to cache/localStorage
    const prescriptions = await this.getAllPrescriptions();
    return prescriptions.find(p => p.id === id) || null;
  }

  // Delete prescription
  async deletePrescription(id: string): Promise<void> {
    try {
      // Try to delete from server
      const response = await fetch(`/api/reports?id=${id}`, {
        method: 'DELETE',
        credentials: 'include' // Include session cookies
      });

      if (response.ok) {
        const isDev = process.env.NODE_ENV !== 'production';
        if (isDev) console.log('Report deleted from server');
        this.invalidateCache();
      }
    } catch (error) {
      console.error('Failed to delete from server:', error);
    }

    // Always delete from IDB too
    await this.forgetReport(id);
  }

  // Drop a report from this browser's copy of the list (IDB and memory), e.g. after the server deleted it.
  async forgetReport(id: string): Promise<void> {
    if (typeof window !== 'undefined') {
        const stored = await idbStorage.get<any[]>(this.STORAGE_KEY) || [];
        const filtered = stored.filter((p: any) => p.id !== id);
        await idbStorage.set(this.STORAGE_KEY, filtered);
        this.cache = filtered.map((p: any) => ({
            ...p,
            uploadedAt: new Date(p.uploadedAt),
            reportDate: p.reportDate ? new Date(p.reportDate) : undefined
        }));
    }
  }

  // Clear all prescriptions
  async clearAllPrescriptions(): Promise<void> {
    if (typeof window !== 'undefined') {
        await idbStorage.set(this.STORAGE_KEY, []);
    }
    this.invalidateCache();
  }

  // Generate unique ID
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Format date for display
  formatDate(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  // Get prescriptions count
  async getPrescriptionsCount(): Promise<number> {
    const prescriptions = await this.getAllPrescriptions();
    return prescriptions.length;
  }
}

export const prescriptionStorage = new PrescriptionStorage();
