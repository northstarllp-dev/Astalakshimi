import { createHash } from 'crypto';
import { Injectable, Inject, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { DB_CLIENT } from '../database/database.constants';
import type { Database } from '@astalakshimi/database';
import {
  profiles,
  users,
  subscriptions,
  verifications,
  profilePhotos,
  familyDetails,
  lifestyleInterests,
  horoscopes,
  partnerPreferences,
  userSettings,
  plans,
  notifications,
  payments,
} from '@astalakshimi/database';
import { eq, inArray, and, sql, isNotNull } from 'drizzle-orm';
import { SILVER_LAUNCH_OFFER_END, isSilverLaunchOfferActive } from '../common/launch-offer';
import type { AdminCreateProfileInput } from '@astalakshimi/validation';
import { NotificationsService } from '../notifications/notifications.service';
import { S3Provider } from '../media/providers/s3.provider';
import { calculateProfileCompleteness } from './profile-completeness';
import { isOwnedPhotoKey } from '../common/photo-access';
import { ProfilesService } from '../profiles/profiles.service';
import { refreshRequiredComplete } from '../profiles/refresh-required-complete';

@Injectable()
export class AdminService {
  constructor(
    @Inject(DB_CLIENT) private readonly db: Database,
    private readonly notificationsService: NotificationsService,
    private readonly s3Provider: S3Provider,
    private readonly profilesService: ProfilesService,
  ) {}

  /**
   * Payment diagnostics: local ledger rows plus the gateway's live view of the
   * same order. When a member says "my payment failed", this answers whether the
   * order was ever created, whether PhonePe saw an instrument attempt, and what
   * the terminal error code was — without reading server logs.
   */
  async getPaymentDiagnostics(limit = 25) {
    const rows = await this.db
      .select({
        id: payments.id,
        userId: payments.userId,
        phone: users.phone,
        planSlug: plans.slug,
        targetProfileId: payments.targetProfileId,
        status: payments.status,
        providerStatus: payments.providerStatus,
        providerOrderId: payments.providerOrderId,
        amountPaise: payments.amountPaise,
        failureReason: payments.failureReason,
        verifiedBy: payments.verifiedBy,
        createdAt: payments.createdAt,
        updatedAt: payments.updatedAt,
      })
      .from(payments)
      .leftJoin(users, eq(users.id, payments.userId))
      .leftJoin(plans, eq(plans.id, payments.planId))
      .orderBy(sql`${payments.createdAt} desc`)
      .limit(limit);

    return rows.map((row) => ({ ...row, amountRupees: row.amountPaise / 100 }));
  }

  async getStats() {
    // Dashboard "Users" is member count only — exclude staff (admin/moderator).
    const totalUsers = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.role, 'member'));
    const totalProfiles = await this.db.select({ count: sql<number>`count(*)` }).from(profiles);
    const activeSubscriptions = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(subscriptions)
      .where(eq(subscriptions.status, 'active'));
    const pendingVerifications = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(verifications)
      .where(eq(verifications.status, 'pending'));
    const idleVerifications = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(verifications)
      .where(eq(verifications.status, 'idle'));

    const revenueResult = await this.db
      .select({ total: sql<number>`sum(${payments.amountPaise})` })
      .from(payments)
      .where(eq(payments.status, 'captured'));

    return {
      totalUsers: totalUsers[0]?.count || 0,
      totalProfiles: totalProfiles[0]?.count || 0,
      activeSubscriptions: activeSubscriptions[0]?.count || 0,
      pendingVerifications: pendingVerifications[0]?.count || 0,
      idleVerifications: idleVerifications[0]?.count || 0,
      totalRevenue: revenueResult[0]?.total ? Math.round(revenueResult[0].total / 100) : 0,
    };
  }

  async getPendingVerifications() {
    const verificationsList = await this.db
      .select({
        id: verifications.id,
        profileId: verifications.profileId,
        method: verifications.method,
        selfieS3Key: verifications.selfieS3Key,
        govtIdType: verifications.govtIdType,
        govtIdS3Key: verifications.govtIdS3Key,
        submittedAt: verifications.updatedAt,
        fullName: profiles.fullName,
        city: profiles.city,
        phone: users.phone,
      })
      .from(verifications)
      .innerJoin(profiles, eq(verifications.profileId, profiles.id))
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(eq(verifications.status, 'pending'));

    return Promise.all(
      verificationsList.map(async (v) => ({
        ...v,
        selfieS3Key: v.selfieS3Key ? await this.s3Provider.getAdminSignedViewUrl(v.selfieS3Key) : null,
        govtIdS3Key: v.govtIdS3Key ? await this.s3Provider.getAdminSignedViewUrl(v.govtIdS3Key) : null,
      }))
    );
  }

  /**
   * Photo moderation queue. Photos are inserted as 'pending' and are hidden
   * from every public read until a moderator approves them.
   */
  async getPendingPhotos() {
    const photos = await this.db
      .select({
        id: profilePhotos.id,
        profileId: profilePhotos.profileId,
        s3Key: profilePhotos.s3Key,
        isPrimary: profilePhotos.isPrimary,
        displayOrder: profilePhotos.displayOrder,
        createdAt: profilePhotos.createdAt,
        fullName: profiles.fullName,
        city: profiles.city,
      })
      .from(profilePhotos)
      .innerJoin(profiles, eq(profilePhotos.profileId, profiles.id))
      .where(eq(profilePhotos.status, 'pending'))
      .orderBy(profilePhotos.createdAt);

    return Promise.all(
      photos.map(async (p) => ({
        ...p,
        s3Key: p.s3Key ? await this.s3Provider.getAdminSignedViewUrl(p.s3Key, true) : p.s3Key,
      }))
    );
  }

  async updatePhotoStatus(photoId: string, status: 'approved' | 'rejected', rejectionReason?: string) {
    const [updated] = await this.db
      .update(profilePhotos)
      .set({ status })
      .where(eq(profilePhotos.id, photoId))
      .returning();

    if (!updated) {
      throw new NotFoundException('Photo not found');
    }

    const [profile] = await this.db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(eq(profiles.id, updated.profileId));

    this.profilesService.invalidateProfileCache(updated.profileId);

    if (profile) {
      await this.notificationsService.createNotification({
        userId: profile.userId,
        title: status === 'approved' ? 'Photo approved' : 'Photo rejected',
        body:
          status === 'approved'
            ? 'One of your photos has been approved and is now visible on your profile.'
            : `One of your photos was rejected. Reason: ${rejectionReason || 'Please contact support.'}`,
        category: 'account',
        kind: 'verification',
        href: '/profile/edit',
      });
    }

    return updated;
  }

  async updateVerificationStatus(
    profileId: string,
    status: 'verified' | 'rejected',
    reviewerUserId: string,
    rejectionReason?: string,
  ) {
    const now = new Date();
    const [updated] = await this.db
      .update(verifications)
      .set({
        status,
        // Approving clears any prior rejection reason; rejecting records the reason.
        rejectionReason: status === 'verified' ? null : (rejectionReason ?? null),
        reviewedBy: reviewerUserId,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(verifications.profileId, profileId))
      .returning();

    if (!updated) {
      throw new NotFoundException('Verification request not found for this profile');
    }

    // Approving a profile also clears the photo moderation queue for that profile
    // so approved members become visible without a second admin pass.
    if (status === 'verified') {
      await this.db
        .update(profilePhotos)
        .set({ status: 'approved' })
        .where(and(eq(profilePhotos.profileId, profileId), eq(profilePhotos.status, 'pending')));
    }

    // Other-user profile views cache the verification status; bust it so the
    // new verified/rejected state is visible immediately.
    this.profilesService.invalidateProfileCache(profileId);

    const [profile] = await this.db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.id, profileId));

    if (profile) {
      await this.notificationsService.createNotification({
        userId: profile.userId,
        title: status === 'verified' ? 'Profile Verified!' : 'Verification Rejected',
        body: status === 'verified' 
          ? 'Your profile has been approved and is now live.' 
          : `Your profile verification was rejected. Reason: ${rejectionReason || 'Please contact support.'}`,
        category: 'account',
        kind: 'verification',
        href: status === 'verified' ? '/profile' : '/profile/edit',
      });
    }

    return updated;
  }

  async getAllProfiles() {
    const records = await this.db
      .select({
        profile: profiles,
        phone: users.phone,
        accountStatus: users.status,
        verificationStatus: verifications.status,
        submittedAt: verifications.updatedAt,
        reviewedAt: verifications.reviewedAt,
        reviewedBy: verifications.reviewedBy,
      })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .leftJoin(verifications, eq(profiles.id, verifications.profileId))
      .orderBy(sql`"profiles"."created_at" DESC`);

    if (!records.length) return [];

    const profileIds = records.map((r) => r.profile.id);

    const [dbPhotos, dbHoroscopes, dbFamily, dbLifestyle, dbPreferences, activeSubs] = await Promise.all([
      this.db
        .select()
        .from(profilePhotos)
        .where(inArray(profilePhotos.profileId, profileIds)),
      this.db
        .select()
        .from(horoscopes)
        .where(inArray(horoscopes.profileId, profileIds)),
      this.db
        .select()
        .from(familyDetails)
        .where(inArray(familyDetails.profileId, profileIds)),
      this.db
        .select()
        .from(lifestyleInterests)
        .where(inArray(lifestyleInterests.profileId, profileIds)),
      this.db
        .select()
        .from(partnerPreferences)
        .where(inArray(partnerPreferences.profileId, profileIds)),
      this.db
        .select({ 
          userId: subscriptions.userId,
          planName: plans.name,
          expiresAt: subscriptions.expiresAt,
          paymentId: subscriptions.paymentId,
        })
        .from(subscriptions)
        .innerJoin(plans, eq(subscriptions.planId, plans.id))
        .where(eq(subscriptions.status, 'active')),
    ]);

    const photosByProfile = new Map<string, typeof dbPhotos>();
    for (const photo of dbPhotos) {
      const list = photosByProfile.get(photo.profileId) ?? [];
      list.push(photo);
      photosByProfile.set(photo.profileId, list);
    }

    const horoscopeByProfile = new Map(dbHoroscopes.map((h) => [h.profileId, h]));
    const familyByProfile = new Map(dbFamily.map((f) => [f.profileId, f]));
    const lifestyleByProfile = new Map(dbLifestyle.map((l) => [l.profileId, l]));
    const prefByProfile = new Map(dbPreferences.map((p) => [p.profileId, p]));
    const activeSubByUserId = new Map(activeSubs.map((s) => [s.userId, s]));

    return Promise.all(records.map(async (r) => {
      const p = r.profile;
      const profilePhotosList = (photosByProfile.get(p.id) ?? []).sort(
        (a, b) => a.displayOrder - b.displayOrder,
      );
      const horoscope = horoscopeByProfile.get(p.id);
      const verificationStatus = r.verificationStatus || 'idle';

      const signedPhotos = await Promise.all(profilePhotosList.map(async (ph) => ({
        id: ph.id,
        s3Key: ph.s3Key ? await this.s3Provider.getAdminSignedViewUrl(ph.s3Key, true) : ph.s3Key,
        isPrimary: ph.isPrimary,
        status: ph.status,
      })));

      return {
        id: p.id,
        fullName: p.fullName,
        gender: p.gender,
        city: p.city,
        phone: r.phone,
        verificationStatus,
        accountStatus: r.accountStatus,
        createdBy: p.createdBy,
        submittedAt: r.submittedAt || p.createdAt,
        reviewedAt: r.reviewedAt,
        reviewedBy: r.reviewedBy,
        activeSubscription: activeSubByUserId.has(p.userId),
        plan: activeSubByUserId.get(p.userId)?.planName || 'Free',
        planExpiry: activeSubByUserId.get(p.userId)?.expiresAt || undefined,
        paymentMethod: activeSubByUserId.has(p.userId) ? (activeSubByUserId.get(p.userId)?.paymentId || p.createdBy === 'self' ? 'online' : 'offline') : undefined,
        completeness: calculateProfileCompleteness({
          profile: p,
          userPhone: r.phone,
          family: familyByProfile.get(p.id),
          lifestyle: lifestyleByProfile.get(p.id),
          horoscope: horoscope,
          preferences: prefByProfile.get(p.id),
          photoCount: profilePhotosList.length,
          verificationStatus,
          submittedAt: r.submittedAt || p.createdAt,
        }),
        photos: signedPhotos,
      };
    }));
  }

  async getProfile(profileId: string) {
    const profileRecords = await this.db.select().from(profiles).where(eq(profiles.id, profileId));
    if (!profileRecords.length) throw new NotFoundException('Profile not found');
    const p = profileRecords[0];

    const userRecords = await this.db.select().from(users).where(eq(users.id, p.userId));
    const u = userRecords[0];

    const verificationRecords = await this.db.select().from(verifications).where(eq(verifications.profileId, profileId));
    const v = verificationRecords[0];

    const [dbPhotos, horoscopeRecords, familyRecords, lifestyleRecords, prefRecords, activeSub] = await Promise.all([
      this.db.select().from(profilePhotos).where(eq(profilePhotos.profileId, profileId)),
      this.db.select().from(horoscopes).where(eq(horoscopes.profileId, profileId)),
      this.db.select().from(familyDetails).where(eq(familyDetails.profileId, profileId)),
      this.db.select().from(lifestyleInterests).where(eq(lifestyleInterests.profileId, profileId)),
      this.db.select().from(partnerPreferences).where(eq(partnerPreferences.profileId, profileId)),
      this.db
        .select({ 
           userId: subscriptions.userId,
           planName: plans.name,
           expiresAt: subscriptions.expiresAt,
           paymentId: subscriptions.paymentId,
        })
        .from(subscriptions)
        .innerJoin(plans, eq(subscriptions.planId, plans.id))
        .where(and(eq(subscriptions.userId, p.userId), eq(subscriptions.status, 'active')))
        .limit(1),
    ]);

    const mappedPhotos = await Promise.all(
      dbPhotos
        .map(async (ph) => ({
          id: ph.id,
          s3Key: ph.s3Key ? await this.s3Provider.getAdminSignedViewUrl(ph.s3Key, true) : ph.s3Key,
          isPrimary: ph.isPrimary,
          displayOrder: ph.displayOrder,
          status: ph.status,
        }))
    ).then(photos => photos.sort((a, b) => a.displayOrder - b.displayOrder));

    const h = horoscopeRecords[0];
    const fam = familyRecords[0];
    const ls = lifestyleRecords[0];
    const pref = prefRecords[0];
    
    const dobParts = p.dob ? String(p.dob).split('-') : [];
    const verificationStatus = v?.status || 'idle';

    return {
      id: p.id,
      phone: u.phone,
      profileFor: p.profileFor,
      fullName: p.fullName,
      gender: p.gender,
      city: p.city,
      state: p.state,
      religion: p.religion,
      caste: p.caste,
      motherTongue: p.motherTongue,
      dobDay: dobParts[2] || '01',
      dobMonth: dobParts[1] || '01',
      dobYear: dobParts[0] || '2000',
      height: p.heightCm,
      maritalStatus: p.maritalStatus,
      hasChildren: p.hasChildren,
      childrenCount: p.childrenCount,
      childrenLivingWithMe: p.childrenLivingWithMe,
      subcaste: p.subcaste,
      gotra: p.gotra,
      educationLevel: p.educationLevel,
      employmentStatus: p.employmentStatus,
      annualIncome: p.annualIncome,
      diet: ls?.diet || null,
      familyType: fam?.familyType || null,
      familyStatus: fam?.familyStatus || null,
      familyValues: fam?.familyValues || null,
      fatherOccupation: fam?.fatherOccupation || null,
      motherOccupation: fam?.motherOccupation || null,
      brothersCount: fam?.brothersCount || 0,
      sistersCount: fam?.sistersCount || 0,
      aboutMe: p.aboutMe,
      prefAgeMin: pref?.prefAgeMin || null,
      prefAgeMax: pref?.prefAgeMax || null,
      prefHeightMinCm: pref?.prefHeightMinCm || null,
      prefHeightMaxCm: pref?.prefHeightMaxCm || null,
      prefReligions: pref?.prefReligions || [],
      prefMaritalStatuses: pref?.prefMaritalStatuses || [],
      prefCastes: pref?.prefCastes || [],
      prefMotherTongues: pref?.prefMotherTongues || [],
      prefLocations: pref?.prefLocations || [],
      prefMinEducation: pref?.prefMinEducation || null,
      prefAcceptableIncomes: pref?.prefAcceptableIncomes || [],
      completeness: calculateProfileCompleteness({
        profile: p,
        userPhone: u.phone,
        family: fam,
        lifestyle: ls,
        horoscope: h,
        preferences: pref,
        photoCount: mappedPhotos.length,
        verificationStatus,
        submittedAt: v?.updatedAt || p.createdAt,
      }),
      createdBy: p.createdBy as 'self' | 'staff',
      accountStatus: u.status,
      submittedAt: v?.updatedAt || p.createdAt,
      activeSubscription: activeSub.length > 0,
      plan: activeSub[0]?.planName || 'Free',
      planExpiry: activeSub[0]?.expiresAt || undefined,
      paymentMethod: activeSub.length > 0 ? (activeSub[0].paymentId || p.createdBy === 'self' ? 'online' : 'offline') : undefined,
      verificationStatus: verificationStatus,
      verificationMethod: v?.method,
      selfieS3Key: v?.selfieS3Key ? await this.s3Provider.getAdminSignedViewUrl(v.selfieS3Key) : undefined,
      govtIdS3Key: v?.govtIdS3Key ? await this.s3Provider.getAdminSignedViewUrl(v.govtIdS3Key) : undefined,
      govtIdType: v?.govtIdType,
      rejectionReason: v?.rejectionReason,
      reviewedBy: v?.reviewedBy,
      reviewedAt: v?.reviewedAt,
      horoscopeName: h?.horoscopeS3Key ? h.horoscopeFileName || 'Uploaded Horoscope' : null,
      horoscopeS3Key: h?.horoscopeS3Key
        ? await this.s3Provider.getAdminSignedViewUrl(h.horoscopeS3Key)
        : null,
      birthTime: h?.birthTime || null,
      birthPlace: h?.birthPlace || null,
      rashi: h?.rashi || null,
      star: h?.nakshatra || null,
      manglik: h?.manglik || null,
      photos: mappedPhotos,
    };
  }

  async createProfile(input: AdminCreateProfileInput) {
    const phone = input.phone.replace(/\s+/g, '');
    const [existingUser] = await this.db.select().from(users).where(eq(users.phone, phone)).limit(1);

    if (existingUser) {
      const [existingProfile] = await this.db
        .select({ id: profiles.id })
        .from(profiles)
        .where(eq(profiles.userId, existingUser.id))
        .limit(1);
      if (existingProfile) {
        throw new ConflictException('This mobile number is already registered.');
      }
    }

    const month = input.dobMonth.padStart(2, '0');
    const day = input.dobDay.padStart(2, '0');
    const dobStr = `${input.dobYear}-${month}-${day}`;
    const heightCm = this.parseHeightCm(input.height, input.gender);
    if (!heightCm) {
      throw new BadRequestException('Enter a valid height (e.g. 168 cm or 5\'6").');
    }
    const now = new Date();

    const profileId = await this.db.transaction(async (tx) => {
      let userId: string;

      if (existingUser) {
        userId = existingUser.id;
        await tx
          .update(users)
          .set({
            isPhoneVerified: true,
            consentAccepted: true,
            consentTimestamp: now,
            status: 'active',
            updatedAt: now,
          })
          .where(eq(users.id, userId));
      } else {
        const [newUser] = await tx
          .insert(users)
          .values({
            phone,
            isPhoneVerified: true,
            consentAccepted: true,
            consentTimestamp: now,
            role: 'member',
            status: 'active',
          })
          .returning();
        userId = newUser.id;
      }

      const [newProfile] = await tx
        .insert(profiles)
        .values({
          userId,
          createdBy: 'staff',
          profileFor: input.profileFor,
          fullName: input.fullName.trim(),
          gender: input.gender,
          dob: dobStr,
          maritalStatus: input.maritalStatus,
          hasChildren: input.hasChildren,
          childrenCount: input.childrenCount,
          childrenLivingWithMe: input.childrenLivingWithMe,
          heightCm,
          aboutMe: input.aboutMe?.trim() || 'Profile created by staff on behalf of the family.',
          city: input.city.trim(),
          state: input.state?.trim() || 'Tamil Nadu',
          country: 'India',
          religion: input.religion,
          caste: input.caste.trim(),
          motherTongue: input.motherTongue,
          educationLevel: input.educationLevel as any,
          employmentStatus: input.employmentStatus as any,
          annualIncome: input.annualIncome,
          photoPrivacy: 'visible',
          // Photos attach after create — flag flips true in attachPhotos.
          requiredComplete: false,
        })
        .returning();

      const id = newProfile.id;

      await tx.insert(familyDetails).values({
        profileId: id,
        familyValues: 'Moderate',
        familyType: 'Nuclear',
        fatherOccupation: 'Employed',
        motherOccupation: 'Homemaker',
        brothersCount: input.brothersCount,
        sistersCount: input.sistersCount,
      });

      await tx.insert(lifestyleInterests).values({
        profileId: id,
        diet: input.diet,
        smoking: null,
        alcohol: null,
        interests: [],
      });

      await tx.insert(horoscopes).values({
        profileId: id,
        nakshatra: input.nakshatra.trim(),
        rashi: input.rashi.trim(),
        manglik: input.manglik,
        birthTime: input.birthTime.trim(),
        birthPlace: input.birthPlace.trim(),
      });

      await tx.insert(partnerPreferences).values({
        profileId: id,
        prefAgeMin: input.prefAgeMin,
        prefAgeMax: input.prefAgeMax,
        prefHeightMinCm: input.prefHeightMinCm,
        prefHeightMaxCm: input.prefHeightMaxCm,
        prefReligions: input.prefReligions,
        prefCastes: input.prefCastes || [],
        prefMotherTongues: input.prefMotherTongues || [],
        prefLocations: input.prefLocations || [],
        prefMaritalStatuses: input.prefMaritalStatuses,
        prefAcceptableIncomes: input.prefAcceptableIncomes || [],
      });

      await tx.insert(userSettings).values({ userId }).onConflictDoNothing();

      // Idle until photos land and refreshRequiredComplete promotes staff to verified.
      await tx.insert(verifications).values({
        profileId: id,
        method: 'selfie',
        status: 'idle',
      });

      let finalPlanId = input.planId || 'free';
      const isWithinLaunchOffer = isSilverLaunchOfferActive(now);

      if (finalPlanId === 'free' && isWithinLaunchOffer) {
        finalPlanId = 'silver';
      }

      if (finalPlanId !== 'free') {
        const [plan] = await tx.select().from(plans).where(eq(plans.slug, finalPlanId)).limit(1);

        if (plan) {
          let startsAt = now;
          let expiresAt = new Date(now);

          if (finalPlanId === 'silver' && isWithinLaunchOffer && (input.planId === 'free' || !input.planId)) {
            // Default launch offer upgrade
            expiresAt = SILVER_LAUNCH_OFFER_END;
          } else {
            // Standard paid plan (offline payment)
            expiresAt.setDate(startsAt.getDate() + plan.durationDays);
          }

          // Retire other paid active subscriptions so the member never ends up
          // with two conflicting active rows. Free launch grants stay untouched.
          await tx
            .update(subscriptions)
            .set({ status: 'expired', expiresAt: now, updatedAt: now })
            .where(
              and(
                eq(subscriptions.userId, userId),
                eq(subscriptions.status, 'active'),
                isNotNull(subscriptions.paymentId),
              ),
            );

          await tx.insert(subscriptions).values({
            userId,
            planId: plan.id,
            status: 'active',
            startsAt,
            expiresAt,
          });
        }
      }

      return id;
    });

    return this.getProfile(profileId);
  }

  async uploadAdminPhoto(profileId: string, buffer: Buffer, contentType: string, fileSize: number) {
    const [profile] = await this.db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(eq(profiles.id, profileId))
      .limit(1);
    if (!profile) throw new NotFoundException('Profile not found');

    const contentHash = createHash('sha256').update(buffer).digest('hex');
    const [existing] = await this.db
      .select({ id: profilePhotos.id })
      .from(profilePhotos)
      .where(and(eq(profilePhotos.profileId, profileId), eq(profilePhotos.contentHash, contentHash)))
      .limit(1);
    if (existing) {
      throw new BadRequestException('This photo is already on the profile.');
    }

    const { s3Key, bucket } = await this.s3Provider.generateUploadUrl(
      profile.userId,
      'profile_photo',
      contentType,
      fileSize
    );

    await this.s3Provider.putObject(s3Key, buffer, contentType, bucket);
    
    return { s3Key, contentHash };
  }

  async attachPhotos(profileId: string, s3Keys: string[]) {
    const [profile] = await this.db.select({ id: profiles.id, userId: profiles.userId }).from(profiles).where(eq(profiles.id, profileId)).limit(1);
    if (!profile) throw new NotFoundException('Profile not found');

    const badKey = s3Keys.find((key) => !isOwnedPhotoKey(key, profile.userId, 'profile_photo'));
    if (badKey) {
      throw new BadRequestException('s3Keys must be profile photos uploaded through the profile owner\'s presigned URL');
    }

    const existing = await this.db.select().from(profilePhotos).where(eq(profilePhotos.profileId, profileId));
    const startOrder = existing.length;

    await this.db.insert(profilePhotos).values(
      s3Keys.map((s3Key, index) => ({
        profileId,
        s3Key,
        isPrimary: existing.length === 0 && index === 0,
        displayOrder: startOrder + index,
        status: 'approved' as const,
      })),
    );

    // Flips required_complete and auto-verifies staff profiles when Layer B is met.
    await refreshRequiredComplete(this.db, profileId);

    return this.getProfile(profileId);
  }

  /** Accept "168", "168 cm", or 5'6" style heights used by the admin form. */
  private parseHeightCm(raw: string, gender: string): number | null {
    const trimmed = (raw || '').trim();
    if (!trimmed) return null;

    const cmLabel = trimmed.match(/^(\d{2,3})\s*cm$/i);
    if (cmLabel) {
      const n = parseInt(cmLabel[1], 10);
      return n >= 120 && n <= 220 ? n : null;
    }

    if (/^\d{2,3}$/.test(trimmed)) {
      const n = parseInt(trimmed, 10);
      return n >= 120 && n <= 220 ? n : null;
    }

    const ftIn = trimmed.match(/^(\d)\s*['′]\s*(\d{1,2})/);
    if (ftIn) {
      const feet = parseInt(ftIn[1], 10);
      const inches = parseInt(ftIn[2], 10);
      if (inches > 11) return null;
      const cm = Math.round(feet * 30.48 + inches * 2.54);
      return cm >= 120 && cm <= 220 ? cm : null;
    }

    // Last resort: bare parseInt on strings like "160 cm extra" — only if in range.
    const bare = parseInt(trimmed, 10);
    if (!Number.isNaN(bare) && bare >= 120 && bare <= 220) return bare;

    return null;
  }

  async deleteProfile(profileId: string) {
    const profileRecords = await this.db.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.id, profileId));
    if (!profileRecords.length) throw new NotFoundException('Profile not found');
    
    const userId = profileRecords[0].userId;
    
    // Explicitly delete notifications where this profile is the actor, 
    // to ensure they are removed and not just set to null if there's any mismatch.
    await this.db.delete(notifications).where(eq(notifications.actorProfileId, profileId));

    // Delete the user, which should cascade and delete the profile, photos, verifications, etc.
    await this.db.delete(users).where(eq(users.id, userId));
    return { success: true };
  }
}
