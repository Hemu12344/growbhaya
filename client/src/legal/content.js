// Keep this registry shared by the public routes and footer.
export const prepaidRefundNotice = 'Paid plans are non-refundable for change of mind or unused access, except where a refund or other remedy is required by applicable law.'

export const legalPages = [
  {
    path: '/privacy', title: 'Privacy Policy',
    intro: 'How Growbhaya handles information when you use its business growth tools or visit a published business website.',
    sections: [
      ['Information you provide', 'Account information includes your name, email, password (stored as a hash when using password sign-in), account security settings and workspace membership. Optional Google sign-in uses your Google identity information to authenticate your account. Business information may include websites, locations, services, keywords, competitors, uploaded images, reports and content you create.'],
      ['Business enquiries and public pages', 'Published business profiles may display business contact details, images, testimonials, services, prices and other information chosen by the business. When you submit an enquiry, your name, phone number and message are saved in that business’s workspace CRM. The business can access and respond to your enquiry. Public-page visit and enquiry counts use a visit identifier. Private drafts are not the published profile.'],
      ['How information is used', 'Information supports authentication, account security, workspace access, SEO and AI visibility analysis, reporting, content creation, business website publishing, lead management, billing, and support. Workspace members have access according to their assigned roles.'],
      ['External services and data sources', 'When configured, Growbhaya sends relevant prompts and business information to AI providers such as OpenAI and Google Gemini. Live Google and Bing organic search checks use SerpApi; manual checks use result URLs you enter. Website audit tools request public website information. Email delivery may use an email service or SMTP. Google sign-in and Razorpay checkout involve their respective providers. These services handle information under their own policies. Do not put passwords, confidential customer data or unnecessary personal information into scan prompts.'],
      ['Optional WhatsApp Business pilot', 'If the pilot is enabled for your business, Growbhaya receives incoming text messages and sender phone numbers from Meta WhatsApp Cloud API, stores them in the connected business workspace, and sends manually composed replies through that business’s configured WhatsApp phone number. Access is restricted by workspace role. Message references, timestamps and send outcomes are retained in the inbox; an accepted send is not confirmation of delivery. Meta also processes messages. The pilot does not automatically initiate chats or send marketing broadcasts. Contact the relevant business or Growbhaya support for privacy and deletion requests.'],
      ['Landing page choices', 'When you select a cookie option, a first-party cookie records that choice on this browser for 180 days. If you choose to remember preferences, the cookie also stores the selected language and starting point. Change your choice in Cookie settings in the public footer. The free landing tools process drafts and URLs in the browser. They do not visit the submitted website or send draft text to a model. Downloaded files stay on your device.'],
      ['Payments and browser storage', 'Razorpay handles payment checkout. Growbhaya stores billing order and payment references, plan, amount and payment status for access and reconciliation; card information is entered with the payment provider, not in Growbhaya’s own payment form. Browser storage is used for session tokens and preferences such as theme. Signing out removes the local session token.'],
      ['Security and retention', 'The application uses password hashing, authenticated and role-restricted workspace access, and request validation. No system can guarantee absolute security. Data may remain in account, workspace or billing records after sign-out or plan expiry; these actions are not deletion requests. A fixed retention schedule has not been published.'],
      ['Your information and requests', 'You can update available account or business information using the relevant settings. For access, correction or deletion requests, including enquiries submitted to a business, use the contact details below. Requests may require identity or workspace authority verification. See the Data Deletion page for the request process.'],
    ],
    related: ['/data-deletion', '/contact'], subject: 'Privacy request',
  },
  {
    path: '/terms', title: 'Terms of Service',
    intro: 'The conditions for using Growbhaya’s business growth platform.',
    sections: [
      ['Service and accounts', 'Growbhaya is the product name of an independent software project, not a claim of company registration. Growbhaya provides SEO and AI visibility analysis, business growth tools, reports, business publishing and CRM features. Features depend on plan, workspace role, configuration and provider availability. Keep your account credentials secure and invite only people authorised to access the workspace.'],
      ['Responsible use', 'Only submit information you have authority to use or publish. Do not upload unlawful, misleading or infringing material, impersonate others, send unsolicited messages, attempt to bypass usage limits or security controls, or misuse personal information. Businesses are responsible for their published information and handling customer enquiries.'],
      ['Results and third-party services', 'Search snapshots and AI answers are observations, not guaranteed rankings, traffic, leads or revenue. AI-generated content and recommendations can be incomplete or inaccurate; review them before acting or publishing. Google, Bing, AI providers and other external services may change their results or availability.'],
      ['Plans and payment', 'The trial duration shown at registration applies without a card. A 14-day trial begins on verified activation. Previously granted 30-day trials keep their end dates. Paid access is prepaid for a 30-day period, subject to the checkout terms, applicable plan limits and confirmed payment. There is no automatic renewal in the current checkout. Renew manually if you want continued paid access. Plan expiry may restrict tools and public business pages; it does not itself delete data. ' + prepaidRefundNotice + ' See the Refund Policy for billing support.'],
      ['Changes and support', 'Available features, limits and prices can change; check the plan details shown before purchase. If a feature, payment or account issue occurs, contact support with the relevant details. Nothing on this page is intended to remove rights that cannot be waived under applicable law.'],
    ],
    related: ['/privacy', '/refund-policy', '/contact'], subject: 'Terms question',
  },
  {
    path: '/data-deletion', title: 'Data Deletion',
    intro: 'Request removal of your account information or personal data held in Growbhaya.',
    sections: [
      ['1. Send your request', 'Use the email link on this page with the subject “Data deletion request”. Include the email address associated with your account, the workspace or business name if relevant, and whether you want an account, specific personal information, or a business enquiry removed. If you submitted an enquiry, include the business page link and the contact details used in that enquiry. Never include your password, OTP or payment card details.'],
      ['2. Verify the request', 'Support needs to verify your identity and authority before removing information. If you own a shared workspace, clarify whether you want to remove only your personal account or request deletion of the workspace. Other members’ data and access must be considered.'],
      ['3. Review and removal', 'There is currently no automated whole-account deletion endpoint. Account and workspace deletion requests require manual review. Ask support to confirm what has been removed and whether any records must be retained for billing, security, dispute resolution or applicable obligations. No fixed completion time is published.'],
      ['Connected services and public enquiries', 'If you used Google sign-in, you can also remove Growbhaya’s access through your Google account settings; that does not automatically erase Growbhaya records. If you interacted with a business through WhatsApp, contact that business about copies of your messages it holds. For a connected Growbhaya pilot inbox, identify the business and your phone number to help locate message records; do not include credentials. A business can remove a CRM lead from its workspace; request help from support if needed. Removing access to an external service does not replace a deletion request.'],
    ],
    related: ['/privacy', '/contact'], subject: 'Data deletion request',
  },
  {
    path: '/refund-policy', title: 'Refund Policy',
    intro: prepaidRefundNotice,
    sections: [
      ['Trial and prepaid access', 'Your signup trial needs no card and does not auto-renew. Eligible 14-day trials start at verified activation. Previously granted 30-day trials keep their terms. Paid plans are manually purchased for prepaid 30-day access; there is no automatic renewal through the current checkout. You can stop renewing without a separate recurring-payment cancellation.'],
      ['No voluntary refunds', prepaidRefundNotice + ' You may use the free trial to evaluate the service before buying. Choosing not to use an activated plan, changing your mind or deciding not to renew does not qualify for a voluntary refund.'],
      ['Payment problems and refund requests', 'Contact support if you see a duplicate charge, a captured payment without access, an incorrect charge or another billing issue. Include your account email, workspace name, payment date, amount and Razorpay order or payment reference from billing history, if available. Do not send card numbers, CVV, OTP or banking credentials.'],
      ['Review and processing', 'There is no self-service refund button. Support reviews duplicate or incorrect charges, payment without access and other reported service failures. If a correction, refund or other remedy is required, it will be handled according to the applicable obligations and payment-provider process. The no-voluntary-refund rule does not limit statutory rights. No fixed processing deadline has been published.'],
      ['Payment status and access', 'Checkout is handled through Razorpay when enabled. Confirmed payments activate access after verification. A processed refund can affect paid access while the billing record is reconciled. Ask support to confirm the outcome, amount and expected processing details for your specific case.'],
    ],
    related: ['/terms', '/contact'], subject: 'Billing or refund request',
  },
  {
    path: '/contact', title: 'Contact & Support',
    intro: 'Get assistance with your account, business tools, privacy or billing.',
    sections: [
      ['Account and technical support', 'Include your account email, workspace or business name, the feature affected, a description of the problem and any relevant error message. Screenshots are helpful if you remove sensitive details.'],
      ['Privacy and data deletion', 'Use the Data Deletion page for removal instructions. For other privacy questions, describe the information and request clearly so the appropriate records can be located.'],
      ['Billing and refunds', 'For payment issues, use the Refund Policy instructions and include the payment reference if available. Never send credentials, OTPs or complete card numbers.'],
      ['How to reach us', 'Use the email link below to open your email application. It does not submit a ticket automatically. Send the message from your own email account and keep a copy. No guaranteed support response time has been published.'],
    ],
    related: ['/privacy', '/data-deletion', '/refund-policy'], subject: 'Growbhaya support request',
  },
]

export function getLegalPage(pathname) {
  const normalized = pathname.replace(/\/+$/, '').toLowerCase()
  return legalPages.find(page => page.path === normalized)
}

export function legalContact(env, fallbackEmail) {
  const email = (env.VITE_SUPPORT_EMAIL || fallbackEmail || '').trim()
  const operator = (env.VITE_LEGAL_OPERATOR || '').trim()
  const address = (env.VITE_LEGAL_ADDRESS || '').trim()
  const validEmail = /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)
  return { email: validEmail ? email : '', operator, address,
    confirmed: Boolean(validEmail && operator && address && env.VITE_LEGAL_CONTACT_CONFIRMED === 'true') }
}

export function supportMailto(email, subject) {
  return 'mailto:' + email + '?subject=' + encodeURIComponent(subject)
}
