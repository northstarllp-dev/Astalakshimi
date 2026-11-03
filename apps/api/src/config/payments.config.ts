import { registerAs } from '@nestjs/config';
import { Logger } from '@nestjs/common';

const logger = new Logger('PaymentsConfig');

export default registerAs('payments', () => {
  const clientId = process.env.PHONEPE_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.PHONEPE_CLIENT_SECRET?.trim() || '';
  const clientVersionRaw = process.env.PHONEPE_CLIENT_VERSION?.trim() || '';
  const clientVersion = Number(clientVersionRaw);
  const environment = process.env.PHONEPE_ENVIRONMENT?.trim() || 'sandbox';
  const webhookUsername = process.env.PHONEPE_WEBHOOK_USERNAME?.trim() || '';
  const webhookPassword = process.env.PHONEPE_WEBHOOK_PASSWORD?.trim() || '';

  if (!clientId || !clientSecret || !clientVersionRaw || !Number.isFinite(clientVersion)) {
    throw new Error(
      'Refusing to start: PHONEPE_CLIENT_ID, PHONEPE_CLIENT_SECRET, and PHONEPE_CLIENT_VERSION are required.',
    );
  }

  if (!['sandbox', 'production'].includes(environment)) {
    throw new Error('PHONEPE_ENVIRONMENT must be "sandbox" or "production".');
  }

  if (!webhookUsername || !webhookPassword) {
    logger.warn(
      'PHONEPE_WEBHOOK_USERNAME or PHONEPE_WEBHOOK_PASSWORD is not set. Webhook verification will reject callbacks until both are configured.',
    );
  }

  return {
    phonepeClientId: clientId,
    phonepeClientSecret: clientSecret,
    phonepeClientVersion: clientVersion,
    phonepeEnvironment: environment as 'sandbox' | 'production',
    phonepeWebhookUsername: webhookUsername,
    phonepeWebhookPassword: webhookPassword,
  };
});
