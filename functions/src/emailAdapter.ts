import * as logger from 'firebase-functions/logger';
import { hashEmail, shortHashPrefix } from './privacy';

export interface SignInEmailPayload {
  to: string;
  signInLink: string;
  lang?: string;
}

export interface EmailSendResult {
  sent: boolean;
  provider: 'resend' | 'dev_fallback';
  messageId?: string;
}

export interface EmailAdapter {
  sendSignInLink(payload: SignInEmailPayload): Promise<EmailSendResult>;
}

function buildEmailHtml(signInLink: string): string {
  return [
    '<div style="font-family: Georgia, serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #2b2118; background: #fbf8f1; border: 1px solid #e6dcc8; border-radius: 8px;">',
    '  <h2 style="margin-top: 0; color: #7c4a15;">Gurmat Sidhant — Sign In</h2>',
    '  <p>Use the secure one-time link below to sign in to your Gurmat Sidhant account and sync your bookmarks, listening history, and playlists.</p>',
    `  <p style="margin: 24px 0;"><a href="${signInLink}" style="display: inline-block; padding: 12px 22px; background: #8f5319; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600;">Sign in to Gurmat Sidhant</a></p>`,
    '  <p style="font-size: 13px; color: #665848;">If you did not request this link, you can safely ignore this email.</p>',
    '</div>',
  ].join('\n');
}

function buildEmailText(signInLink: string): string {
  return [
    'Gurmat Sidhant — Sign In',
    '',
    'Use this secure one-time link to sign in to your Gurmat Sidhant account:',
    signInLink,
    '',
    'If you did not request this link, you can safely ignore this email.',
  ].join('\n');
}

/**
 * Pluggable transactional email adapter.
 * Uses Resend when EMAIL_PROVIDER=resend (or default) and RESEND_API_KEY is configured.
 * Falls back safely in dev/staging without logging raw email addresses or secret tokens.
 */
export class ConfigurableEmailAdapter implements EmailAdapter {
  async sendSignInLink(payload: SignInEmailPayload): Promise<EmailSendResult> {
    const provider = (process.env.EMAIL_PROVIDER || 'resend').toLowerCase();
    const resendKey = process.env.RESEND_API_KEY?.trim();
    const from =
      process.env.EMAIL_FROM?.trim() || 'Gurmat Sidhant <noreply@gurmatsidhant.com>';

    if (provider === 'resend' && resendKey) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [payload.to],
          subject: 'Your Gurmat Sidhant sign-in link',
          html: buildEmailHtml(payload.signInLink),
          text: buildEmailText(payload.signInLink),
        }),
      });

      if (!response.ok) {
        const status = response.status;
        logger.error('Transactional email delivery failed', {
          provider: 'resend',
          status,
          emailHashPrefix: shortHashPrefix(hashEmail(payload.to)),
        });
        throw new Error(`Email provider returned HTTP ${status}`);
      }

      const data = (await response.json()) as { id?: string };
      return {
        sent: true,
        provider: 'resend',
        messageId: data.id,
      };
    }

    // Safe non-secret dev/staging fallback: never logs raw email or raw sign-in OOB token.
    let linkHost = 'unknown';
    try {
      linkHost = new URL(payload.signInLink).host;
    } catch {
      linkHost = 'invalid';
    }

    logger.info('Email provider key unset; sign-in link generated in dev fallback mode', {
      provider: 'dev_fallback',
      configuredProvider: provider,
      emailHashPrefix: shortHashPrefix(hashEmail(payload.to)),
      linkHost,
    });

    return {
      sent: false,
      provider: 'dev_fallback',
    };
  }
}
