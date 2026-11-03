import { ConflictException, NotFoundException } from '@nestjs/common';
import { AdminService } from '../../src/admin/admin.service';

describe('Feature 14: Admin - AdminService (Unit Tests)', () => {
  let adminService: AdminService;
  let mockDb: any;
  let mockNotifications: { createNotification: jest.Mock };
  let mockS3: { generateUploadUrl: jest.Mock; getAdminSignedViewUrl: jest.Mock };
  let mockProfiles: { invalidateProfileCache: jest.Mock };

  beforeEach(() => {
    mockNotifications = { createNotification: jest.fn() };
    mockS3 = {
      generateUploadUrl: jest.fn().mockResolvedValue({
        uploadUrl: 'https://s3.example/upload',
        s3Key: 'profiles/u1/photos/a.jpg',
        bucket: 'media',
        expiresInSeconds: 900,
      }),
      getAdminSignedViewUrl: jest.fn().mockImplementation(async (key: string, isMedia = false) =>
        isMedia ? `https://signed-media/${key}` : `https://signed-vault/${key}`,
      ),
    };
    mockProfiles = { invalidateProfileCache: jest.fn() };
    mockDb = {
      select: jest.fn(),
      update: jest.fn(),
      insert: jest.fn(),
      transaction: jest.fn(),
    };
    adminService = new AdminService(mockDb, mockNotifications as any, mockS3 as any, mockProfiles as any);
  });

  const mockQueryBuilder = (resolveValues: any[]) => {
    let callCount = 0;
    return jest.fn(() => {
      callCount++;
      const result = resolveValues[callCount - 1] ?? [];
      const chain: any = {
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        returning: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue(result),
        then: (resolve: (value: unknown) => void) => resolve(result),
      };
      return chain;
    });
  };

  describe('getStats', () => {
    it('should return aggregated platform stats (users = members only)', async () => {
      mockDb.select = mockQueryBuilder([
        [{ count: 150 }], // members
        [{ count: 140 }], // profiles
        [{ count: 25 }],  // subscriptions
        [{ count: 5 }],   // pending verifications
        [{ count: 3 }],   // idle verifications
        [{ total: 49900 }], // payments revenue (paise)
      ]);

      const stats = await adminService.getStats();
      expect(stats).toEqual({
        totalUsers: 150,
        totalProfiles: 140,
        activeSubscriptions: 25,
        pendingVerifications: 5,
        idleVerifications: 3,
        totalRevenue: 499,
      });
    });

    it('should handle zero counts', async () => {
      mockDb.select = mockQueryBuilder([[], [], [], [], [], []]);

      const stats = await adminService.getStats();
      expect(stats).toEqual({
        totalUsers: 0,
        totalProfiles: 0,
        activeSubscriptions: 0,
        pendingVerifications: 0,
        idleVerifications: 0,
        totalRevenue: 0,
      });
    });
  });

  describe('getPendingVerifications', () => {
    it('should return pending verification requests', async () => {
      const dbRows = [
        { id: 'v1', profileId: 'p1', method: 'aadhaar', status: 'pending' },
      ];
      mockDb.select = mockQueryBuilder([dbRows]);

      const result = await adminService.getPendingVerifications();
      // Service spreads the row and resolves S3 keys (null when no key present).
      expect(result).toEqual([
        { ...dbRows[0], selfieS3Key: null, govtIdS3Key: null },
      ]);
    });
  });

  describe('updateVerificationStatus', () => {
    it('should update and return verification record', async () => {
      const mockUpdated = { id: 'v1', profileId: 'p1', status: 'verified' };
      mockDb.update = mockQueryBuilder([[mockUpdated]]);
      mockDb.select = mockQueryBuilder([[{ userId: 'user-1' }]]);

      const result = await adminService.updateVerificationStatus('p1', 'verified', 'staff-1');
      expect(result).toEqual(mockUpdated);
      expect(mockProfiles.invalidateProfileCache).toHaveBeenCalledWith('p1');
      expect(mockNotifications.createNotification).toHaveBeenCalled();
    });

    it('should throw NotFoundException if verification request is not found', async () => {
      mockDb.update = mockQueryBuilder([[]]);

      await expect(adminService.updateVerificationStatus('missing-p', 'verified', 'staff-1')).rejects.toThrow(
        NotFoundException
      );
    });
  });

  describe('createProfile', () => {
    const baseInput: any = {
      profileFor: 'Daughter',
      phone: '9876543210',
      fullName: 'Test User',
      gender: 'Female' as const,
      height: '165',
      dobDay: '01',
      dobMonth: '01',
      dobYear: '1998',
      maritalStatus: 'Never Married' as const,
      city: 'Chennai',
      religion: 'Hindu',
      caste: 'Vellalar',
      motherTongue: 'Tamil',
      brothersCount: 0,
      sistersCount: 1,
    };

    it('should reject when mobile already has a profile', async () => {
      mockDb.select = mockQueryBuilder([
        [{ id: 'user-1', phone: '9876543210' }],
        [{ id: 'profile-1' }],
      ]);

      await expect(adminService.createProfile(baseInput)).rejects.toThrow(ConflictException);
    });

    it('should create a verified profile for a new mobile number', async () => {
      mockDb.select = mockQueryBuilder([
        [],
        [{ id: 'p-new', userId: 'u-new', fullName: 'Test User', profileFor: 'Daughter', gender: 'Female', city: 'Chennai', state: 'Tamil Nadu', religion: 'Hindu', caste: 'Vellalar', motherTongue: 'Tamil', maritalStatus: 'Never Married', aboutMe: '', createdAt: new Date() }],
        [{ id: 'u-new', phone: '9876543210', status: 'active' }],
        [{ method: 'selfie', status: 'verified' }],
        [],
      ]);
      mockDb.transaction = jest.fn().mockResolvedValue('p-new');

      const result = await adminService.createProfile(baseInput);
      expect(mockDb.transaction).toHaveBeenCalled();
      expect(result.id).toBe('p-new');
      expect(result.verificationStatus).toBe('verified');
      expect(result.phone).toBe('9876543210');
    });
  });

  describe('getPendingPhotos (photo moderation queue)', () => {
    it('signs every pending photo with the media bucket flag', async () => {
      const rows = [
        {
          id: 'ph-1',
          profileId: 'p-1',
          s3Key: 'profiles/u1/photos/a.jpg',
          isPrimary: true,
          displayOrder: 0,
          createdAt: new Date(),
          fullName: 'Member A',
          city: 'Chennai',
        },
        {
          id: 'ph-2',
          profileId: 'p-2',
          s3Key: 'profiles/u2/photos/b.jpg',
          isPrimary: false,
          displayOrder: 0,
          createdAt: new Date(),
          fullName: 'Member B',
          city: 'Madurai',
        },
      ];
      mockDb.select = mockQueryBuilder([rows]);

      const result = await adminService.getPendingPhotos();

      expect(mockS3.getAdminSignedViewUrl).toHaveBeenCalledWith('profiles/u1/photos/a.jpg', true);
      expect(mockS3.getAdminSignedViewUrl).toHaveBeenCalledWith('profiles/u2/photos/b.jpg', true);
      expect(result[0].s3Key).toBe('https://signed-media/profiles/u1/photos/a.jpg');
      expect(result[1].s3Key).toBe('https://signed-media/profiles/u2/photos/b.jpg');
      expect(result[0].fullName).toBe('Member A');
    });
  });

  describe('getPendingVerifications (verification documents)', () => {
    it('signs the selfie and govt ID with the private vault bucket', async () => {
      const rows = [
        {
          id: 'v1',
          profileId: 'p-1',
          method: 'selfie',
          status: 'pending',
          selfieS3Key: 'verifications/u1/selfie-1.jpg',
          govtIdS3Key: 'verifications/u1/govt-id-1.pdf',
          submittedAt: new Date(),
          fullName: 'Member A',
          city: 'Chennai',
          phone: '9876543210',
        },
      ];
      mockDb.select = mockQueryBuilder([rows]);

      const result = await adminService.getPendingVerifications();

      // No `true` flag: verification documents live in the private vault bucket.
      expect(mockS3.getAdminSignedViewUrl).toHaveBeenCalledWith('verifications/u1/selfie-1.jpg');
      expect(mockS3.getAdminSignedViewUrl).toHaveBeenCalledWith('verifications/u1/govt-id-1.pdf');
      expect(result[0].selfieS3Key).toBe('https://signed-vault/verifications/u1/selfie-1.jpg');
      expect(result[0].govtIdS3Key).toBe('https://signed-vault/verifications/u1/govt-id-1.pdf');
    });
  });

  describe('updatePhotoStatus', () => {
    it('updates the photo, busts the profile cache, and notifies the member', async () => {
      const updated = { id: 'ph-1', profileId: 'p-1', status: 'approved' };
      mockDb.update = mockQueryBuilder([[updated]]);
      mockDb.select = mockQueryBuilder([[{ userId: 'user-1' }]]);

      const result = await adminService.updatePhotoStatus('ph-1', 'approved');

      expect(result).toEqual(updated);
      expect(mockProfiles.invalidateProfileCache).toHaveBeenCalledWith('p-1');
      expect(mockNotifications.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-1', title: 'Photo approved' }),
      );
    });

    it('passes the rejection reason through to the member notification', async () => {
      const updated = { id: 'ph-1', profileId: 'p-1', status: 'rejected' };
      mockDb.update = mockQueryBuilder([[updated]]);
      mockDb.select = mockQueryBuilder([[{ userId: 'user-1' }]]);

      await adminService.updatePhotoStatus('ph-1', 'rejected', 'Image too blurry');

      expect(mockNotifications.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ body: expect.stringContaining('Image too blurry') }),
      );
    });

    it('throws NotFoundException for an unknown photo id', async () => {
      mockDb.update = mockQueryBuilder([[]]);
      await expect(adminService.updatePhotoStatus('missing', 'approved')).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateVerificationStatus approving a profile', () => {
    it('also approves the profile pending photos in the same pass', async () => {
      const updated = { id: 'v1', profileId: 'p-1', status: 'verified' };
      const setArgs: Array<Record<string, unknown>> = [];
      let call = 0;
      mockDb.update = jest.fn(() => {
        call += 1;
        const current = call;
        const chain: any = {
          set: (value: Record<string, unknown>) => {
            setArgs.push(value);
            return chain;
          },
          where: () => chain,
          returning: () => ({ then: (r: (v: unknown[]) => void) => r(current === 1 ? [updated] : []) }),
          then: (r: (v: unknown[]) => void) => r(current === 1 ? [updated] : []),
        };
        return chain;
      });
      mockDb.select = mockQueryBuilder([[{ userId: 'user-1' }]]);

      await adminService.updateVerificationStatus('p-1', 'verified', 'staff-1');

      // First update writes the verification decision; second bulk-approves photos.
      expect(setArgs[0]).toMatchObject({ status: 'verified', reviewedBy: 'staff-1' });
      expect(setArgs).toContainEqual({ status: 'approved' });
      expect(mockProfiles.invalidateProfileCache).toHaveBeenCalledWith('p-1');
    });
  });

  describe('getProfile (admin photo & document visibility)', () => {
    it('returns photos signed from the media bucket, ordered, plus signed vault documents', async () => {
      const now = new Date();
      const profile = {
        id: 'p-1',
        userId: 'user-1',
        profileFor: 'Myself',
        fullName: 'Member A',
        gender: 'Female',
        city: 'Chennai',
        state: 'Tamil Nadu',
        religion: 'Hindu',
        caste: 'Brahmin',
        motherTongue: 'Tamil',
        dob: '1998-06-15',
        heightCm: 162,
        maritalStatus: 'Never Married',
        hasChildren: false,
        childrenCount: 0,
        childrenLivingWithMe: null,
        subcaste: null,
        gotra: null,
        educationLevel: 'Bachelors',
        employmentStatus: 'Employed',
        annualIncome: '₹10 – 15 Lakh',
        aboutMe: 'About text.',
        createdBy: 'self',
        createdAt: now,
      };
      const user = { phone: '9876543210', status: 'active' };
      const verification = {
        profileId: 'p-1',
        method: 'selfie',
        status: 'pending',
        govtIdType: 'aadhaar',
        selfieS3Key: 'verifications/u1/selfie-1.jpg',
        govtIdS3Key: 'verifications/u1/govt-id-1.pdf',
        rejectionReason: null,
        reviewedBy: null,
        reviewedAt: null,
        updatedAt: now,
      };
      const photos = [
        { id: 'ph-2', profileId: 'p-1', s3Key: 'profiles/u1/photos/b.jpg', isPrimary: false, displayOrder: 1, status: 'pending' },
        { id: 'ph-1', profileId: 'p-1', s3Key: 'profiles/u1/photos/a.jpg', isPrimary: true, displayOrder: 0, status: 'approved' },
      ];
      const horoscope = {
        profileId: 'p-1',
        horoscopeS3Key: 'profiles/u1/horoscopes/h-1.pdf',
        horoscopeFileName: 'jatakam.pdf',
        birthTime: '10:30 AM',
        birthPlace: 'Chennai',
        rashi: 'Mesha',
        nakshatra: 'Ashwini',
        manglik: 'No',
      };
      const family = { brothersCount: 1, sistersCount: 0 };
      const lifestyle = { diet: 'Vegetarian' };
      const preferences = { prefAgeMin: 25, prefAgeMax: 35 };
      const activeSub = [{ userId: 'user-1', planName: 'Silver', expiresAt: now, paymentId: 'pay-1' }];

      mockDb.select = mockQueryBuilder([
        [profile],
        [user],
        [verification],
        photos,
        [horoscope],
        [family],
        [lifestyle],
        [preferences],
        activeSub,
      ]);

      const result = await adminService.getProfile('p-1');

      // Photos sorted by displayOrder, each signed from the MEDIA bucket.
      expect(result.photos.map((p: { id: string }) => p.id)).toEqual(['ph-1', 'ph-2']);
      expect(result.photos[0].s3Key).toBe('https://signed-media/profiles/u1/photos/a.jpg');
      expect(result.photos[1].s3Key).toBe('https://signed-media/profiles/u1/photos/b.jpg');

      // Verification documents signed from the private VAULT bucket.
      expect(mockS3.getAdminSignedViewUrl).toHaveBeenCalledWith('verifications/u1/selfie-1.jpg');
      expect(mockS3.getAdminSignedViewUrl).toHaveBeenCalledWith('verifications/u1/govt-id-1.pdf');
      expect(mockS3.getAdminSignedViewUrl).toHaveBeenCalledWith('profiles/u1/horoscopes/h-1.pdf');
      expect(result.selfieS3Key).toBe('https://signed-vault/verifications/u1/selfie-1.jpg');
      expect(result.govtIdS3Key).toBe('https://signed-vault/verifications/u1/govt-id-1.pdf');
      expect(result.horoscopeS3Key).toBe('https://signed-vault/profiles/u1/horoscopes/h-1.pdf');
      expect(result.horoscopeName).toBe('jatakam.pdf');

      expect(result.verificationStatus).toBe('pending');
      expect(result.plan).toBe('Silver');
      expect(result.activeSubscription).toBe(true);
      expect(result.govtIdType).toBe('aadhaar');
    });
  });
});
