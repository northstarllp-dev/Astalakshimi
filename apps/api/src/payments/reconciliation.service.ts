import { Injectable, Inject, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DB_CLIENT } from '../database/database.constants';
import type { Database } from '@astalakshimi/database';
import { payments } from '@astalakshimi/database';
import { and, eq } from 'drizzle-orm';
import { PaymentsService } from './payments.service';
import { isOrderPollDue } from './phonepe-poll';

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(
    @Inject(DB_CLIENT) private readonly db: Database,
    private readonly paymentsService: PaymentsService,
  ) {}

  /** Wakes often, but calls PhonePe only when that order's UAT slot is due. */
  @Cron('*/3 * * * * *')
  async reconcilePendingOrders() {
    const pending = await this.db
      .select()
      .from(payments)
      .where(and(eq(payments.status, 'created'), eq(payments.provider, 'phonepe')));

    const now = new Date();
    for (const payment of pending) {
      if (!isOrderPollDue(payment.createdAt, this.paymentsService.lastStatusCheck(payment), now)) {
        continue;
      }
      try {
        const result = await this.paymentsService.reconcileOrder(payment);
        if (result.captured) {
          this.logger.log(`Reconciliation captured order ${payment.providerOrderId}`);
        } else if (result.failed) {
          this.logger.log(`Reconciliation marked order ${payment.providerOrderId} as failed`);
        }
      } catch (err: any) {
        this.logger.error(`Reconciliation failed for ${payment.providerOrderId}`, err);
        await this.paymentsService.flagDiscrepancy(
          payment.id,
          null,
          `reconciliation error: ${err?.message || 'unknown'}`,
        );
      }
    }
  }

  @Cron('0 * * * * *')
  async reconcileOpenRefunds() {
    await this.paymentsService.syncOpenRefunds();
  }
}
