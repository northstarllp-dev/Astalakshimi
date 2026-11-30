import type {
  SendOtpRequest,
  VerifyOtpRequest,
  CheckPhoneRequest,
  CheckPhoneResponse,
  AuthResponse,
  User,
  FullProfileView,
  CompleteRegistrationPayload,
  PresignedUploadRequest,
  PresignedUploadResponse,
  TopMatch,
  PaginatedMatches,
} from '@astalakshimi/types';
import type { PartnerPreferencesInput } from '@astalakshimi/validation';

// Use Next.js BFF Proxy for all client API requests
const API_BASE_URL = '/api/proxy';

/** Typed HTTP failure from the API / BFF proxy. */
export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const VERIFICATION_PENDING_RE =
  /verification pending|unlock after admin verification/i

/** True when the API blocked an interaction because the member is not verified yet. */
export function isVerificationPendingError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return err.status === 403 && VERIFICATION_PENDING_RE.test(err.message)
  }
  if (err instanceof Error) {
    return VERIFICATION_PENDING_RE.test(err.message)
  }
  return false
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('is_authenticated') === 'true' ? 'dummy_token' : null;
  }

  setToken(token?: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem('is_authenticated', 'true');
  }

  clearToken(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('is_authenticated');
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    // The Next.js proxy will attach the HTTP-only cookie automatically
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    // If endpoint starts with /api/auth, we bypass the proxy base URL
    // since we hit the Next.js auth routes directly.
    const url = endpoint.startsWith('/api/auth') 
      ? endpoint 
      : `${this.baseUrl}${endpoint}`;

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      const isAuthRoute = endpoint.includes('/auth/admin-login') || endpoint.includes('/auth/login') || endpoint.includes('/auth/verify-otp');
      
      if (!isAuthRoute) {
        this.clearToken();
        if (typeof window !== 'undefined') {
          const currentPath = window.location.pathname + window.location.search;
          // Clear httpOnly cookies too — localStorage alone leaves middleware thinking you're logged in.
          try {
            await fetch('/api/auth/logout', { method: 'POST' });
          } catch {
            /* best-effort */
          }
          if (currentPath.startsWith('/admin')) {
            if (!currentPath.startsWith('/admin/login')) {
              const callbackUrl = encodeURIComponent(currentPath);
              window.location.href = `/admin/login?callbackUrl=${callbackUrl}`;
            }
          } else if (!currentPath.startsWith('/login') && !currentPath.startsWith('/register')) {
            const callbackUrl = encodeURIComponent(currentPath);
            window.location.href = `/login?callbackUrl=${callbackUrl}`;
          }
        }
        throw new ApiError('Your session has expired. Please log in again.', 401);
      }
    }

    if (!response.ok) {
      let errorMessage = 'An unexpected error occurred';
      try {
        const errorData = await response.json();
        const rawMessage = errorData.message;
        if (Array.isArray(rawMessage)) {
          errorMessage = rawMessage.join(', ');
        } else if (typeof rawMessage === 'string' && rawMessage.length > 0) {
          errorMessage = rawMessage;
        }
        if (errorData.errors && Array.isArray(errorData.errors)) {
          const fieldErrors = errorData.errors.map((e: any) => `${e.field}: ${e.message}`).join(', ');
          errorMessage = `${errorMessage} (${fieldErrors})`;
        }
      } catch {
        errorMessage = `HTTP error ${response.status}: ${response.statusText}`;
      }
      throw new ApiError(errorMessage, response.status);
    }

    return response.json();
  }

  // --- Auth APIs ---
  auth = {
    checkPhone: (data: CheckPhoneRequest) =>
      this.request<CheckPhoneResponse>('/auth/check-phone', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    sendOtp: (data: SendOtpRequest) =>
      this.request<{ message: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    verifyOtp: async (data: VerifyOtpRequest): Promise<AuthResponse> => {
      // Hit the Next.js auth API route which sets the HTTP-only cookie
      const res = await this.request<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.setToken();
      return res;
    },

    getMe: () => this.request<{ user: User; hasProfile: boolean }>('/auth/me'),

    syncEnrollment: () =>
      fetch('/api/auth/sync-enrollment', { method: 'POST' }).then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Failed to sync enrollment');
        return data as { hasProfile: boolean };
      }),

    logout: async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      this.clearToken();
      // Drop cached profile so the next login never paints blob: avatar URLs.
      try {
        const { clearProfile } = await import('@/lib/profile-store');
        clearProfile();
      } catch {
        // ignore
      }
    },

    adminLogin: async (data: import('@astalakshimi/validation').AdminLoginInput): Promise<AuthResponse> => {
      const res = await this.request<AuthResponse>('/api/auth/admin-login', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      this.setToken();
      return res;
    },
  };

  // --- Media & S3 APIs ---
  media = {
    getUploadUrl: (data: PresignedUploadRequest) =>
      this.request<PresignedUploadResponse>('/media/upload-url', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    uploadMediaFile: async (file: File, purpose: PresignedUploadRequest['purpose']) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('purpose', purpose);
      return this.request<PresignedUploadResponse>('/media/upload', {
        method: 'POST',
        body: formData,
      });
    },

    uploadFileToS3: async (
      uploadUrl: string,
      file: File | Blob,
      contentType: string,
      purpose?: PresignedUploadRequest['purpose'],
    ): Promise<void> => {
      if (purpose && file instanceof File) {
        await this.media.uploadMediaFile(file, purpose);
        return;
      }

      const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
        },
        body: file,
      });

      if (!response.ok) {
        throw new Error(`Failed to upload file to S3: ${response.statusText}`);
      }
    },

    confirmVerification: (data: { method: 'selfie' | 'govt_id'; selfieS3Key?: string; govtIdType?: string; govtIdS3Key?: string }) =>
      this.request<{ success: boolean; verification: any }>('/media/confirm-verification', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    downloadHoroscope: () =>
      this.request<{ url: string; fileName: string | null }>('/media/horoscope'),

    previewVerification: (purpose: 'selfie' | 'govt_id', s3Key: string) =>
      this.request<{ url: string }>(
        `/media/verification-preview?purpose=${purpose}&s3Key=${encodeURIComponent(s3Key)}`,
      ),
  };

  // --- Profiles APIs ---
  profiles = {
    completeRegistration: (payload: CompleteRegistrationPayload) =>
      this.request<{ success: boolean; message: string; profileId: string }>(
        '/profiles/complete-registration',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      ),

    getMyProfile: () => this.request<FullProfileView>('/profiles/me'),

    submitVerification: () =>
      this.request<{ success: boolean; message: string; status: string }>(
        '/profiles/me/submit-verification',
        { method: 'POST' },
      ),

    updateMyProfile: (data: Partial<CompleteRegistrationPayload>) =>
      this.request<FullProfileView>('/profiles/me', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),

    getProfileById: (id: string) => this.request<FullProfileView>(`/profiles/${id}`),

    recordVisit: (id: string) =>
      this.request<{ success: boolean }>(`/profiles/${id}/visit`, {
        method: 'POST',
      }),
  };

  // --- Search APIs ---
  search = {
    searchProfiles: (query: any) => {
      // Remove empty values from query and handle nested advanced objects
      const cleanQuery: Record<string, string> = {};
      for (const [k, v] of Object.entries(query)) {
        if (v != null && v !== '') {
          if (typeof v === 'object') {
            cleanQuery[k] = JSON.stringify(v);
          } else {
            cleanQuery[k] = String(v);
          }
        }
      }
      const params = new URLSearchParams(cleanQuery).toString();
      return this.request<any>(`/search?${params}`);
    },
  };
  
  // --- Photos APIs ---
  photos = {
    add: (s3Key: string, contentHash?: string) =>
      this.request<FullProfileView>('/profiles/me/photos', {
        method: 'POST',
        body: JSON.stringify({ s3Key, contentHash }),
      }),

    remove: (photoId: string) =>
      this.request<FullProfileView>(`/profiles/me/photos/${photoId}`, {
        method: 'DELETE',
      }),

    reorder: (photoIds: string[]) =>
      this.request<FullProfileView>('/profiles/me/photos/order', {
        method: 'PUT',
        body: JSON.stringify({ photoIds }),
      }),
  };

  // --- Preferences APIs ---
  preferences = {
    getMyPreferences: () => this.request<any>('/preferences/me'),

    updateMyPreferences: (data: PartnerPreferencesInput) =>
      this.request<any>('/preferences/me', {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
  };

  // --- Settings APIs ---
  settings = {
    getSettings: () => this.request<any>('/users/me/settings'),

    updateSettings: (data: any) =>
      this.request<any>('/users/me/settings', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
  };

  // --- Matches APIs ---
  matches = {
    getTop: () => this.request<TopMatch[]>('/matches/top'),
    getPaginated: (params: { page: number; limit: number }) =>
      this.request<PaginatedMatches>(
        `/matches?${new URLSearchParams({
          page: String(params.page),
          limit: String(params.limit),
        }).toString()}`,
      ),
  };

  // --- Activity APIs ---
  // --- Activity APIs ---
  activity = {
    getSummary: () => this.request<any>('/activity/summary'),
  };


  // --- Interests APIs ---
  interests = {
    sendInterest: (targetProfileId: string, message?: string) =>
      this.request<any>('/interests', {
        method: 'POST',
        body: JSON.stringify({ targetProfileId, profileId: targetProfileId, message }),
      }),

    getSummary: () => this.request<any>('/interests/summary'),

    getUsage: () =>
      this.request<{
        planSlug: string
        limit: number | null
        used: number
        remaining: number | null
        periodStart: string | null
        periodEnd: string | null
        periodLabel: string
      }>('/interests/usage'),

    getReceived: (status?: string) => {
      const qs = status ? `?status=${encodeURIComponent(status)}` : '';
      return this.request<any[]>(`/interests/received${qs}`);
    },

    getSent: () => this.request<any[]>('/interests/sent'),

    getMutual: () => this.request<any[]>('/interests/mutual'),

    updateStatus: (interestId: string, status: 'accepted' | 'declined' | 'withdrawn') =>
      this.request<any>(`/interests/${interestId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }),

    accept: (idOrProfileId: string) =>
      this.request<any>(`/interests/${idOrProfileId}/accept`, {
        method: 'PATCH',
      }),

    decline: (idOrProfileId: string) =>
      this.request<any>(`/interests/${idOrProfileId}/decline`, {
        method: 'PATCH',
      }),

    withdraw: (idOrProfileId: string) =>
      this.request<any>(`/interests/${idOrProfileId}/withdraw`, {
        method: 'PATCH',
      }),
  };

  // --- Notifications APIs ---
  notifications = {
    getAll: () => this.request<any[]>('/notifications'),

    markRead: (id: string) =>
      this.request<any>(`/notifications/${id}/read`, {
        method: 'PATCH',
      }),

    markAllRead: () =>
      this.request<any>('/notifications/read', {
        method: 'PATCH',
      }),

    clearAll: () =>
      this.request<any>('/notifications/clear-all', {
        method: 'DELETE',
      }),
  };

  // --- Shortlists APIs ---
  shortlists = {
    getAll: () => this.request<any[]>('/shortlists'),
    getIds: () => this.request<string[]>('/shortlists/ids'),
    add: (targetProfileId: string) =>
      this.request<any>('/shortlists', {
        method: 'POST',
        body: JSON.stringify({ targetProfileId }),
      }),
    remove: (targetProfileId: string) =>
      this.request<any>(`/shortlists/${targetProfileId}`, {
        method: 'DELETE',
      }),
  };

  // --- Blocks APIs ---
  blocks = {
    getAll: () => this.request<any[]>('/blocks'),
    block: (targetProfileId: string) =>
      this.request<any>(`/blocks/${targetProfileId}`, {
        method: 'POST',
      }),
    unblock: (targetProfileId: string) =>
      this.request<any>(`/blocks/${targetProfileId}`, {
        method: 'DELETE',
      }),
  };

  // --- Chat / Messaging APIs ---
  chat = {
    getThreads: () => this.request<any[]>('/chat/threads'),

    getMessages: (threadId: string) =>
      this.request<any[]>(`/chat/${threadId}/messages`),

    sendMessage: (threadId: string, text: string, receiverProfileId?: string) =>
      this.request<any>(`/chat/${threadId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text, receiverProfileId }),
      }),

    markRead: (threadId: string) =>
      this.request<any>(`/chat/${threadId}/read`, {
        method: 'PATCH',
      }),
  };

  // --- Plans APIs ---
  plans = {
    getActive: () => this.request<any[]>('/plans'),
  };

  // --- Payments APIs ---
  payments = {
    createOrder: (planId: string) =>
      this.request<{
        orderId?: string;
        redirectUrl?: string;
        amount?: number;
        currency?: string;
        planId?: string;
        planSlug?: string;
        planName?: string;
        freeActivated?: boolean;
        alreadyActive?: boolean;
        message?: string;
      }>('/payments/orders', {
        method: 'POST',
        body: JSON.stringify({ planId }),
      }),

    verifyOrder: (data: { orderId: string }) =>
      this.request<{
        success: boolean;
        planName?: string;
        planSlug?: string;
        message?: string;
        status?: string;
      }>('/payments/verify', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    getSubscription: () => this.request<any>('/payments/subscription'),

    getInvoices: () => this.request<any[]>('/payments/invoices'),
  };

  contacts = {
    getUsage: () =>
      this.request<{
        planSlug: string
        limit: number | null
        usedThisMonth: number
        remaining: number | null
        extraContactFeePaise: number
        canPayExtra: boolean
        periodStart: string
        periodEnd: string
        periodLabel: string
      }>('/contacts/usage'),

    unlock: (targetProfileId: string) =>
      this.request<{
        success: boolean
        alreadyUnlocked?: boolean
        contactPhone: string | null
        remaining: number | null
      }>('/contacts/unlock', {
        method: 'POST',
        body: JSON.stringify({ targetProfileId }),
      }),

    createPaidOrder: (targetProfileId: string) =>
      this.request<{
        orderId: string
        redirectUrl: string
        amount: number
        currency: string
        targetProfileId: string
      }>('/contacts/unlock/order', {
        method: 'POST',
        body: JSON.stringify({ targetProfileId }),
      }),

    verifyPaidUnlock: (data: { targetProfileId: string; orderId: string }) =>
      this.request<{ success: boolean; contactPhone?: string | null; status?: string }>(
        '/contacts/unlock/verify',
        {
          method: 'POST',
          body: JSON.stringify(data),
        },
      ),

    listUnlocked: () =>
      this.request<
        {
          profileId: string
          fullName: string
          age: number | null
          city?: string
          state?: string
          caste?: string
          educationLevel?: string
          profession?: string
          photo?: string | null
          phone: string
          unlockedAt: string
        }[]
      >('/contacts/unlocked'),
  };

  // --- Admin APIs ---
  admin = {
    getStats: () => this.request<any>('/admin/stats'),

    getPendingVerifications: () => this.request<any[]>('/admin/verifications/pending'),

    getAllProfiles: () => this.request<any[]>('/admin/profiles'),

    getProfile: (profileId: string) => this.request<any>(`/admin/profiles/${profileId}`),

    deleteProfile: (profileId: string) => this.request<any>(`/admin/profiles/${profileId}`, { method: 'DELETE' }),

    createProfile: (data: {
      profileFor: string
      phone: string
      fullName: string
      gender: "Male" | "Female" | "Other"
      dobDay: string
      dobMonth: string
      dobYear: string
      maritalStatus: "Never Married" | "Divorced" | "Widowed" | "Awaiting Divorce"
      hasChildren?: boolean
      childrenCount?: number
      childrenLivingWithMe?: boolean | null
      height: string
      diet?: "Vegetarian" | "Non-vegetarian" | "Eggetarian" | "Jain" | "Vegan"
      city: string
      state?: string
      religion: string
      caste: string
      motherTongue: string
      educationLevel: string
      employmentStatus: string
      annualIncome: string
      brothersCount: number
      sistersCount: number
      aboutMe?: string
      planId?: string
      prefAgeMin: number
      prefAgeMax: number
      prefHeightMinCm?: number
      prefHeightMaxCm?: number
      prefMaritalStatuses: string[]
      prefReligions: string[]
      prefCastes?: string[]
      prefMotherTongues?: string[]
      prefLocations?: string[]
      prefAcceptableIncomes?: string[]
    }) =>
      this.request<any>('/admin/profiles', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    uploadPhoto: (profileId: string, data: FormData) =>
      this.request<{ s3Key: string; id: string }>(`/admin/profiles/${profileId}/upload`, {
        method: 'POST',
        body: data,
      }),

    attachPhotos: (profileId: string, s3Keys: string[]) =>
      this.request<any>(`/admin/profiles/${profileId}/photos`, {
        method: 'POST',
        body: JSON.stringify({ s3Keys }),
      }),

    updateVerificationStatus: (profileId: string, status: 'verified' | 'rejected', rejectionReason?: string) =>
      this.request<any>(`/admin/verifications/${profileId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, rejectionReason }),
      }),
  };

  locations = {
    search: (q: string, country = 'IN') =>
      this.request<{
        results: Array<{
          name: string;
          state: string;
          country: string;
          slug?: string;
          label: string;
          type?: string;
          source: 'osm';
        }>;
      }>(`/locations/search?q=${encodeURIComponent(q)}&country=${encodeURIComponent(country)}`),
  };
}

export const apiClient = new ApiClient(API_BASE_URL);


