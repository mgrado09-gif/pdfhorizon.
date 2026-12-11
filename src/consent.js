export const SUPPORTED_LANGUAGES = Object.freeze(['en', 'es', 'fr', 'ar', 'hi', 'zh']);

export function waitForTcfApi(timeoutMs = 4000, intervalMs = 50) {
  return new Promise((resolve) => {
    const started = Date.now();
    const check = () => {
      if (typeof globalThis.__tcfapi === 'function') resolve(globalThis.__tcfapi);
      else if (Date.now() - started >= timeoutMs) resolve(null);
      else setTimeout(check, intervalMs);
    };
    check();
  });
}

export function readTcfConsent(api = globalThis.__tcfapi) {
  return new Promise((resolve) => {
    if (typeof api !== 'function') {
      resolve({ available: false, valid: false, gdprApplies: undefined, purposeOne: false, tcString: '' });
      return;
    }
    let settled = false;
    const finish = (tcData, success) => {
      if (settled) return;
      settled = true;
      const gdprApplies = tcData?.gdprApplies;
      const purposeOne = gdprApplies === false || tcData?.purpose?.consents?.['1'] === true;
      const tcString = typeof tcData?.tcString === 'string' ? tcData.tcString : '';
      resolve({ available: true, valid: Boolean(success) && (gdprApplies === false || Boolean(tcString)), gdprApplies, purposeOne, tcString });
    };
    try {
      api('getTCData', 2, finish);
    } catch {
      resolve({ available: true, valid: false, gdprApplies: undefined, purposeOne: false, tcString: '' });
    }
  });
}

export function canLoadAdSense({ customAds, tcf }) {
  if (!customAds || !tcf?.available || !tcf.valid) return false;
  // Google states that Purpose 1 consent is required before calling the Google ad tag.
  return tcf.purposeOne === true;
}

export function subscribeToTcf(api = globalThis.__tcfapi, onChange = () => {}) {
  if (typeof api !== 'function') return () => {};
  try {
    api('addEventListener', 2, (tcData, success) => {
      if (success) onChange(tcData);
    });
  } catch {
    return () => {};
  }
  return () => {};
}
