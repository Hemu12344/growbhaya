// Opt in on a separate Render service only. This validates configuration before
// connecting or starting workers. DB permissions must still be isolated by the host.
const preview = /^https:\/\/pr-[1-9]\d*-[a-z0-9]+--growbhaya-b9nwrd\.amplify\.app$/
const database = /^\/growbhaya_pilot_[a-z0-9_]{1,40}$/

// The paired review app uses one approved build and its own disposable DB.
// Neither a production URL nor any other Render service can opt in.
export function bundledStage(env) {
  return env.STAGE_BUNDLE === 'true' && env.RENDER === 'true' &&
    env.RENDER_SERVICE_NAME === 'growbhaya-stage-v2' &&
    env.RENDER_GIT_BRANCH === 'feature/isolated-v2-stage' &&
    /^[a-f0-9]{40}$/.test(env.RENDER_GIT_COMMIT || '') &&
    env.PILOT_APPROVED_REVISION === env.RENDER_GIT_COMMIT &&
    /^https:\/\/growbhaya-stage-v2(?:-[a-z0-9]+)?\.onrender\.com$/.test(env.RENDER_EXTERNAL_URL) &&
    env.CLIENT_URL === env.RENDER_EXTERNAL_URL
}

export function pilotStaging(env = process.env) {
  const flag = env.GROWBHAYA_PILOT_STAGING
  const fail = field => { throw Error('Unsafe pilot staging configuration. Check ' + field) }
  if (!flag || flag === 'false') {
    if (env.STAGE_BUNDLE === 'true') fail('GROWBHAYA_PILOT_STAGING')
    // A missing switch on a pilot service must not silently load production CORS.
    if (env.NODE_ENV === 'staging' && (preview.test(env.CLIENT_URL) || database.test(URL.parse(env.MONGO_URL)?.pathname)))
      fail('GROWBHAYA_PILOT_STAGING')
    return false
  }
  if (flag !== 'true' || env.NODE_ENV !== 'staging') fail('NODE_ENV and GROWBHAYA_PILOT_STAGING')
  if (env.STAGE_BUNDLE === 'true') {
    if (!bundledStage(env) || !env.MONGO_URL?.startsWith('mongodb://') ||
        URL.parse(env.MONGO_URL)?.hostname !== '127.0.0.1') fail('bundled staging')
  } else if (!preview.test(env.CLIENT_URL)) fail('CLIENT_URL')
  if (!/^[0-9a-f]{40}$/i.test(env.RENDER_GIT_COMMIT || '')) fail('RENDER_GIT_COMMIT')
  const db = URL.parse(env.MONGO_URL)
  if (!db || !database.test(db.pathname) || db.hash ||
      !(db.protocol === 'mongodb+srv:' || (db.protocol === 'mongodb:' && db.hostname === '127.0.0.1')) ||
      [...db.searchParams.keys()].some(k => !['retryWrites','w','appName','replicaSet','authSource'].includes(k))) fail('MONGO_URL')
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32 || env.JWT_SECRET === env.MFA_ENCRYPTION_KEY ||
      !/^[a-f0-9]{64}$/i.test(env.MFA_ENCRYPTION_KEY || '')) fail('dedicated authentication keys')
  if (env.RANKAI_BILLING_MODE !== 'test' || env.STORE_LIVE_CHECKOUT === 'true' ||
      env.RAZORPAY_LIVE_KEY_ID || (env.RAZORPAY_KEY_ID && !env.RAZORPAY_KEY_ID.startsWith('rzp_test_'))) fail('sandbox billing')
  if (env.WHATSAPP_SEND_ENABLED === 'true' || env.WHATSAPP_API_ENABLED === 'true' ||
      env.WHATSAPP_EMBEDDED_SIGNUP_ENABLED === 'true' || env.SHIPROCKET_TOKEN) fail('outbound connectors')
  // These credential names are also used by routes outside the AI provider registry.
  const capture=env.SMTP_HOST==='sandbox.smtp.mailtrap.io'&&['2525','587','465'].includes(env.SMTP_PORT)
  if (env.SMTP_PASS&&!capture) fail('test-only SMTP capture')
  if (env.WHATSAPP_OTP_ENABLED === 'true' || env.WHATSAPP_OTP_LIVE_APPROVED === 'true' ||
      env.SMS_LIVE_APPROVED === 'true' || env.TWILIO_VERIFY_APPROVED === 'true' ||
      ['WHATSAPP_OTP_ACCESS_TOKEN','WHATSAPP_PILOT_CONNECTIONS','TWILIO_API_KEY_SECRET',
       'AWS_SECRET_ACCESS_KEY','AWS_SESSION_TOKEN','BREVO_API_KEY']
        .some(name => env[name])) fail('live delivery credentials')
  if (env.SERPAPI_KEY || ['GEMINI','OPENAI','PERPLEXITY','ANTHROPIC','SERPAPI','GOOGLE_PLACES','GOOGLE_PAGESPEED']
    .some(name => env[name + '_API_KEY'])) fail('paid providers')
  return true
}
