describe('payments.config fail-fast', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
    jest.resetModules();
  });

  it('throws when client id, secret, or version is missing', async () => {
    process.env.PHONEPE_CLIENT_ID = '';
    process.env.PHONEPE_CLIENT_SECRET = '';
    process.env.PHONEPE_CLIENT_VERSION = '';
    const { default: register } = await import('../../src/config/payments.config');
    expect(() => register()).toThrow(/PHONEPE_CLIENT_ID, PHONEPE_CLIENT_SECRET, and PHONEPE_CLIENT_VERSION/);
  });

  it('throws when environment is invalid', async () => {
    process.env.PHONEPE_CLIENT_ID = 'id';
    process.env.PHONEPE_CLIENT_SECRET = 'secret';
    process.env.PHONEPE_CLIENT_VERSION = '1';
    process.env.PHONEPE_ENVIRONMENT = 'stage';
    const { default: register } = await import('../../src/config/payments.config');
    expect(() => register()).toThrow('PHONEPE_ENVIRONMENT must be "sandbox" or "production".');
  });

  it('throws when the client version is not a number', async () => {
    process.env.PHONEPE_CLIENT_ID = 'id';
    process.env.PHONEPE_CLIENT_SECRET = 'secret';
    process.env.PHONEPE_CLIENT_VERSION = 'abc';
    const { default: register } = await import('../../src/config/payments.config');
    expect(() => register()).toThrow(/PHONEPE_CLIENT_ID, PHONEPE_CLIENT_SECRET, and PHONEPE_CLIENT_VERSION/);
  });

  it('loads sandbox defaults when keys are present', async () => {
    process.env.PHONEPE_CLIENT_ID = 'id';
    process.env.PHONEPE_CLIENT_SECRET = 'secret';
    process.env.PHONEPE_CLIENT_VERSION = '1';
    process.env.PHONEPE_ENVIRONMENT = 'sandbox';
    const { default: register } = await import('../../src/config/payments.config');
    const cfg = register();
    expect(cfg.phonepeClientId).toBe('id');
    expect(cfg.phonepeClientVersion).toBe(1);
    expect(cfg.phonepeEnvironment).toBe('sandbox');
  });
});
