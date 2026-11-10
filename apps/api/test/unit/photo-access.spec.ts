import {
  normalizePhotoBlur,
  photoPrivacyToBlur,
  photoBlurToPrivacy,
  computeBlurDecision,
} from '../../src/common/photo-access';

describe('photo-access blur helpers', () => {
  it('normalizes legacy accepted → when_not_connected', () => {
    expect(normalizePhotoBlur('accepted')).toBe('when_not_connected');
    expect(normalizePhotoBlur('when_not_connected')).toBe('when_not_connected');
    expect(normalizePhotoBlur('never')).toBe('never');
    expect(normalizePhotoBlur('always')).toBe('always');
    expect(normalizePhotoBlur(undefined)).toBe('always');
  });

  it('maps photoPrivacy ↔ photoBlur both ways', () => {
    expect(photoPrivacyToBlur('blurred')).toBe('always');
    expect(photoPrivacyToBlur('accepted')).toBe('when_not_connected');
    expect(photoPrivacyToBlur('visible')).toBe('never');
    expect(photoBlurToPrivacy('always')).toBe('blurred');
    expect(photoBlurToPrivacy('when_not_connected')).toBe('accepted');
    expect(photoBlurToPrivacy('never')).toBe('visible');
  });

  it('computeBlurDecision: always is hidden unless owner (even after accepted)', () => {
    expect(
      computeBlurDecision({ photoBlur: 'always', isAccepted: false, viewerUserId: 'v', ownerUserId: 'o' }),
    ).toEqual({ blurPhoto: true, withholdKey: true });
    expect(
      computeBlurDecision({ photoBlur: 'always', isAccepted: true, viewerUserId: 'v', ownerUserId: 'o' }),
    ).toEqual({ blurPhoto: true, withholdKey: true });
  });

  it('computeBlurDecision: never is always visible', () => {
    expect(
      computeBlurDecision({ photoBlur: 'never', isAccepted: false, viewerUserId: 'v', ownerUserId: 'o' }),
    ).toEqual({ blurPhoto: false, withholdKey: false });
    expect(
      computeBlurDecision({ photoBlur: 'never', isAccepted: true, viewerUserId: 'v', ownerUserId: 'o' }),
    ).toEqual({ blurPhoto: false, withholdKey: false });
  });

  it('computeBlurDecision: when_not_connected unblurs after accepted connection', () => {
    expect(
      computeBlurDecision({ photoBlur: 'when_not_connected', isAccepted: false, viewerUserId: 'v', ownerUserId: 'o' }),
    ).toEqual({ blurPhoto: true, withholdKey: true });
    expect(
      computeBlurDecision({ photoBlur: 'when_not_connected', isAccepted: true, viewerUserId: 'v', ownerUserId: 'o' }),
    ).toEqual({ blurPhoto: false, withholdKey: false });
  });

  it('computeBlurDecision: owner always sees own photos', () => {
    expect(
      computeBlurDecision({ photoBlur: 'always', isAccepted: false, viewerUserId: 'o', ownerUserId: 'o' }),
    ).toEqual({ blurPhoto: false, withholdKey: false });
    expect(
      computeBlurDecision({ photoBlur: 'when_not_connected', isAccepted: false, viewerUserId: 'o', ownerUserId: 'o' }),
    ).toEqual({ blurPhoto: false, withholdKey: false });
  });

  it('computeBlurDecision: unknown/null photoBlur defaults to always (hidden + withheld)', () => {
    expect(
      computeBlurDecision({ photoBlur: undefined, isAccepted: false, viewerUserId: 'v', ownerUserId: 'o' }),
    ).toEqual({ blurPhoto: true, withholdKey: true });
  });
});
