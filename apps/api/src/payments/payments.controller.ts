import { Controller, Post, Get, Body, UseGuards, Req, Headers, UnauthorizedException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../common/guards/auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AllowUnverified } from '../common/decorators/allow-unverified.decorator';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { z } from 'zod';
import type { UserSession } from '@astalakshimi/types';

const createOrderSchema = z.object({
  planId: z.string().min(1).max(200),
});

const verifyOrderSchema = z.object({
  orderId: z.string().min(3).max(200),
});

const createRefundSchema = z.object({
  paymentId: z.string().uuid(),
  refundAmountPaise: z.number().int().positive(),
  refundNote: z.string().max(500).optional(),
});

type RawBodyRequest = Request & { rawBody?: Buffer };

@UseGuards(JwtAuthGuard)
@AllowUnverified()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('orders')
  createOrder(
    @CurrentUser() user: UserSession,
    @Body(new ZodValidationPipe(createOrderSchema)) body: { planId: string },
    @Headers('origin') origin?: string,
  ) {
    return this.paymentsService.createOrder(user.userId, body.planId, origin);
  }

  @Post('verify')
  verifyOrder(
    @CurrentUser() user: UserSession,
    @Body(new ZodValidationPipe(verifyOrderSchema)) body: { orderId: string },
  ) {
    return this.paymentsService.verifyOrder(user.userId, body.orderId);
  }

  @Get('subscription')
  getSubscription(@CurrentUser() user: UserSession) {
    return this.paymentsService.getUserSubscription(user.userId);
  }

  @Get('invoices')
  getInvoices(@CurrentUser() user: UserSession) {
    return this.paymentsService.getUserInvoices(user.userId);
  }

  // Merchant-initiated refunds are a staff/dispute action, not self-service.
  // The global EnrollmentGuard enforces this role metadata on the route.
  @Roles('admin')
  @Post('refunds')
  createRefund(
    @CurrentUser() user: UserSession,
    @Body(new ZodValidationPipe(createRefundSchema))
    body: {
      paymentId: string;
      refundAmountPaise: number;
      refundNote?: string;
    },
  ) {
    return this.paymentsService.createRefund({
      ...body,
      actorUserId: user.userId,
    });
  }

  @Public()
  @SkipThrottle()
  @Post('webhook/phonepe')
  async webhook(@Req() req: RawBodyRequest, @Headers() headers: Record<string, string>) {
    const rawBody = req.rawBody;
    if (!rawBody || rawBody.length === 0) {
      throw new UnauthorizedException('Missing webhook body');
    }
    return this.paymentsService.handleWebhook(rawBody, headers);
  }
}
