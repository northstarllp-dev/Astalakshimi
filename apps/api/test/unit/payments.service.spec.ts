import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { PaymentsService } from '../../src/payments/payments.service';
import { StandardCheckoutClient, PhonePeException } from '@phonepe-pg/pg-sdk-node';

function recordingBuilder() {
  const record: Record<string, unknown> = {};
  const builder: Record<string, unknown> = {
    build: () => record,
  };
  for (const name of [
    'merchantOrderId',
    'amount',
    'redirectUrl',
    'expireAfter',
    'message',
    'metaInfo',
    'prefillUserLoginDetails',
    'udf1',
    'udf2',
    'udf3',
    'udf4',
    'phoneNumber',
    'merchantRefundId',
    'originalMerchantOrderId',
  ]) {
    builder[name] = (value: unknown) => {
      record[name] = value;
      return builder;
    };
  }
  return builder;
}

const phonepe = {
  pay: jest.fn(),
  getOrderStatus: jest.fn(),
  refund: jest.fn(),
  getRefundStatus: jest.fn(),
  validateCallback: jest.fn(),
};

jest.mock('@phonepe-pg/pg-sdk-node', () => ({
  Env: { SANDBOX: 'SANDBOX', PRODUCTION: 'PRODUCTION' },
  PhonePeException: class PhonePeException extends Error {
    httpStatusCode?: number;
    code?: string;
    data?: unknown;
    constructor(message: string, httpStatusCode?: number) {
      super(message);
      this.name = 'PhonePeException';
      this.httpStatusCode = httpStatusCode;
    }
  },
  StandardCheckoutClient: {
    getInstance: jest.fn(() => phonepe),
  },
  StandardCheckoutPayRequest: { builder: () => recordingBuilder() },
  MetaInfo: { builder: () => recordingBuilder() },
  PrefillUserLoginDetails: { builder: () => recordingBuilder() },
  RefundRequest: { builder: () => recordingBuilder() },
}));

function selectReturning(rows: unknown[]) {
  const q: Record<string, jest.Mock> = {
    from: jest.fn(),
    where: jest.fn(),
    innerJoin: jest.fn(),
    leftJoin: jest.fn(),
    orderBy: jest.fn(),
    limit: jest.fn(),
  };
  q.from.mockReturnValue(q);
  q.where.mockReturnValue(q);
  q.innerJoin.mockReturnValue(q);
  q.leftJoin.mockReturnValue(q);
  q.orderBy.mockReturnValue(q);
  q.limit.mockResolvedValue(rows);
  Object.assign(q, {
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(rows).then(resolve, reject),
  });
  return q;
}

function queueSelect(db: { select: jest.Mock }, responses: unknown[][]) {
  let i = 0;
  db.select.mockImplementation(() => selectReturning(responses[i++] ?? []));
}

