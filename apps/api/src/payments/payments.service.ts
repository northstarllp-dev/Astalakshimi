import {
  Injectable,
  Inject,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DB_CLIENT } from '../database/database.constants';
import type { Database, Payment } from '@astalakshimi/database';
import {
  payments,
  subscriptions,
  plans,
  profiles,
  users,
  unlockedContacts,
  chatSessions,
  paymentDiscrepancies,
  paymentRefunds,
} from '@astalakshimi/database';
import { eq, and, gt, desc, gte, isNull, inArray } from 'drizzle-orm';
import { isPlanDowngrade, PLAN_TIER } from '../entitlements/interest-window';
import { isSilverLaunchOfferActive } from '../common/launch-offer';
import {
  StandardCheckoutClient,
  Env,
  MetaInfo,
  StandardCheckoutPayRequest,
  PrefillUserLoginDetails,
  RefundRequest,
  PhonePeException,
} from '@phonepe-pg/pg-sdk-node';
import { createHash, timingSafeEqual } from 'crypto';
import { webhookDedupKey } from './phonepe-poll';

type VerifiedBy = 'client_callback' | 'webhook' | 'reconciliation';

type OrderOutcome = 'completed' | 'failed' | 'pending' | 'mismatch';

const OPEN_REFUND_STATES = ['PENDING', 'CONFIRMED'] as const;
const EXPIRE_AFTER_SECONDS = 3600;

