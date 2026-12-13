/**
 * Shore-to-Fisherman SMS Delivery Service
 * Uses CircuitDigest Cloud SMS API when configured via environment variables.
 * Integrated Safety & Fishing Advisory System
 */

export interface PfzSmsResult {
  attempted: boolean;
  delivered: boolean;
  provider: string;
  recipient: string;
  status_text: string;
  preview_message: string;
}

function sanitizeAlnumVar(input: string): string {
  return input
    .replace(/[^a-zA-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 30);
}

/**
 * Sends a PFZ directional summary SMS using CircuitDigest Template 101:
 * "Your {#var#} is currently at {#var#}."
 */
export async function sendPfzSmsToFisherman(params: {
  recipientPhone: string;
  boatId: string;
  directionName: string;
  distanceNm: number;
  bearingDeg: number;
  apiKeyOverride?: string;
}): Promise<PfzSmsResult> {
  const cleanPhone = (params.recipientPhone || '').replace(/\D+/g, '');
  const var1 = sanitizeAlnumVar(`PFZ for ${params.boatId}`);
  const roundedNm = Math.max(1, Math.round(params.distanceNm));
  const var2 = sanitizeAlnumVar(`${roundedNm} NM ${params.directionName} ${Math.round(params.bearingDeg)} deg`);
  const previewMessage = `Your ${var1} is currently at ${var2}.`;

  const apiKey = (params.apiKeyOverride || process.env.CIRCUITDIGEST_API_KEY || '').trim();
  const templateId = (process.env.CIRCUITDIGEST_TEMPLATE_ID || '101').trim();

  if (!cleanPhone || cleanPhone.length < 10) {
    return {
      attempted: false,
      delivered: false,
      provider: 'CIRCUITDIGEST_CLOUD_SMS',
      recipient: params.recipientPhone || '',
      status_text: 'SKIPPED_INVALID_PHONE',
      preview_message: previewMessage,
    };
  }

  const formattedMobile =
    cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;

  if (!apiKey) {
    return {
      attempted: false,
      delivered: false,
      provider: 'CIRCUITDIGEST_CLOUD_SMS',
      recipient: formattedMobile,
      status_text: 'SMS_PREVIEW_ONLY_NO_SERVER_API_KEY',
      preview_message: previewMessage,
    };
  }

  try {
    const url = `https://www.circuitdigest.cloud/api/v1/send_sms?ID=${encodeURIComponent(templateId)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: apiKey,
      },
      body: JSON.stringify({
        mobiles: formattedMobile,
        var1,
        var2,
      }),
    });

    const bodyText = await response.text();
    const ok = response.ok && !bodyText.toLowerCase().includes('error');

    return {
      attempted: true,
      delivered: ok,
      provider: 'CIRCUITDIGEST_CLOUD_SMS',
      recipient: formattedMobile,
      status_text: ok ? 'SMS_DELIVERED' : `SMS_FAILED_HTTP_${response.status}`,
      preview_message: previewMessage,
    };
  } catch (err: any) {
    return {
      attempted: true,
      delivered: false,
      provider: 'CIRCUITDIGEST_CLOUD_SMS',
      recipient: formattedMobile,
      status_text: `SMS_ERROR: ${err?.message || 'Network failure'}`,
      preview_message: previewMessage,
    };
  }
}