describe('PaymentsService (PhonePe)', () => {
  let paymentsService: PaymentsService;
  let mockDb: any;
  let sets: jest.Mock;

  const profile = { id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', userId: 'user-1', fullName: 'Ada' };
  const paidPlan = {
    id: 'plan-silver',
    slug: 'silver',
    name: 'Silver',
    pricePaise: 29900,
    durationDays: 30,
  };
  const freePlan = {
    id: 'plan-free',
    slug: 'free',
    name: 'Free',
    pricePaise: 0,
    durationDays: 36500,
  };
  const tinyPlan = { ...paidPlan, id: 'plan-tiny', pricePaise: 50 };
  const owner = { id: 'user-1', email: 'ada@example.com', phone: '9876543210' };
  const createdPayment = {
    id: 'pay-1',
    userId: 'user-1',
    planId: paidPlan.id,
    targetProfileId: null,
    amountPaise: 29900,
    currency: 'INR',
    provider: 'phonepe',
    providerOrderId: 'pp_order_1',
    status: 'created',
    createdAt: new Date(),
    providerMetadata: {},
  };

  beforeEach(() => {
    jest.clearAllMocks();
    phonepe.pay.mockResolvedValue({
      orderId: 'OMO1',
      state: 'PENDING',
      expireAt: 1_700_000_000_000,
      redirectUrl: 'https://mercury-uat.phonepe.com/transact/token',
    });
    phonepe.getOrderStatus.mockResolvedValue({
      state: 'COMPLETED',
      amount: 29900,
      metaInfo: { udf1: 'user-1' },
      paymentDetails: [{ transactionId: 'tx-1', state: 'COMPLETED' }],
    });
    phonepe.refund.mockResolvedValue({ refundId: 'OMR1', state: 'PENDING' });
    phonepe.validateCallback.mockImplementation(() => undefined);

    const updateChain: Record<string, jest.Mock> = {
      set: jest.fn(),
      where: jest.fn(),
      returning: jest.fn(),
    };
    sets = updateChain.set;
    updateChain.set.mockReturnValue(updateChain);
    updateChain.where.mockReturnValue(updateChain);
    updateChain.returning.mockResolvedValue([{ id: 'pay-1' }]);
    Object.assign(updateChain, {
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(undefined).then(resolve, reject),
    });

    mockDb = {
      select: jest.fn(),
      insert: jest.fn().mockReturnValue({
        values: jest.fn().mockReturnValue({
          onConflictDoNothing: jest.fn().mockResolvedValue(undefined),
        }),
      }),
      update: jest.fn().mockReturnValue(updateChain),
    };

    const config = {
      get: jest.fn((key: string) => {
        const map: Record<string, unknown> = {
          'payments.phonepeClientId': 'TEST_ID',
          'payments.phonepeClientSecret': 'TEST_SECRET',
          'payments.phonepeClientVersion': 1,
          'payments.phonepeEnvironment': 'sandbox',
          'payments.phonepeWebhookUsername': 'webhook-user',
          'payments.phonepeWebhookPassword': 'webhook-pass',
          'app.frontendUrl': 'http://localhost:3000',
          'app.corsOrigins': [
            'http://localhost:3000',
            'https://www.salmamatrimony.in',
            'https://salmamatrimony.in',
          ],
        };
        return map[key] ?? null;
      }),
    };
    paymentsService = new PaymentsService(mockDb, config as any);
  });

  describe('createOrder', () => {
    it('throws if the user has no profile', async () => {
      queueSelect(mockDb, [[]]);
      await expect(paymentsService.createOrder('user-1', 'silver')).rejects.toThrow(NotFoundException);
    });

    it('activates a free plan without calling pay', async () => {
      queueSelect(mockDb, [[profile], [freePlan], []]);
      const result = await paymentsService.createOrder('user-1', 'free');
      expect(result).toMatchObject({ freeActivated: true, planSlug: 'free', amount: 0 });
      expect(phonepe.pay).not.toHaveBeenCalled();
    });

    it('rejects an amount under 100 paisa before pay', async () => {
      queueSelect(mockDb, [[profile], [tinyPlan], []]);
      await expect(paymentsService.createOrder('user-1', 'silver')).rejects.toThrow(
        'Payment amount must be at least 100 paisa',
      );
      expect(phonepe.pay).not.toHaveBeenCalled();
    });

    it('pays in paisa and returns the PhonePe redirect unchanged', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [], [owner]]);
      const result = await paymentsService.createOrder('user-1', 'silver');
      const request = phonepe.pay.mock.calls[0][0];
      expect(request.amount).toBe(29900);
      expect(request.expireAfter).toBe(3600);
      expect(request.message).toBe('Astalakshimi plan');
      expect(request.metaInfo).toMatchObject({ udf1: 'user-1', udf2: 'plan-silver', udf4: 'plan' });
      expect(request.metaInfo.udf3).toBeUndefined();
      expect(request.prefillUserLoginDetails).toMatchObject({ phoneNumber: '9876543210' });
      expect(result.redirectUrl).toBe('https://mercury-uat.phonepe.com/transact/token');
      expect(result.orderId).toMatch(/^pp_/);
      expect(result).not.toHaveProperty('paymentSessionId');
      const inserted = mockDb.insert.mock.results[0].value.values.mock.calls[0][0];
      expect(inserted.provider).toBe('phonepe');
      expect(inserted.providerOrderId).toBe(result.orderId);
      expect(inserted.providerStatus).toBe('PENDING');
      expect(inserted.providerMetadata).toEqual({ orderId: 'OMO1', expireAt: 1_700_000_000_000 });
      expect(StandardCheckoutClient.getInstance).toHaveBeenCalled();
    });

    it('does not insert or redirect when pay is not PENDING', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [], [owner]]);
      phonepe.pay.mockResolvedValue({
        orderId: 'OMO1',
        state: 'FAILED',
        expireAt: 1,
        redirectUrl: 'https://mercury-uat.phonepe.com/transact/token',
      });
      await expect(paymentsService.createOrder('user-1', 'silver')).rejects.toThrow(BadRequestException);
      expect(mockDb.insert).not.toHaveBeenCalled();
    });

    it('does not insert when PhonePe returns no redirect', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [], [owner]]);
      phonepe.pay.mockResolvedValue({ orderId: 'OMO1', state: 'PENDING', expireAt: 1, redirectUrl: '' });
      await expect(paymentsService.createOrder('user-1', 'silver')).rejects.toThrow(BadRequestException);
      expect(mockDb.insert).not.toHaveBeenCalled();
    });

    it('omits the phone prefill when the profile has fewer than 10 digits', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [], [{ ...owner, phone: '12345' }]]);
      await paymentsService.createOrder('user-1', 'silver');
      expect(phonepe.pay.mock.calls[0][0].prefillUserLoginDetails).toBeUndefined();
    });

    it('rejects a lower-tier purchase while a higher plan is active', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [{ slug: 'gold', paymentId: 'pay-1' }]]);
      await expect(paymentsService.createOrder('user-1', 'silver')).rejects.toThrow(ForbiddenException);
      expect(phonepe.pay).not.toHaveBeenCalled();
    });

    it('does not charge for Silver the member already holds from the launch offer', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [{ slug: 'silver', paymentId: null }]]);
      const result = await paymentsService.createOrder('user-1', 'silver');
      expect(result).toMatchObject({ alreadyActive: true, planSlug: 'silver', amount: 0 });
      expect(phonepe.pay).not.toHaveBeenCalled();
      expect(mockDb.insert).not.toHaveBeenCalled();
    });

    it('still charges for a paid Silver subscription they bought', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [{ slug: 'silver', paymentId: 'pay-1' }], [owner]]);
      const result = await paymentsService.createOrder('user-1', 'silver');
      expect(phonepe.pay).toHaveBeenCalled();
      expect(result).toMatchObject({ orderId: expect.stringContaining('pp_') });
    });

    it('returns the member to the origin site they are browsing', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [], [owner]]);
      await paymentsService.createOrder('user-1', 'silver', 'https://www.salmamatrimony.in');
      expect(phonepe.pay.mock.calls[0][0].redirectUrl).toMatch(
        /^https:\/\/www\.salmamatrimony\.in\/checkout\/return\?orderId=/,
      );
    });

    it('ignores an unknown origin and uses the configured frontend', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [], [owner]]);
      await paymentsService.createOrder('user-1', 'silver', 'https://evil.example.com');
      expect(phonepe.pay.mock.calls[0][0].redirectUrl).toMatch(
        /^http:\/\/localhost:3000\/checkout\/return\?orderId=/,
      );
    });

    it('tolerates a trailing slash on the origin', async () => {
      queueSelect(mockDb, [[profile], [paidPlan], [], [owner]]);
      await paymentsService.createOrder('user-1', 'silver', 'https://salmamatrimony.in/');
      expect(phonepe.pay.mock.calls[0][0].redirectUrl).toMatch(
        /^https:\/\/salmamatrimony\.in\/checkout\/return\?orderId=/,
      );
    });
  });

  describe('createContactUnlockOrder', () => {
    it('pays 2900 paisa and stores the target profile', async () => {
      queueSelect(mockDb, [[profile], [{ id: 'target-1' }], [], [owner]]);
      const result = await paymentsService.createContactUnlockOrder('user-1', 'target-1');
      const request = phonepe.pay.mock.calls[0][0];
      expect(request.amount).toBe(2900);
      expect(request.expireAfter).toBe(3600);
      expect(request.message).toBe('Astalakshimi contact unlock');
      expect(request.metaInfo).toMatchObject({
        udf1: 'user-1',
        udf3: 'target-1',
        udf4: 'contact_unlock',
      });
      expect(request.metaInfo.udf2).toBeUndefined();
      expect(request.prefillUserLoginDetails).toMatchObject({ phoneNumber: '9876543210' });
      expect(request.redirectUrl).toContain('targetProfileId=target-1');
      expect(result.redirectUrl).toBe('https://mercury-uat.phonepe.com/transact/token');
      const inserted = mockDb.insert.mock.results[0].value.values.mock.calls[0][0];
      expect(inserted.provider).toBe('phonepe');
      expect(inserted.providerOrderId).toBe(result.orderId);
      expect(inserted.targetProfileId).toBe('target-1');
      expect(inserted.providerMetadata).toEqual({ orderId: 'OMO1', expireAt: 1_700_000_000_000 });
    });

    it('refuses a paid order for an already-unlocked contact', async () => {
      queueSelect(mockDb, [[profile], [{ id: 'target-1' }], [{ id: 'existing-unlock' }]]);
      await expect(paymentsService.createContactUnlockOrder('user-1', 'target-1')).rejects.toThrow(
        'Contact is already unlocked',
      );
      expect(phonepe.pay).not.toHaveBeenCalled();
      expect(mockDb.insert).not.toHaveBeenCalled();
    });

    it('returns the member to the origin site they are browsing', async () => {
      queueSelect(mockDb, [[profile], [{ id: 'target-1' }], [], [owner]]);
      await paymentsService.createContactUnlockOrder(
        'user-1',
        'target-1',
        'https://www.salmamatrimony.in',
      );
      expect(phonepe.pay.mock.calls[0][0].redirectUrl).toMatch(
        /^https:\/\/www\.salmamatrimony\.in\/checkout\/return\?orderId=.*&targetProfileId=target-1$/,
      );
    });
  });

  describe('verifyOrder', () => {
    it('grants once when the order state is COMPLETED', async () => {
      queueSelect(mockDb, [[createdPayment], [paidPlan], [], [paidPlan]]);
      const result = await paymentsService.verifyOrder('user-1', 'pp_order_1');
      expect(result).toMatchObject({ success: true, planSlug: 'silver', status: 'COMPLETED' });
      expect(sets).toHaveBeenCalledWith(expect.objectContaining({
        status: 'captured',
        providerStatus: 'COMPLETED',
        providerPaymentId: 'tx-1',
      }));

      phonepe.getOrderStatus.mockClear();
      queueSelect(mockDb, [[{ ...createdPayment, status: 'captured' }]]);
      const again = await paymentsService.verifyOrder('user-1', 'pp_order_1');
      expect(again).toMatchObject({ success: true, message: 'Payment already processed' });
      expect(phonepe.getOrderStatus).not.toHaveBeenCalled();
    });

    it('does not grant a completed attempt while the order is PENDING', async () => {
      queueSelect(mockDb, [[createdPayment]]);
      phonepe.getOrderStatus.mockResolvedValue({
        state: 'PENDING',
        amount: 29900,
        metaInfo: { udf1: 'user-1' },
        paymentDetails: [{ transactionId: 'tx-1', state: 'COMPLETED' }],
      });
      const result = await paymentsService.verifyOrder('user-1', 'pp_order_1');
      expect(result).toMatchObject({ success: false, status: 'PENDING' });
      expect(sets).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'captured' }));
    });

    it('flags an amount mismatch and does not grant', async () => {
      queueSelect(mockDb, [[createdPayment]]);
      phonepe.getOrderStatus.mockResolvedValue({
        state: 'COMPLETED',
        amount: 100,
        metaInfo: { udf1: 'user-1' },
        paymentDetails: [],
      });
      await expect(paymentsService.verifyOrder('user-1', 'pp_order_1')).rejects.toThrow(
        'Payment amount mismatch',
      );
      expect(sets).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'captured' }));
      expect(mockDb.insert).toHaveBeenCalled();
    });

    it('does not grant when metaInfo.udf1 is a different user', async () => {
      queueSelect(mockDb, [[createdPayment]]);
      phonepe.getOrderStatus.mockResolvedValue({
        state: 'COMPLETED',
        amount: 29900,
        metaInfo: { udf1: 'someone-else' },
        paymentDetails: [{ transactionId: 'tx-1', state: 'COMPLETED' }],
      });
      await expect(paymentsService.verifyOrder('user-1', 'pp_order_1')).rejects.toThrow(
        'Payment user mismatch',
      );
      expect(sets).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'captured' }));
    });

    it('grants from the root state when the status body has an unknown field', async () => {
      queueSelect(mockDb, [[createdPayment], [paidPlan], [], [paidPlan]]);
      phonepe.getOrderStatus.mockResolvedValue({
        state: 'COMPLETED',
        amount: 29900,
        metaInfo: { udf1: 'user-1' },
        paymentDetails: [{ transactionId: 'tx-1', state: 'COMPLETED' }],
        unexpectedAttempt: { state: 'FAILED', nested: true },
      });
      const result = await paymentsService.verifyOrder('user-1', 'pp_order_1');
      expect(result).toMatchObject({ success: true, status: 'COMPLETED' });
      expect(sets).toHaveBeenCalledWith(expect.objectContaining({ status: 'captured' }));
    });

    it('does not flag a discrepancy when a pending status omits the amount', async () => {
      queueSelect(mockDb, [[createdPayment]]);
      phonepe.getOrderStatus.mockResolvedValue({ state: 'PENDING', paymentDetails: [] });
      const result = await paymentsService.verifyOrder('user-1', 'pp_order_1');
      expect(result).toMatchObject({ success: false, status: 'PENDING' });
      expect(mockDb.insert).not.toHaveBeenCalled();
      expect(sets).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'captured' }));
    });

    it('does not grant a FAILED order', async () => {
      queueSelect(mockDb, [[createdPayment]]);
      phonepe.getOrderStatus.mockResolvedValue({
        state: 'FAILED',
        amount: 29900,
        errorCode: 'DECLINED',
        paymentDetails: [{ state: 'FAILED', errorCode: 'DECLINED', detailedErrorCode: 'ZM' }],
      });
      const result = await paymentsService.verifyOrder('user-1', 'pp_order_1');
      expect(result).toMatchObject({ success: false, status: 'FAILED' });
      expect(sets).toHaveBeenCalledWith(expect.objectContaining({
        status: 'failed',
        failureReason: 'DECLINED ZM',
      }));
    });
  });

  describe('handleWebhook', () => {
    const auth = createHash('sha256').update('webhook-user:webhook-pass').digest('hex');

    it('returns 401 when the authorization hash does not match', async () => {
      phonepe.validateCallback.mockImplementation(() => {
        throw new PhonePeException('Invalid Callback', 417);
      });
      await expect(
        paymentsService.handleWebhook(Buffer.from('{}'), { authorization: 'nope' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(phonepe.getOrderStatus).not.toHaveBeenCalled();
    });

    it('returns 401 for a full-length wrong hash', async () => {
      phonepe.validateCallback.mockImplementation(() => {
        throw new PhonePeException('Invalid Callback', 417);
      });
      await expect(
        paymentsService.handleWebhook(Buffer.from('{}'), { authorization: 'a'.repeat(64) }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(phonepe.getOrderStatus).not.toHaveBeenCalled();
    });

    it('grants from event and payload only after getOrderStatus, ignoring type', async () => {
      queueSelect(mockDb, [[], [createdPayment], [paidPlan], []]);
      const body = JSON.stringify({
        type: 'PG_ORDER_FAILED',
        event: 'checkout.order.completed',
        payload: {
          originalMerchantOrderId: 'pp_order_1',
          orderId: 'OMO1',
          state: 'COMPLETED',
        },
      });
      const result = await paymentsService.handleWebhook(Buffer.from(body), { authorization: auth });
      expect(result).toEqual({ received: true, discrepancy: false });
      expect(phonepe.getOrderStatus).toHaveBeenCalledWith('pp_order_1');
      expect(sets).toHaveBeenCalledWith(expect.objectContaining({ status: 'captured' }));
    });

    it('does not mark a refund CONFIRMED as refunded', async () => {
      queueSelect(mockDb, [
        [],
        [{ id: 'refund-row', paymentId: 'pay-1', refundId: 'rf_1' }],
      ]);
      phonepe.getRefundStatus.mockResolvedValue({ state: 'CONFIRMED' });
      const body = JSON.stringify({
        event: 'pg.refund.accepted',
        payload: { merchantRefundId: 'rf_1', state: 'CONFIRMED' },
      });
      await paymentsService.handleWebhook(Buffer.from(body), { authorization: auth });
      expect(phonepe.getRefundStatus).toHaveBeenCalledWith('rf_1');
      expect(sets).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'refunded' }));
    });

    it('marks the payment refunded only when refund status is COMPLETED', async () => {
      queueSelect(mockDb, [
        [],
        [{ id: 'refund-row', paymentId: 'pay-1', refundId: 'rf_1' }],
        [{ ...createdPayment, status: 'captured', planId: paidPlan.id }],
      ]);
      phonepe.getRefundStatus.mockResolvedValue({ state: 'COMPLETED' });
      const body = JSON.stringify({
        event: 'pg.refund.completed',
        payload: { merchantRefundId: 'rf_1', state: 'COMPLETED' },
      });
      await paymentsService.handleWebhook(Buffer.from(body), { authorization: auth });
      expect(phonepe.getRefundStatus).toHaveBeenCalledWith('rf_1');
      expect(sets).toHaveBeenCalledWith(expect.objectContaining({ status: 'refunded' }));
    });

    it('reads event and payload.state when a signed body has an unknown field', async () => {
      queueSelect(mockDb, [[], [createdPayment], [paidPlan], []]);
      phonepe.validateCallback.mockImplementation(() => {
        throw new PhonePeException('Could not deserialize callback', 417);
      });
      const body = JSON.stringify({
        type: 'PG_ORDER_FAILED',
        event: 'checkout.order.completed',
        unexpected: { keep: true },
        payload: {
          originalMerchantOrderId: 'pp_order_1',
          state: 'COMPLETED',
          extra: 'ignored',
        },
      });
      const result = await paymentsService.handleWebhook(Buffer.from(body), { authorization: auth });
      expect(result).toEqual({ received: true, discrepancy: false });
      expect(phonepe.getOrderStatus).toHaveBeenCalledWith('pp_order_1');
      expect(sets).toHaveBeenCalledWith(expect.objectContaining({ status: 'captured' }));
    });
  });

  describe('createRefund', () => {
    const captured = { ...createdPayment, status: 'captured', providerOrderId: 'pp_order_1' };

    it('sends originalMerchantOrderId and paisa', async () => {
      queueSelect(mockDb, [[captured], []]);
      const result = await paymentsService.createRefund({
        paymentId: 'pay-1',
        refundAmountPaise: 29900,
        actorUserId: 'user-1',
      });
      const request = phonepe.refund.mock.calls[0][0];
      expect(request.amount).toBe(29900);
      expect(request.originalMerchantOrderId).toBe('pp_order_1');
      expect(request.merchantRefundId).toMatch(/^rf_/);
      expect(result.status).toBe('PENDING');
      expect(sets).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'refunded' }));
    });

    it('rejects an amount above the order or below 100 paisa', async () => {
      queueSelect(mockDb, [[captured], [captured]]);
      await expect(
        paymentsService.createRefund({
          paymentId: 'pay-1',
          refundAmountPaise: 50,
          actorUserId: 'user-1',
        }),
      ).rejects.toThrow('Invalid refund amount');
      await expect(
        paymentsService.createRefund({
          paymentId: 'pay-1',
          refundAmountPaise: 30000,
          actorUserId: 'user-1',
        }),
      ).rejects.toThrow('Invalid refund amount');
      expect(phonepe.refund).not.toHaveBeenCalled();
    });

    it('blocks a second refund while one is CONFIRMED', async () => {
      queueSelect(mockDb, [[captured], [{ id: 'open-refund' }]]);
      await expect(
        paymentsService.createRefund({
          paymentId: 'pay-1',
          refundAmountPaise: 29900,
          actorUserId: 'user-1',
        }),
      ).rejects.toThrow('A refund is already in progress');
      expect(phonepe.refund).not.toHaveBeenCalled();
    });

    it('uses a new merchantRefundId after a FAILED refund', async () => {
      queueSelect(mockDb, [[captured], []]);
      phonepe.refund.mockResolvedValueOnce({ refundId: 'OMR1', state: 'FAILED' });
      await paymentsService.createRefund({
        paymentId: 'pay-1',
        refundAmountPaise: 29900,
        actorUserId: 'user-1',
      });
      queueSelect(mockDb, [[captured], []]);
      phonepe.refund.mockResolvedValueOnce({ refundId: 'OMR2', state: 'PENDING' });
      await paymentsService.createRefund({
        paymentId: 'pay-1',
        refundAmountPaise: 29900,
        actorUserId: 'user-1',
      });
      const first = phonepe.refund.mock.calls[0][0].merchantRefundId;
      const second = phonepe.refund.mock.calls[1][0].merchantRefundId;
      expect(first).not.toBe(second);
      expect(sets).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'refunded' }));
    });
  });

  describe('verifyContactUnlockPayment', () => {
    const unlockPayment = {
      ...createdPayment,
      planId: null,
      targetProfileId: 'target-1',
      amountPaise: 2900,
    };

    it('records the unlock against the payment and does not grant a plan', async () => {
      queueSelect(mockDb, [
        [unlockPayment],
        [profile],
        [],
        [],
        [{ userId: 'owner-2' }],
        [{ phone: '9000000000' }],
      ]);
      phonepe.getOrderStatus.mockResolvedValue({
        state: 'COMPLETED',
        amount: 2900,
        metaInfo: { udf1: 'user-1' },
        paymentDetails: [{ transactionId: 'tx-unlock', state: 'COMPLETED' }],
      });
      const result = await paymentsService.verifyContactUnlockPayment('user-1', 'target-1', 'pp_order_1');
      expect(result).toEqual({ success: true, contactPhone: '9000000000' });
      const inserted = mockDb.insert.mock.results[0].value.values.mock.calls.map(
        (call: unknown[]) => call[0],
      );
      expect(inserted).toEqual(expect.arrayContaining([
        expect.objectContaining({
          unlockerProfileId: profile.id,
          unlockedProfileId: 'target-1',
          paymentId: 'pay-1',
        }),
      ]));
      expect(sets).not.toHaveBeenCalledWith(expect.objectContaining({ status: 'active' }));
    });

    it('rejects a target that does not match the paid order', async () => {
      queueSelect(mockDb, [[unlockPayment]]);
      await expect(
        paymentsService.verifyContactUnlockPayment('user-1', 'other-target', 'pp_order_1'),
      ).rejects.toThrow('Target profile does not match the paid order');
      expect(phonepe.getOrderStatus).not.toHaveBeenCalled();
    });
  });
});