@Injectable()
export class PaymentsService {
  private readonly phonepe: StandardCheckoutClient;
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @Inject(DB_CLIENT) private readonly db: Database,
    private readonly configService: ConfigService,
  ) {
    const clientId = this.configService.get<string>('payments.phonepeClientId') || '';
    const clientSecret = this.configService.get<string>('payments.phonepeClientSecret') || '';
    const clientVersion = this.configService.get<number>('payments.phonepeClientVersion');
    const environment = this.configService.get<string>('payments.phonepeEnvironment') || 'sandbox';
    const env = environment === 'production' ? Env.PRODUCTION : Env.SANDBOX;
    // The SDK reuses its OAuth token until the midpoint of expiresAt, then refreshes.
    // A second getInstance with different credentials throws, so this runs once per process.
    this.phonepe = StandardCheckoutClient.getInstance(
      clientId,
      clientSecret,
      clientVersion ?? 0,
      env,
    );
  }

  private async getActiveSubscription(
    userId: string,
  ): Promise<{ slug: string; hasRow: boolean; isLaunchOffer: boolean }> {
    const rows = await this.db
      .select({ slug: plans.slug, paymentId: subscriptions.paymentId })
      .from(subscriptions)
      .innerJoin(plans, eq(subscriptions.planId, plans.id))
      .where(
        and(
          eq(subscriptions.userId, userId),
          eq(subscriptions.status, 'active'),
          gt(subscriptions.expiresAt, new Date()),
        ),
      );
    if (rows.length === 0) return { slug: 'free', hasRow: false, isLaunchOffer: false };
    // Subscriptions with no payment are the free Silver launch grant; they must
    // never be mistaken for a paid entitlement when pricing an upgrade.
    const best = this.pickBestActive(rows);
    return { slug: best.slug, hasRow: true, isLaunchOffer: best.paymentId === null };
  }

  /**
   * A member can hold a free launch grant and a paid plan at once. The paid
   * (or simply higher-tier) subscription is the one that matters for pricing
   * and downgrade checks, so always pick deterministically: highest tier wins,
   * paid beats free on a tie.
   */
  private pickBestActive<T extends { slug?: string; paymentId: string | null; plan?: { slug: string } }>(
    rows: T[],
  ): T {
    const tierOf = (row: T): number => PLAN_TIER[(row.slug ?? row.plan?.slug) ?? ''] ?? 0;
    return [...rows].sort((a, b) => {
      const tierDiff = tierOf(b) - tierOf(a);
      if (tierDiff !== 0) return tierDiff;
      if ((a.paymentId === null) !== (b.paymentId === null)) return a.paymentId === null ? 1 : -1;
      return 0;
    })[0];
  }

  /**
   * Pick the site the member is actually browsing so the payment gateway can
   * send them back to the same origin. A cross-origin return loses the
   * host-only auth cookies and looks like a logout.
   */
  private resolveFrontendUrl(origin?: string | null): string {
    const configured = this.configService.get<string>('app.frontendUrl') || 'http://localhost:3000';
    const candidate = origin?.trim().replace(/\/+$/, '');
    if (candidate) {
      const allowed = (this.configService.get<string[]>('app.corsOrigins') || []).map((value) =>
        value.trim().replace(/\/+$/, ''),
      );
      if (allowed.includes(candidate)) return candidate;
    }
    return configured.replace(/\/+$/, '');
  }

  async createOrder(userId: string, planIdentifier: string, origin?: string | null) {
    const [profile] = await this.db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    if (!profile) throw new NotFoundException('Profile not found');

    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(planIdentifier);
    const planCondition = isUuid ? eq(plans.id, planIdentifier) : eq(plans.slug, planIdentifier);
    const [plan] = await this.db.select().from(plans).where(planCondition).limit(1);
    if (!plan) throw new NotFoundException(`Plan '${planIdentifier}' not found`);

    const current = await this.getActiveSubscription(userId);
    // A member holding the free Silver launch offer already owns Silver. Charging
    // them ₹299 for the same tier is a no-op, so treat it as already active.
    if (current.isLaunchOffer && plan.slug === current.slug) {
      return {
        alreadyActive: true,
        planId: plan.id,
        planSlug: plan.slug,
        planName: plan.name,
        amount: 0,
        currency: 'INR',
        message: `You already have ${plan.name} from the launch offer — no payment needed.`,
      };
    }
    if (isPlanDowngrade(current.slug, plan.slug)) {
      throw new ForbiddenException(
        `You already have the ${current.slug} plan. Switch to a higher plan instead.`,
      );
    }

    // Silver is free during the launch offer, so never charge for it — grant
    // the same subscription registration gives out. Covers members who
    // registered before the offer or whose grant lapsed.
    if (plan.slug === 'silver' && isSilverLaunchOfferActive() && !current.hasRow) {
      await this.activatePlanSubscription(userId, plan);
      return {
        freeActivated: true,
        planId: plan.id,
        planSlug: plan.slug,
        planName: plan.name,
        amount: 0,
        currency: 'INR',
      };
    }

    const amountPaise = plan.pricePaise;
    if (amountPaise === 0) {
      if (!current.hasRow) {
        await this.activatePlanSubscription(userId, plan);
      }
      return {
        freeActivated: true,
        planId: plan.id,
        planSlug: plan.slug,
        planName: plan.name,
        amount: 0,
        currency: 'INR',
      };
    }

    this.assertPayableAmount(amountPaise);

    // Idempotency: a double-click or quick retry reuses the open order instead
    // of creating a second gateway order and double-charging the member.
    const reusable = await this.findReusableOpenOrder({
      userId,
      planId: plan.id,
      targetProfileId: null,
    });
    if (reusable) {
      return {
        orderId: reusable.payment.providerOrderId,
        redirectUrl: reusable.redirectUrl,
        amount: amountPaise,
        currency: 'INR',
        planId: plan.id,
        planSlug: plan.slug,
        planName: plan.name,
      };
    }

    const [owner] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    const merchantOrderId = this.generateOrderId(profile.id);
    const frontendUrl = this.resolveFrontendUrl(origin);
    const redirectUrl = `${frontendUrl}/checkout/return?orderId=${encodeURIComponent(merchantOrderId)}`;

    // Persist before calling PhonePe so a crash between the two can never leave
    // a live provider order with no local record.
    const [inserted] = await this.db
      .insert(payments)
      .values({
        userId,
        planId: plan.id,
        amountPaise,
        currency: 'INR',
        provider: 'phonepe',
        providerOrderId: merchantOrderId,
        providerStatus: 'PENDING',
        providerMetadata: {},
        status: 'created',
      })
      .returning({ id: payments.id });

    let pay: { orderId: string; state: string; expireAt: number; redirectUrl: string };
    try {
      pay = await this.payOrder({
        merchantOrderId,
        amountPaise,
        redirectUrl,
        message: 'Astalakshimi plan',
        phone: this.optionalPhone(owner?.phone),
        meta: { udf1: userId, udf2: plan.id, udf4: 'plan' },
      });
    } catch (err) {
      await this.markOrderFailed(inserted.id, err);
      throw err;
    }

    await this.db
      .update(payments)
      .set({
        providerMetadata: {
          orderId: pay.orderId,
          expireAt: pay.expireAt,
          redirectUrl: pay.redirectUrl,
        },
        updatedAt: new Date(),
      })
      .where(eq(payments.id, inserted.id));

    return {
      orderId: merchantOrderId,
      redirectUrl: pay.redirectUrl,
      amount: amountPaise,
      currency: 'INR',
      planId: plan.id,
      planSlug: plan.slug,
      planName: plan.name,
    };
  }

  async verifyOrder(userId: string, orderId: string) {
    const payment = await this.loadOwnedPayment(userId, orderId);
    if (payment.status === 'captured') {
      if (payment.planId) {
        const [plan] = await this.db.select().from(plans).where(eq(plans.id, payment.planId)).limit(1);
        if (plan) {
          return {
            success: true,
            planName: plan.name,
            planSlug: plan.slug,
            status: 'COMPLETED',
            message: 'Payment already processed',
          };
        }
      }
      return { success: true, message: 'Payment already processed' };
    }
    if (payment.status === 'refunded') {
      return {
        success: false,
        status: 'REFUNDED',
        message: 'This payment was refunded',
      };
    }
    if (payment.targetProfileId && !payment.planId) {
      throw new BadRequestException('Payment order is a contact unlock');
    }

    const status = await this.fetchOrderStatus(orderId);
    const applied = await this.applyOrderStatus(payment, status, 'client_callback');
    if (applied.outcome === 'mismatch') {
      throw new BadRequestException(applied.reason || 'Payment amount mismatch');
    }
    if (applied.outcome !== 'completed') {
      return {
        success: false,
        status: applied.state,
        outcome: applied.outcome,
        message: applied.outcome === 'failed' ? 'Payment failed' : 'Payment pending',
      };
    }

    if (!payment.planId) throw new NotFoundException('Plan not found');
    const [plan] = await this.db.select().from(plans).where(eq(plans.id, payment.planId)).limit(1);
    if (!plan) throw new NotFoundException('Plan not found');
    return { success: true, planName: plan.name, planSlug: plan.slug, status: 'COMPLETED' };
  }

  /** @deprecated Use verifyOrder. Kept so older call sites compile during the swap. */
  verifyPayment(userId: string, orderId: string) {
    return this.verifyOrder(userId, orderId);
  }

  async handleWebhook(rawBody: Buffer, headers: Record<string, string | string[] | undefined>) {
    const authorization = this.header(headers, 'authorization');
    const username = this.configService.get<string>('payments.phonepeWebhookUsername') || '';
    const password = this.configService.get<string>('payments.phonepeWebhookPassword') || '';
    if (!authorization || !username || !password) {
      throw new UnauthorizedException('Webhook not configured');
    }

    const body = rawBody.toString();
    let parsed: Record<string, unknown>;
    try {
      this.phonepe.validateCallback(username, password, authorization, body);
      parsed = JSON.parse(body) as Record<string, unknown>;
    } catch (err) {
      if (!this.callbackHashMatches(username, password, authorization)) {
        this.logger.warn('Webhook authorization mismatch');
        throw new UnauthorizedException('Invalid webhook signature');
      }
      try {
        parsed = JSON.parse(body) as Record<string, unknown>;
      } catch {
        throw new UnauthorizedException('Invalid webhook signature');
      }
      this.logger.warn('validateCallback rejected a signed body; reading event and payload.state', {
        message: err instanceof Error ? err.message : String(err),
      });
    }

    const event = typeof parsed.event === 'string' ? parsed.event : '';
    const payload =
      parsed.payload && typeof parsed.payload === 'object'
        ? (parsed.payload as Record<string, unknown>)
        : {};
    const state = typeof payload.state === 'string' ? payload.state : '';
    const isRefund = /refund/i.test(event) || typeof payload.merchantRefundId === 'string';

    if (isRefund) {
      return this.applyRefundWebhook(payload, event, state);
    }

    const merchantOrderId = this.stringField(payload, 'originalMerchantOrderId')
      || this.stringField(payload, 'merchantOrderId');
    if (!merchantOrderId || !event) {
      this.logger.log(`Unhandled PhonePe webhook event: ${event || '(missing)'}`);
      return { received: true, ignored: true };
    }

    const eventId = webhookDedupKey(merchantOrderId, event, state);
    const [existing] = await this.db
      .select({ id: payments.id })
      .from(payments)
      .where(eq(payments.webhookEventId, eventId))
      .limit(1);
    if (existing) return { received: true, alreadyProcessed: true };

    const [payment] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.providerOrderId, merchantOrderId))
      .limit(1);
    if (!payment) {
      this.logger.warn(`Webhook for unknown order ${merchantOrderId}`);
      return { received: true, unknownOrder: true };
    }

    const status = await this.fetchOrderStatus(merchantOrderId);
    const applied = await this.applyOrderStatus(payment, status, 'webhook');
    await this.db
      .update(payments)
      .set({ webhookEventId: eventId, updatedAt: new Date() })
      .where(eq(payments.id, payment.id));

    return { received: true, discrepancy: applied.outcome === 'mismatch' };
  }

  async reconcileOrder(payment: Payment) {
    if (!payment.providerOrderId) {
      return { pending: true, status: 'missing_order_id' };
    }
    const providerOrderId = this.metadata(payment).orderId;
    if (typeof providerOrderId !== 'string' || !providerOrderId) {
      // The provider order was never created (a crash between the local insert
      // and the pay call). Polling PhonePe would only produce not-found noise.
      return { pending: true, status: 'provider_order_pending' };
    }
    await this.stampStatusCheck(payment);
    const status = await this.fetchOrderStatus(payment.providerOrderId);
    const applied = await this.applyOrderStatus(payment, status, 'reconciliation');
    if (applied.outcome === 'completed') return { captured: true };
    if (applied.outcome === 'failed') return { failed: true };
    if (applied.outcome === 'mismatch') return { discrepancy: true };
    return { pending: true, status: applied.state };
  }

  lastStatusCheck(payment: Payment): Date | null {
    const raw = this.metadata(payment).lastStatusCheckAt;
    if (typeof raw !== 'string') return null;
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  async syncOpenRefunds() {
    const open = await this.db
      .select()
      .from(paymentRefunds)
      .where(inArray(paymentRefunds.refundStatus, [...OPEN_REFUND_STATES]));

    for (const refund of open) {
      try {
        const status = await this.phonepe.getRefundStatus(refund.refundId);
        await this.applyRefundState(refund.paymentId, refund.refundId, this.rootState(status));
      } catch (err) {
        this.logPhonePe(err);
      }
    }
  }

  async createRefund(input: {
    paymentId: string;
    refundAmountPaise: number;
    refundNote?: string;
    actorUserId: string;
  }) {
    const [payment] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.id, input.paymentId))
      .limit(1);
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== 'captured' && payment.status !== 'refunded') {
      throw new BadRequestException('Only captured payments can be refunded');
    }
    if (payment.status === 'refunded') {
      throw new BadRequestException('Payment is already refunded');
    }
    if (input.refundAmountPaise < 100) {
      throw new BadRequestException('Invalid refund amount');
    }
    if (!payment.providerOrderId) {
      throw new BadRequestException('Payment has no provider order');
    }

    const priorRefunds = await this.db
      .select({ status: paymentRefunds.refundStatus, amount: paymentRefunds.refundAmountPaise })
      .from(paymentRefunds)
      .where(eq(paymentRefunds.paymentId, payment.id));
    const alreadyCompleted = priorRefunds
      .filter((refund) => refund.status === 'COMPLETED')
      .reduce((sum, refund) => sum + refund.amount, 0);
    const refundableRemaining = payment.amountPaise - alreadyCompleted;
    if (input.refundAmountPaise > refundableRemaining) {
      throw new BadRequestException(
        `Only ₹${(refundableRemaining / 100).toFixed(2)} of this payment is still refundable`,
      );
    }

    const [open] = await this.db
      .select({ id: paymentRefunds.id })
      .from(paymentRefunds)
      .where(
        and(
          eq(paymentRefunds.paymentId, payment.id),
          inArray(paymentRefunds.refundStatus, [...OPEN_REFUND_STATES]),
        ),
      )
      .limit(1);
    if (open) {
      throw new BadRequestException('A refund is already in progress for this payment');
    }

    const merchantRefundId = this.generateRefundId(payment.id);
    const request = RefundRequest.builder()
      .amount(input.refundAmountPaise)
      .merchantRefundId(merchantRefundId)
      .originalMerchantOrderId(payment.providerOrderId)
      .build();

    let response: { refundId?: string; state?: string };
    try {
      response = await this.phonepe.refund(request);
    } catch (err) {
      this.rethrowPhonePe(err, 'Failed to initiate refund');
    }

    const state = response.state || 'PENDING';
    await this.db.insert(paymentRefunds).values({
      paymentId: payment.id,
      refundId: merchantRefundId,
      cfRefundId: response.refundId ?? null,
      refundStatus: state,
      refundAmountPaise: input.refundAmountPaise,
      refundNote: input.refundNote || 'Customer dispute refund',
      initiatedBy: input.actorUserId,
    });

    if (state === 'COMPLETED') {
      await this.handleRefund(payment);
    }

    this.logger.warn(`Refund ${merchantRefundId} initiated for payment ${payment.id} by ${input.actorUserId}`);
    return {
      refundId: merchantRefundId,
      status: state,
      amount: input.refundAmountPaise,
    };
  }

  async getUserSubscription(userId: string) {
    const activeRows = await this.db
      .select({
        id: subscriptions.id,
        planId: subscriptions.planId,
        paymentId: subscriptions.paymentId,
        status: subscriptions.status,
        startsAt: subscriptions.startsAt,
        expiresAt: subscriptions.expiresAt,
        plan: plans,
      })
      .from(subscriptions)
      .innerJoin(plans, eq(subscriptions.planId, plans.id))
      .where(
        and(
          eq(subscriptions.userId, userId),
          eq(subscriptions.status, 'active'),
          gt(subscriptions.expiresAt, new Date()),
        ),
      );

    if (activeRows.length === 0) {
      return {
        id: 'free',
        planId: 'free',
        planSlug: 'free',
        planName: 'Free',
        status: 'active',
        startsAt: null,
        expiresAt: null,
      };
    }

    const sub = this.pickBestActive(activeRows);
    return {
      id: sub.id,
      planId: sub.plan.slug,
      planUuid: sub.plan.id,
      planSlug: sub.plan.slug,
      planName: sub.plan.name,
      status: sub.status,
      startsAt: sub.startsAt,
      expiresAt: sub.expiresAt,
      plan: sub.plan,
    };
  }

  async getUserInvoices(userId: string) {
    const records = await this.db
      .select({
        id: payments.id,
        amountPaise: payments.amountPaise,
        currency: payments.currency,
        status: payments.status,
        provider: payments.provider,
        providerOrderId: payments.providerOrderId,
        createdAt: payments.createdAt,
        planName: plans.name,
        planSlug: plans.slug,
      })
      .from(payments)
      .innerJoin(plans, eq(payments.planId, plans.id))
      .where(and(eq(payments.userId, userId), eq(payments.status, 'captured')))
      .orderBy(desc(payments.createdAt));

    return records.map((r) => ({
      id: r.id,
      planId: r.planSlug,
      planName: r.planName,
      amount: `₹${(r.amountPaise / 100).toLocaleString('en-IN')}`,
      method:
        r.provider === 'phonepe' ? 'PhonePe' : r.provider === 'cashfree' ? 'Cashfree' : r.provider,
      status: 'paid',
      paidAt: r.createdAt.toISOString(),
    }));
  }

  async createContactUnlockOrder(userId: string, targetProfileId: string, origin?: string | null) {
    const [profile] = await this.db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    if (!profile) throw new NotFoundException('Profile not found');
    if (profile.id === targetProfileId) {
      throw new BadRequestException('Cannot unlock your own contact');
    }
    const [target] = await this.db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.id, targetProfileId))
      .limit(1);
    if (!target) throw new NotFoundException('Target profile not found');

    // A member who already holds this contact (quota or a past ₹29 payment)
    // must not be charged again for the same phone number.
    const [existingUnlock] = await this.db
      .select({ id: unlockedContacts.id })
      .from(unlockedContacts)
      .where(
        and(
          eq(unlockedContacts.unlockerProfileId, profile.id),
          eq(unlockedContacts.unlockedProfileId, targetProfileId),
        ),
      )
      .limit(1);
    if (existingUnlock) {
      throw new BadRequestException('Contact is already unlocked');
    }

    const amountPaise = 2900;
    this.assertPayableAmount(amountPaise);

    // Same idempotency rule as plan orders: never open a second gateway order
    // for a contact that already has a live one.
    const reusable = await this.findReusableOpenOrder({
      userId,
      planId: null,
      targetProfileId,
    });
    if (reusable) {
      return {
        orderId: reusable.payment.providerOrderId,
        redirectUrl: reusable.redirectUrl,
        amount: amountPaise,
        currency: 'INR',
        targetProfileId,
      };
    }

    const [owner] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    const merchantOrderId = this.generateOrderId(profile.id);
    const frontendUrl = this.resolveFrontendUrl(origin);
    const redirectUrl =
      `${frontendUrl}/checkout/return?orderId=${encodeURIComponent(merchantOrderId)}` +
      `&targetProfileId=${encodeURIComponent(targetProfileId)}`;

    // Persist before calling PhonePe so a crash between the two can never leave
    // a live provider order with no local record.
    const [inserted] = await this.db
      .insert(payments)
      .values({
        userId,
        amountPaise,
        currency: 'INR',
        provider: 'phonepe',
        providerOrderId: merchantOrderId,
        providerStatus: 'PENDING',
        targetProfileId,
        providerMetadata: {},
        status: 'created',
      })
      .returning({ id: payments.id });

    let pay: { orderId: string; state: string; expireAt: number; redirectUrl: string };
    try {
      pay = await this.payOrder({
        merchantOrderId,
        amountPaise,
        redirectUrl,
        message: 'Astalakshimi contact unlock',
        phone: this.optionalPhone(owner?.phone),
        meta: { udf1: userId, udf3: targetProfileId, udf4: 'contact_unlock' },
      });
    } catch (err) {
      await this.markOrderFailed(inserted.id, err);
      throw err;
    }

    await this.db
      .update(payments)
      .set({
        providerMetadata: {
          orderId: pay.orderId,
          expireAt: pay.expireAt,
          redirectUrl: pay.redirectUrl,
        },
        updatedAt: new Date(),
      })
      .where(eq(payments.id, inserted.id));

    return {
      orderId: merchantOrderId,
      redirectUrl: pay.redirectUrl,
      amount: amountPaise,
      currency: 'INR',
      targetProfileId,
    };
  }

  async verifyContactUnlockPayment(userId: string, targetProfileId: string, orderId: string) {
    const payment = await this.loadOwnedPayment(userId, orderId);
    if (!payment.targetProfileId) {
      throw new BadRequestException('Payment order is not bound to a target profile');
    }
    if (targetProfileId && targetProfileId !== payment.targetProfileId) {
      throw new BadRequestException('Target profile does not match the paid order');
    }

    if (payment.status === 'captured') {
      return { success: true, contactPhone: await this.resolveTargetPhone(payment.targetProfileId) };
    }

    const status = await this.fetchOrderStatus(orderId);
    const applied = await this.applyOrderStatus(payment, status, 'client_callback');
    if (applied.outcome === 'mismatch') {
      throw new BadRequestException(applied.reason || 'Payment amount mismatch');
    }
    if (applied.outcome !== 'completed') {
      return { success: false, status: applied.state };
    }

    return { success: true, contactPhone: await this.resolveTargetPhone(payment.targetProfileId) };
  }

  async flagDiscrepancy(
    paymentId: string,
    payload: unknown,
    reason: string,
    extras?: {
      providerStatus?: string | null;
      expectedAmountPaise?: number;
      actualAmountPaise?: number;
    },
  ) {
    this.logger.error(`Payment discrepancy: ${reason}`, { paymentId });
    await this.db
      .update(payments)
      .set({ failureReason: reason, updatedAt: new Date() })
      .where(eq(payments.id, paymentId));
    try {
      await this.db.insert(paymentDiscrepancies).values({
        paymentId,
        reason,
        providerStatus: extras?.providerStatus ?? null,
        expectedAmountPaise: extras?.expectedAmountPaise ?? null,
        actualAmountPaise: extras?.actualAmountPaise ?? null,
        payloadSnapshot: payload ?? null,
      });
    } catch (err: any) {
      this.logger.warn(`Failed to insert discrepancy row for ${paymentId}`, err?.message);
    }
  }

  private async payOrder(input: {
    merchantOrderId: string;
    amountPaise: number;
    redirectUrl: string;
    message: string;
    phone?: string;
    meta: { udf1: string; udf2?: string; udf3?: string; udf4: string };
  }) {
    const meta = MetaInfo.builder();
    meta.udf1(input.meta.udf1);
    if (input.meta.udf2) meta.udf2(input.meta.udf2);
    if (input.meta.udf3) meta.udf3(input.meta.udf3);
    meta.udf4(input.meta.udf4);

    const request = StandardCheckoutPayRequest.builder()
      .merchantOrderId(input.merchantOrderId)
      .amount(input.amountPaise)
      .redirectUrl(input.redirectUrl)
      .expireAfter(EXPIRE_AFTER_SECONDS)
      .message(input.message)
      .metaInfo(meta.build());
    if (input.phone) {
      request.prefillUserLoginDetails(
        PrefillUserLoginDetails.builder().phoneNumber(input.phone).build(),
      );
    }

    let response: { orderId: string; state: string; expireAt: number; redirectUrl: string };
    try {
      response = await this.phonepe.pay(request.build());
    } catch (err) {
      this.rethrowPhonePe(err, 'Failed to create payment order');
    }

    if (response.state !== 'PENDING' || !response.redirectUrl) {
      throw new BadRequestException('Payment could not be started');
    }
    return response;
  }

  private async fetchOrderStatus(merchantOrderId: string) {
    try {
      return await this.phonepe.getOrderStatus(merchantOrderId);
    } catch (err) {
      this.rethrowPhonePe(err, 'Unable to verify payment status');
    }
  }

  private async applyOrderStatus(
    payment: Payment,
    status: {
      state?: string;
      amount?: number;
      metaInfo?: { udf1?: string };
      paymentDetails?: Array<{
        transactionId?: string;
        state?: string;
        errorCode?: string;
        detailedErrorCode?: string;
      }>;
      errorCode?: string;
      detailedErrorCode?: string;
    },
    verifiedBy: VerifiedBy,
  ): Promise<{ outcome: OrderOutcome; state: string; reason?: string }> {
    const state = status.state || 'PENDING';
    const latest = this.latestAttempt(status.paymentDetails);

    if (state === 'COMPLETED') {
      // Grant-time checks. PENDING and FAILED responses never grant, so a
      // missing amount there must not pile up false discrepancy rows.
      const amount = Number(status.amount);
      if (!Number.isFinite(amount) || amount !== payment.amountPaise) {
        await this.flagDiscrepancy(payment.id, status, 'amount mismatch', {
          providerStatus: state,
          expectedAmountPaise: payment.amountPaise,
          actualAmountPaise: Number.isFinite(amount) ? amount : undefined,
        });
        return { outcome: 'mismatch', state, reason: 'Payment amount mismatch' };
      }

      const udf1 = status.metaInfo?.udf1;
      if (udf1 && udf1 !== payment.userId) {
        await this.flagDiscrepancy(payment.id, status, 'metaInfo user mismatch', {
          providerStatus: state,
        });
        return { outcome: 'mismatch', state, reason: 'Payment user mismatch' };
      }

      const capturedNow = await this.capturePayment(
        payment.id,
        latest?.transactionId ?? null,
        verifiedBy,
      );
      if (capturedNow) {
        await this.grantCapturedEntitlements(payment);
      }
      return { outcome: 'completed', state };
    }

    if (state === 'FAILED' && (payment.status === 'created' || payment.status === 'authorized')) {
      const reason = [latest?.errorCode || status.errorCode, latest?.detailedErrorCode || status.detailedErrorCode]
        .filter(Boolean)
        .join(' ') || 'Payment failed';
      await this.db
        .update(payments)
        .set({
          status: 'failed',
          providerStatus: 'FAILED',
          failureReason: reason,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));
      return { outcome: 'failed', state };
    }

    return { outcome: 'pending', state };
  }

  private latestAttempt<T>(details: T[] | undefined): T | undefined {
    if (!details || details.length === 0) return undefined;
    return details[details.length - 1];
  }

  private async applyRefundWebhook(
    payload: Record<string, unknown>,
    event: string,
    payloadState: string,
  ) {
    const merchantRefundId = this.stringField(payload, 'merchantRefundId');
    if (!merchantRefundId) {
      this.logger.log(`Unhandled PhonePe refund webhook: ${event || '(missing)'}`);
      return { received: true, ignored: true };
    }

    const eventId = webhookDedupKey(merchantRefundId, event || 'refund', payloadState);
    const [existing] = await this.db
      .select({ id: payments.id })
      .from(payments)
      .where(eq(payments.webhookEventId, eventId))
      .limit(1);
    if (existing) return { received: true, alreadyProcessed: true };

    const [refund] = await this.db
      .select()
      .from(paymentRefunds)
      .where(eq(paymentRefunds.refundId, merchantRefundId))
      .limit(1);
    if (!refund) {
      this.logger.warn(`Refund webhook for unknown refund ${merchantRefundId}`);
      return { received: true, unknownRefund: true };
    }

    let state = payloadState;
    try {
      const status = await this.phonepe.getRefundStatus(merchantRefundId);
      state = this.rootState(status);
    } catch (err) {
      this.logPhonePe(err);
      if (state !== 'FAILED' && state !== 'PENDING' && state !== 'CONFIRMED') {
        return { received: true, pending: true };
      }
    }

    await this.applyRefundState(refund.paymentId, merchantRefundId, state);
    await this.db
      .update(payments)
      .set({ webhookEventId: eventId, updatedAt: new Date() })
      .where(eq(payments.id, refund.paymentId));
    return { received: true };
  }

  private async applyRefundState(paymentId: string, merchantRefundId: string, state: string) {
    await this.db
      .update(paymentRefunds)
      .set({ refundStatus: state || 'PENDING' })
      .where(eq(paymentRefunds.refundId, merchantRefundId));

    if (state !== 'COMPLETED') return;

    const [payment] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);
    if (payment && payment.status !== 'refunded') {
      await this.handleRefund(payment);
    }
  }

  private async stampStatusCheck(payment: Payment) {
    await this.db
      .update(payments)
      .set({
        providerMetadata: {
          ...this.metadata(payment),
          lastStatusCheckAt: new Date().toISOString(),
        },
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));
  }

  private metadata(payment: Payment): Record<string, unknown> {
    return payment.providerMetadata && typeof payment.providerMetadata === 'object'
      ? payment.providerMetadata
      : {};
  }

  private async loadOwnedPayment(userId: string, orderId: string): Promise<Payment> {
    const [payment] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.providerOrderId, orderId))
      .limit(1);
    if (!payment) throw new NotFoundException('Payment record not found');
    if (payment.userId !== userId) {
      throw new ForbiddenException('Payment does not belong to this user');
    }
    return payment;
  }

  private assertPayableAmount(amountPaise: number) {
    if (amountPaise < 100) {
      throw new BadRequestException('Payment amount must be at least 100 paisa');
    }
  }

  private rootState(status: { state?: string }): string {
    return status.state || 'PENDING';
  }

  private stringField(payload: Record<string, unknown>, key: string): string | undefined {
    const value = payload[key];
    return typeof value === 'string' && value.length > 0 ? value : undefined;
  }

  private callbackHashMatches(username: string, password: string, authorization: string): boolean {
    const expected = createHash('sha256').update(`${username}:${password}`).digest('hex');
    const actual = Buffer.from(authorization);
    const expectedBuf = Buffer.from(expected);
    return expectedBuf.length === actual.length && timingSafeEqual(expectedBuf, actual);
  }

  private logPhonePe(error: unknown) {
    if (error instanceof PhonePeException) {
      this.logger.error('PhonePe request failed', {
        code: error.code,
        message: error.message,
        httpStatusCode: error.httpStatusCode,
        data: error.data,
      });
      return;
    }
    this.logger.error('PhonePe request failed', error instanceof Error ? error.message : error);
  }

  private rethrowPhonePe(error: unknown, fallback: string): never {
    this.logPhonePe(error);
    if (error instanceof PhonePeException) {
      const status = error.httpStatusCode ?? 500;
      if (status >= 400 && status < 500) {
        throw new BadRequestException(error.message || fallback);
      }
    }
    throw new InternalServerErrorException(fallback);
  }

  private async capturePayment(
    paymentId: string,
    providerPaymentId: string | null,
    verifiedBy: VerifiedBy,
  ): Promise<boolean> {
    const updated = await this.db
      .update(payments)
      .set({
        status: 'captured',
        providerPaymentId,
        providerStatus: 'COMPLETED',
        verifiedBy,
        updatedAt: new Date(),
      })
      // Only 'refunded' is blocked: re-capturing it would re-enable a second
      // refund. 'failed' stays allowed so a webhook that lands after our local
      // expiry backstop can still fulfil a payment the member actually made.
      .where(
        and(
          eq(payments.id, paymentId),
          inArray(payments.status, ['created', 'authorized', 'failed']),
        ),
      )
      .returning({ id: payments.id });
    return updated.length > 0;
  }

  private async grantCapturedEntitlements(payment: Payment) {
    if (payment.planId) {
      const [plan] = await this.db.select().from(plans).where(eq(plans.id, payment.planId)).limit(1);
      if (plan) await this.activatePlanSubscription(payment.userId, plan, payment.id);
    }
    if (payment.targetProfileId) {
      await this.recordContactUnlock(payment.userId, payment.targetProfileId, payment.id);
    }
  }

  private async activatePlanSubscription(
    userId: string,
    plan: { id: string; durationDays: number; name: string; slug: string },
    paymentId?: string,
  ) {
    if (paymentId) {
      const [existing] = await this.db
        .select({ id: subscriptions.id })
        .from(subscriptions)
        .where(eq(subscriptions.paymentId, paymentId))
        .limit(1);
      if (existing) return;
    }

    const now = new Date();

    const actives = await this.db
      .select({
        id: subscriptions.id,
        slug: plans.slug,
        paymentId: subscriptions.paymentId,
        expiresAt: subscriptions.expiresAt,
      })
      .from(subscriptions)
      .innerJoin(plans, eq(subscriptions.planId, plans.id))
      .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, 'active')));

    // Free launch grants (paymentId null) are never deactivated: the member
    // keeps their free Silver even after upgrading, and falls back to it once
    // a paid plan lapses. Only paid actives are retired here.
    const paidActiveIds = actives.filter((row) => row.paymentId !== null).map((row) => row.id);
    if (paidActiveIds.length > 0) {
      await this.db
        .update(subscriptions)
        .set({ status: 'expired', expiresAt: now, updatedAt: now })
        .where(inArray(subscriptions.id, paidActiveIds));
    }

    // Renewing the same paid plan extends the clock from the current expiry
    // instead of restarting it, so remaining paid days are never lost.
    const renewed = actives.find(
      (row) => row.slug === plan.slug && row.paymentId !== null && row.expiresAt.getTime() > now.getTime(),
    );
    const base = renewed ? renewed.expiresAt : now;
    const expiresAt = new Date(base.getTime());
    expiresAt.setDate(expiresAt.getDate() + plan.durationDays);

    await this.db.insert(subscriptions).values({
      userId,
      planId: plan.id,
      paymentId: paymentId ?? null,
      startsAt: now,
      expiresAt,
      status: 'active',
    });
  }

  private async recordContactUnlock(userId: string, targetProfileId: string, paymentId: string) {
    const [profile] = await this.db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    if (!profile) throw new NotFoundException('Profile not found');

    const [existingUnlock] = await this.db
      .select({ id: unlockedContacts.id })
      .from(unlockedContacts)
      .where(
        and(
          eq(unlockedContacts.unlockerProfileId, profile.id),
          eq(unlockedContacts.unlockedProfileId, targetProfileId),
        ),
      )
      .limit(1);
    if (!existingUnlock) {
      // The unique pair index makes a concurrent double insert a no-op.
      await this.db
        .insert(unlockedContacts)
        .values({
          unlockerProfileId: profile.id,
          unlockedProfileId: targetProfileId,
          paymentId,
        })
        .onConflictDoNothing();
    }

    const [existingSession] = await this.db
      .select()
      .from(chatSessions)
      .where(
        and(eq(chatSessions.profile1Id, profile.id), eq(chatSessions.profile2Id, targetProfileId)),
      )
      .limit(1);

    if (existingSession) {
      await this.db
        .update(chatSessions)
        .set({ isBlocked: true, blockedReason: 'contact_unlocked' })
        .where(eq(chatSessions.id, existingSession.id));
    } else {
      await this.db.insert(chatSessions).values({
        profile1Id: profile.id,
        profile2Id: targetProfileId,
        isBlocked: true,
        blockedReason: 'contact_unlocked',
      });
    }
  }

  private async handleRefund(payment: Payment) {
    // Only a fully refunded payment revokes the entitlement. Partial refunds
    // (goodwill adjustments) keep the plan and keep the payment refundable for
    // the remainder.
    const refunds = await this.db
      .select({ status: paymentRefunds.refundStatus, amount: paymentRefunds.refundAmountPaise })
      .from(paymentRefunds)
      .where(eq(paymentRefunds.paymentId, payment.id));
    const completedPaise = refunds
      .filter((refund) => refund.status === 'COMPLETED')
      .reduce((sum, refund) => sum + refund.amount, 0);
    const fullyRefunded = completedPaise >= payment.amountPaise;

    if (fullyRefunded) {
      await this.db
        .update(payments)
        .set({ status: 'refunded', updatedAt: new Date() })
        .where(eq(payments.id, payment.id));

      if (payment.planId) {
        await this.db
          .update(subscriptions)
          .set({ status: 'expired', updatedAt: new Date() })
          .where(and(eq(subscriptions.paymentId, payment.id), eq(subscriptions.status, 'active')));
      }
    }
    this.logger.warn(
      `Refund processed for payment ${payment.id}: ${completedPaise}/${payment.amountPaise} paise refunded; entitlement ${
        fullyRefunded ? 'revoked' : 'kept (partial refund)'
      }`,
    );
  }

  private async resolveTargetPhone(targetProfileId: string): Promise<string | null> {
    const [target] = await this.db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(eq(profiles.id, targetProfileId))
      .limit(1);
    if (!target) return null;
    const [owner] = await this.db
      .select({ phone: users.phone })
      .from(users)
      .where(eq(users.id, target.userId))
      .limit(1);
    return owner?.phone ?? null;
  }

  /**
   * Terminal backstop used by reconciliation: an order past its expireAfter
   * can no longer complete at the gateway, so close it locally instead of
   * polling forever. Only 'created' rows move, so a late webhook that flips a
   * paid order to COMPLETED still captures it normally.
   */
  async expireOrder(payment: Payment) {
    await this.db
      .update(payments)
      .set({
        status: 'failed',
        providerStatus: 'EXPIRED',
        failureReason: 'order expired',
        updatedAt: new Date(),
      })
      .where(and(eq(payments.id, payment.id), eq(payments.status, 'created')));
  }

  private async findReusableOpenOrder(input: {
    userId: string;
    planId: string | null;
    targetProfileId: string | null;
  }): Promise<{ payment: Payment; redirectUrl: string } | null> {
    // Reuse window is half the order lifetime: long enough that a double-click
    // or quick retry lands on the same checkout, short enough that the stored
    // redirect is still comfortably fresh.
    const since = new Date(Date.now() - 30 * 60_000);
    const [payment] = await this.db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.userId, input.userId),
          eq(payments.provider, 'phonepe'),
          eq(payments.status, 'created'),
          gte(payments.createdAt, since),
          input.planId ? eq(payments.planId, input.planId) : isNull(payments.planId),
          input.targetProfileId
            ? eq(payments.targetProfileId, input.targetProfileId)
            : isNull(payments.targetProfileId),
        ),
      )
      .orderBy(desc(payments.createdAt))
      .limit(1);
    if (!payment) return null;
    const redirectUrl = this.metadata(payment).redirectUrl;
    if (typeof redirectUrl !== 'string' || !redirectUrl) return null;
    return { payment, redirectUrl };
  }

  private async markOrderFailed(paymentId: string, error: unknown) {
    const reason = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    await this.db
      .update(payments)
      .set({
        status: 'failed',
        providerStatus: 'FAILED',
        failureReason: reason,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, paymentId));
  }

  private generateOrderId(profileId: string): string {
    const nonce = Math.random().toString(36).slice(2, 8);
    return `pp_${profileId.substring(0, 8)}_${Date.now().toString(36)}_${nonce}`;
  }

  private generateRefundId(paymentId: string): string {
    const nonce = Math.random().toString(36).slice(2, 8);
    return `rf_${paymentId.substring(0, 8)}_${Date.now().toString(36)}_${nonce}`;
  }

  private optionalPhone(phone?: string | null): string | undefined {
    const digits = (phone || '').replace(/\D/g, '');
    if (digits.length >= 10) return digits.slice(-10);
    return undefined;
  }

  private header(
    headers: Record<string, string | string[] | undefined>,
    name: string,
  ): string | undefined {
    const raw = headers[name] ?? headers[name.toLowerCase()];
    if (Array.isArray(raw)) return raw[0];
    return raw;
  }
}
