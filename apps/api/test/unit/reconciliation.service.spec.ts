import { ReconciliationService } from '../../src/payments/reconciliation.service';
import { PaymentsService } from '../../src/payments/payments.service';

jest.mock('@nestjs/schedule', () => ({
  Cron: () => (_target: unknown, _key: string, descriptor: PropertyDescriptor) => descriptor,
}));

describe('ReconciliationService', () => {
  let service: ReconciliationService;
  let mockDb: { select: jest.Mock };
  let paymentsService: {
    reconcileOrder: jest.Mock;
    flagDiscrepancy: jest.Mock;
    lastStatusCheck: jest.Mock;
    syncOpenRefunds: jest.Mock;
    expireOrder: jest.Mock;
  };

  const createdAt = (msAgo: number) => new Date(Date.now() - msAgo);

  function selectReturning(rows: unknown[]) {
    const q: Record<string, jest.Mock> = {
      from: jest.fn(),
      where: jest.fn(),
      limit: jest.fn(),
    };
    q.from.mockReturnValue(q);
    q.where.mockReturnValue(q);
    q.limit.mockResolvedValue(rows);
    Object.assign(q, {
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(rows).then(resolve, reject),
    });
    return q;
  }

  beforeEach(() => {
    mockDb = { select: jest.fn() };
    paymentsService = {
      reconcileOrder: jest.fn(),
      flagDiscrepancy: jest.fn().mockResolvedValue(undefined),
      lastStatusCheck: jest.fn().mockReturnValue(null),
      syncOpenRefunds: jest.fn().mockResolvedValue(undefined),
      expireOrder: jest.fn().mockResolvedValue(undefined),
    };
    service = new ReconciliationService(mockDb as any, paymentsService as unknown as PaymentsService);
  });

  it('does not call PhonePe before the first 20 second slot', async () => {
    mockDb.select.mockReturnValue(selectReturning([
      { id: 'pay-new', providerOrderId: 'pp_new', createdAt: createdAt(10_000) },
    ]));
    await service.reconcilePendingOrders();
    expect(paymentsService.reconcileOrder).not.toHaveBeenCalled();
    expect(paymentsService.flagDiscrepancy).not.toHaveBeenCalled();
  });

  it('polls an order once the first slot is due', async () => {
    const due = {
      id: 'pay-due',
      providerOrderId: 'pp_due',
      createdAt: createdAt(25_000),
    };
    mockDb.select.mockReturnValue(selectReturning([due]));
    paymentsService.reconcileOrder.mockResolvedValue({ pending: true, status: 'PENDING' });
    await service.reconcilePendingOrders();
    expect(paymentsService.reconcileOrder).toHaveBeenCalledWith(due);
    expect(paymentsService.flagDiscrepancy).not.toHaveBeenCalled();
  });

  it('closes a stalled order locally once it passes expireAfter plus grace', async () => {
    const stale = {
      id: 'pay-old',
      providerOrderId: 'pp_old',
      createdAt: createdAt(3_700_000),
    };
    mockDb.select.mockReturnValue(selectReturning([stale]));
    await service.reconcilePendingOrders();
    expect(paymentsService.expireOrder).toHaveBeenCalledWith(stale);
    expect(paymentsService.reconcileOrder).not.toHaveBeenCalled();
    expect(paymentsService.flagDiscrepancy).not.toHaveBeenCalled();
  });

  it('flags a reconciliation error and logs a capture without an extra discrepancy', async () => {
    const paid = {
      id: 'pay-paid',
      providerOrderId: 'pp_paid',
      createdAt: createdAt(25_000),
    };
    mockDb.select.mockReturnValue(selectReturning([paid]));
    paymentsService.reconcileOrder.mockResolvedValue({ captured: true });
    await service.reconcilePendingOrders();
    expect(paymentsService.flagDiscrepancy).not.toHaveBeenCalled();

    paymentsService.reconcileOrder.mockRejectedValue(new Error('status down'));
    await service.reconcilePendingOrders();
    expect(paymentsService.flagDiscrepancy).toHaveBeenCalledWith(
      'pay-paid',
      null,
      'reconciliation error: status down',
    );
  });

  it('asks the payments service to finish open refunds', async () => {
    await service.reconcileOpenRefunds();
    expect(paymentsService.syncOpenRefunds).toHaveBeenCalled();
  });
});
