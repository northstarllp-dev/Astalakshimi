import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { AdminController } from '../../src/admin/admin.controller';
import { AdminService } from '../../src/admin/admin.service';
import { ROLES_KEY } from '../../src/common/decorators/roles.decorator';
import type { UserSession } from '@astalakshimi/types';

describe('AdminController (integration)', () => {
  let controller: AdminController;
  let adminService: jest.Mocked<AdminService>;

  const staffSession: UserSession = {
    userId: 'staff-uuid-1',
    phone: '9999999999',
    role: 'admin',
  };

  beforeEach(async () => {
    const mockAdminService = {
      getStats: jest.fn(),
      getPendingPhotos: jest.fn(),
      updatePhotoStatus: jest.fn(),
      getPendingVerifications: jest.fn(),
      updateVerificationStatus: jest.fn(),
      getAllProfiles: jest.fn(),
      createProfile: jest.fn(),
      uploadAdminPhoto: jest.fn(),
      attachPhotos: jest.fn(),
      getProfile: jest.fn(),
      deleteProfile: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [{ provide: AdminService, useValue: mockAdminService }],
    }).compile();

    controller = module.get(AdminController);
    adminService = module.get(AdminService);
  });

  it('locks every admin route to admin and moderator roles', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, AdminController);
    expect(roles).toEqual(['admin', 'moderator']);
  });

  it('returns dashboard stats', async () => {
    const stats = { totalUsers: 10, totalProfiles: 9, activeSubscriptions: 3 };
    adminService.getStats.mockResolvedValue(stats as any);
    await expect(controller.getStats()).resolves.toEqual(stats);
  });

  it('lists the pending photo moderation queue', async () => {
    const queue = [{ id: 'ph-1', s3Key: 'https://signed/pending.jpg' }];
    adminService.getPendingPhotos.mockResolvedValue(queue as any);
    await expect(controller.getPendingPhotos()).resolves.toEqual(queue);
  });

  it('applies a photo moderation decision with an optional rejection reason', async () => {
    adminService.updatePhotoStatus.mockResolvedValue({ id: 'ph-1', status: 'rejected' } as any);
    await controller.updatePhotoStatus('ph-1', { status: 'rejected', rejectionReason: 'Blurry' });
    expect(adminService.updatePhotoStatus).toHaveBeenCalledWith('ph-1', 'rejected', 'Blurry');

    await controller.updatePhotoStatus('ph-1', { status: 'approved' });
    expect(adminService.updatePhotoStatus).toHaveBeenLastCalledWith('ph-1', 'approved', undefined);
  });

  it('lists pending verifications with their signed documents', async () => {
    const pending = [
      {
        id: 'v-1',
        selfieS3Key: 'https://signed-vault/selfie.jpg',
        govtIdS3Key: 'https://signed-vault/id.pdf',
      },
    ];
    adminService.getPendingVerifications.mockResolvedValue(pending as any);
    await expect(controller.getPendingVerifications()).resolves.toEqual(pending);
  });

  it('records the reviewing staff member on a verification decision', async () => {
    adminService.updateVerificationStatus.mockResolvedValue({ id: 'v-1', status: 'verified' } as any);
    await controller.updateVerificationStatus('p-1', staffSession, { status: 'verified' });
    expect(adminService.updateVerificationStatus).toHaveBeenCalledWith(
      'p-1',
      'verified',
      staffSession.userId,
      undefined,
    );

    await controller.updateVerificationStatus('p-1', staffSession, {
      status: 'rejected',
      rejectionReason: 'ID unreadable',
    });
    expect(adminService.updateVerificationStatus).toHaveBeenLastCalledWith(
      'p-1',
      'rejected',
      staffSession.userId,
      'ID unreadable',
    );
  });

  it('lists all profiles', async () => {
    const profiles = [{ id: 'p-1', fullName: 'A', photos: [] }];
    adminService.getAllProfiles.mockResolvedValue(profiles as any);
    await expect(controller.getAllProfiles()).resolves.toEqual(profiles);
  });

  it('creates a profile from staff input', async () => {
    adminService.createProfile.mockResolvedValue({ id: 'p-2' } as any);
    await controller.createProfile({ phone: '9876543210' } as any);
    expect(adminService.createProfile).toHaveBeenCalledWith({ phone: '9876543210' });
  });

  it('rejects a staff photo upload with no file attached', () => {
    expect(() => controller.uploadAdminPhoto('p-1', undefined as any)).toThrow(BadRequestException);
    expect(adminService.uploadAdminPhoto).not.toHaveBeenCalled();
  });

  it('uploads a staff photo with the buffer, content type, and size', async () => {
    const file = { buffer: Buffer.from('jpeg-bytes'), mimetype: 'image/jpeg', size: 9 };
    adminService.uploadAdminPhoto.mockResolvedValue({ s3Key: 'profiles/u1/photos/x.jpg' } as any);
    await controller.uploadAdminPhoto('p-1', file as any);
    expect(adminService.uploadAdminPhoto).toHaveBeenCalledWith(
      'p-1',
      file.buffer,
      'image/jpeg',
      file.size,
    );
  });

  it('attaches uploaded photos to a staff-created profile', async () => {
    adminService.attachPhotos.mockResolvedValue({ id: 'p-1' } as any);
    await controller.attachPhotos('p-1', { s3Keys: ['profiles/u1/photos/x.jpg'] });
    expect(adminService.attachPhotos).toHaveBeenCalledWith('p-1', ['profiles/u1/photos/x.jpg']);
  });

  it('reads a single profile for the review page', async () => {
    adminService.getProfile.mockResolvedValue({ id: 'p-1' } as any);
    await expect(controller.getProfile('p-1')).resolves.toEqual({ id: 'p-1' });
  });

  it('deletes a profile', async () => {
    adminService.deleteProfile.mockResolvedValue({ success: true } as any);
    await expect(controller.deleteProfile('p-1')).resolves.toEqual({ success: true });
    expect(adminService.deleteProfile).toHaveBeenCalledWith('p-1');
  });
});
