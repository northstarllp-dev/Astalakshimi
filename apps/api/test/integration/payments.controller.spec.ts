import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { PaymentsController } from '../../src/payments/payments.controller';
import { PaymentsService } from '../../src/payments/payments.service';
import { ROLES_KEY } from '../../src/common/decorators/roles.decorator';
import type { UserSession } from '@astalakshimi/types';

describe('PaymentsController (PhonePe)', () => {
  let controller: PaymentsController;
  let paymentsService: jest.Mocked<PaymentsService>;

  const mockUserSession: UserSession = {
    userId: 'user-uuid-1',
    phone: '9876543210',
    role: 'member',
  };

  beforeEach(async () => {
    const mockPaymentsService = {
      createOrder: jest.fn(),
      verifyOrder: jest.fn(),
      getUserSubscription: jest.fn(),
      getUserInvoices: jest.fn(),
      createRefund: jest.fn(),
      handleWebhook: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [{ provide: PaymentsService, useValue: mockPaymentsService }],
    }).compile();

    controller = module.get(PaymentsController);
    paymentsService = module.get(PaymentsService);
  });

  it('creates an order for the signed-in member', async () => {
    const expected = {
      orderId: 'pp_order_1',
      redirectUrl: 'https://mercury-uat.phonepe.com/transact/token',
      amount: 29900,
      currency: 'INR',
    };
    paymentsService.createOrder.mockResolvedValue(expected as any);
    const result = await controller.createOrder(mockUserSession, { planId: 'silver' }, undefined);
    expect(paymentsService.createOrder).toHaveBeenCalledWith(
      mockUserSession.userId,
      'silver',
      undefined,
    );
    expect(result).toEqual(expected);
  });

  it('forwards the browsing origin so payment returns to the same host', async () => {
    paymentsService.createOrder.mockResolvedValue({} as any);
    await controller.createOrder(
      mockUserSession,
      { planId: 'silver' },
      'https://www.salmamatrimony.in',
    );
    expect(paymentsService.createOrder).toHaveBeenCalledWith(
      mockUserSession.userId,
      'silver',
      'https://www.salmamatrimony.in',
    );
  });

  it('verifies the order server-side', async () => {
    const expected = { success: true, planName: 'Silver', planSlug: 'silver', status: 'COMPLETED' };
    paymentsService.verifyOrder.mockResolvedValue(expected as any);
    const result = await controller.verifyOrder(mockUserSession, { orderId: 'pp_order_1' });
    expect(paymentsService.verifyOrder).toHaveBeenCalledWith(mockUserSession.userId, 'pp_order_1');
    expect(result).toEqual(expected);
  });

  it('forwards the PhonePe webhook body', async () => {
    paymentsService.handleWebhook.mockResolvedValue({ received: true } as any);
    const req = { rawBody: Buffer.from('{"event":"checkout.order.completed"}'), headers: {} } as any;
    const result = await controller.webhook(req, { authorization: 'abc' });
    expect(paymentsService.handleWebhook).toHaveBeenCalled();
    expect(result).toEqual({ received: true });
  });

  it('returns 401 when webhook verification rejects', async () => {
    paymentsService.handleWebhook.mockRejectedValue(new UnauthorizedException('Invalid webhook signature'));
    const req = { rawBody: Buffer.from('{}'), headers: {} } as any;
    await expect(controller.webhook(req, { authorization: 'bad' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a missing webhook body', async () => {
    await expect(controller.webhook({ headers: {} } as any, {})).rejects.toThrow('Missing webhook body');
  });

  it('restricts merchant refunds to admins', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, PaymentsController.prototype.createRefund);
    expect(roles).toEqual(['admin']);
  });
});
