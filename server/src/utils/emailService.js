import nodemailer from 'nodemailer'

// Escape HTML characters
const escapeHtml = (value = '') => {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }

    return entities[character]
  })
}

// Convert plain text emails into safe HTML.
// Password reset links remain clickable.
const textToHtml = (text = '') => {
  const parts = String(text).split(
    /(https?:\/\/[^\s<>"']+)/g
  )

  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return `<a href="${escapeHtml(part)}">${escapeHtml(part)}</a>`
    }

    return escapeHtml(part).replace(/\n/g, '<br>')
  }).join('')
}

// Email transporter
const getTransporter = () => {
  const provider = (
    process.env.MAIL_PROVIDER || 'smtp'
  ).trim().toLowerCase()

  // ==========================================
  // BREVO HTTPS API — PRODUCTION
  // ==========================================

  if (provider === 'brevo') {
    const apiKey = process.env.BREVO_API_KEY?.trim()
    const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim()

    if (!apiKey || !senderEmail) {
      throw new Error(
        'Brevo email service is not configured.'
      )
    }

    return {
      async sendMail({ to, subject, text, html }) {
        const recipients = (
          Array.isArray(to) ? to : [to]
        ).map(recipient => {
          const email = (
            typeof recipient === 'string'
              ? recipient
              : recipient?.address || ''
          ).trim()

          if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new Error('Invalid recipient email.')
          }

          return { email }
        })

        if (!recipients.length || !subject || (!text && !html)) {
          throw new Error('Required email fields are missing.')
        }

        const htmlContent = html || `
          <!DOCTYPE html>
          <html lang="en">
            <body style="margin:0;padding:24px;background:#f5f5fa">
              <div style="
                max-width:560px;
                margin:auto;
                background:#ffffff;
                border-radius:16px;
                padding:32px;
                font-family:Arial,sans-serif;
                color:#24213a;
                line-height:1.7;
              ">
                <h2 style="color:#7c3aed;margin-top:0">
                  Growbhaya
                </h2>

                <div>
                  ${textToHtml(text)}
                </div>

                <hr style="
                  border:0;
                  border-top:1px solid #e5e7eb;
                  margin-top:28px;
                ">

                <p style="font-size:12px;color:#777">
                  Growbhaya — AI SEO &amp; GEO Intelligence
                </p>
              </div>
            </body>
          </html>
        `

        const payload = {
          sender: {
            name: 'Growbhaya',
            email: senderEmail,
          },
          to: recipients,
          subject,
          htmlContent,
        }

        const response = await fetch(
          'https://api.brevo.com/v3/smtp/email',
          {
            method: 'POST',
            headers: {
              'api-key': apiKey,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(15000),
          }
        )

        const result = await response
          .json()
          .catch(() => ({}))

        if (!response.ok) {
          const safeMessage = String(
            result.message || 'Unknown provider error'
          )
            .replaceAll(apiKey, '[REDACTED]')
            .replace(/https?:\/\/\S+/g, '[URL]')
            .replace(
              /[^\s@]+@[^\s@]+\.[^\s@]+/g,
              '[EMAIL]'
            )
            .replace(/\b\d{6}\b/g, '[CODE]')

          console.error('Brevo email delivery failed:', {
            status: response.status,
            code: result.code,
            message: safeMessage,
          })

          throw new Error('Email delivery failed.')
        }

        if (!result.messageId) {
          throw new Error(
            'Email provider did not return a message ID.'
          )
        }

        console.info('Brevo accepted email request.')

        return {
          messageId: result.messageId,
        }
      },
    }
  }

  // ==========================================
  // GMAIL SMTP — LOCAL DEVELOPMENT
  // ==========================================

  if (provider !== 'smtp') {
    throw new Error('Invalid MAIL_PROVIDER configuration.')
  }

  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_SECURE,
    SMTP_USER,
    SMTP_PASS,
  } = process.env

  if (
    !SMTP_HOST ||
    !SMTP_PORT ||
    !SMTP_USER ||
    !SMTP_PASS
  ) {
    throw new Error('SMTP service is not configured.')
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: SMTP_SECURE === 'true',
    ...(process.env.GROWBHAYA_PILOT_STAGING==='true'?{requireTLS:true}:{}),

    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,

    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  })
}

// ==========================================
// WORKSPACE INVITATION EMAIL
// ==========================================

export const sendInvitationEmail = async ({
  email,
  inviterName,
  workspaceName,
  role,
  invitationUrl,
  expiresAt,
}) => {
  const transporter = getTransporter()

  const from =
    process.env.MAIL_FROM ||
    process.env.SMTP_FROM ||
    process.env.SMPT_FROM ||
    process.env.SMTP_USER ||
    process.env.BREVO_SENDER_EMAIL

  const expiryText = new Date(expiresAt).toLocaleString(
    'en-IN',
    {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }
  )

  const roleName = String(role || 'member')
    .replaceAll('_', ' ')

  return transporter.sendMail({
    from,
    to: email,

    subject: `You're invited to join ${workspaceName} on Growbhaya`,

    text: `
Hello,

${inviterName} has invited you to join ${workspaceName} on Growbhaya.

Your assigned role: ${roleName}

Accept your invitation using this link:
${invitationUrl}

This invitation expires on ${expiryText}.

If you were not expecting this invitation, you can ignore this email.

Growbhaya Team
    `.trim(),

    html: `
      <!DOCTYPE html>
      <html lang="en">
        <body style="margin:0;padding:24px;background:#f5f5fa">

          <div style="
            max-width:560px;
            margin:auto;
            padding:32px;
            background:white;
            border-radius:16px;
            font-family:Arial,sans-serif;
            color:#24213a;
            line-height:1.7;
          ">

            <h1 style="color:#7c3aed;margin-top:0">
              Growbhaya
            </h1>

            <h2>You're invited to join a workspace</h2>

            <p>Hello,</p>

            <p>
              <strong>
                ${escapeHtml(inviterName)}
              </strong>

              has invited you to join

              <strong>
                ${escapeHtml(workspaceName)}
              </strong>

              on Growbhaya.
            </p>

            <div style="
              background:#f4efff;
              border:1px solid #ddd6fe;
              padding:16px;
              border-radius:10px;
              margin:20px 0;
            ">
              Your assigned role:

              <strong>
                ${escapeHtml(roleName)}
              </strong>
            </div>

            <a
              href="${escapeHtml(invitationUrl)}"
              style="
                display:inline-block;
                padding:14px 24px;
                background:#7c3aed;
                color:#ffffff;
                text-decoration:none;
                border-radius:10px;
                font-weight:bold;
              "
            >
              Accept Invitation
            </a>

            <p style="
              margin-top:24px;
              font-size:13px;
              color:#777;
            ">
              This invitation expires on
              ${escapeHtml(expiryText)}.
            </p>

            <p style="font-size:12px;color:#888">
              If you were not expecting this invitation,
              you can ignore this email.
            </p>

            <hr style="
              border:0;
              border-top:1px solid #e5e7eb;
              margin-top:26px;
            ">

            <p style="font-size:12px;color:#777">
              Growbhaya Team — AI SEO &amp; GEO Intelligence
            </p>

          </div>

        </body>
      </html>
    `,
  })
}

export { getTransporter }