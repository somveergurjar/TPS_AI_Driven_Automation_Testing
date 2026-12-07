/**
 * Central environment configuration.
 * Reads from environment variables — no credentials are hardcoded here.
 *
 * Required for login-dependent tests, set in your .env file locally
 * and as USER_EMAIL / USER_PASSWORD secrets in CI:
 *   USER_EMAIL=...
 *   USER_PASSWORD=...
 *   BASE_URL=...
 */
const base = process.env.BASE_URL ?? 'https://dev.liveaccess.ai';

export const ENV = {
  baseUrl:  base,
  loginUrl: `${base}/login`,

  credentials: {
    email:    process.env.USER_EMAIL    ?? '',
    password: process.env.USER_PASSWORD ?? '',
  },

  // TPS Engineer role credentials (ENGINEER_EMAIL / ENGINEER_PASSWORD in .env)
  tpsEngineer: {
    email:    process.env.ENGINEER_EMAIL    ?? '',
    password: process.env.ENGINEER_PASSWORD ?? '',
  },

  // Client Admin role credentials (CLIENT_ADMIN_EMAIL / CLIENT_ADMIN_PASSWORD in .env)
  clientAdmin: {
    email:    process.env.CLIENT_ADMIN_EMAIL    ?? '',
    password: process.env.CLIENT_ADMIN_PASSWORD ?? '',
  },

  // Client credentials for revision-access isolation tests
  // Set CLIENT1_EMAIL / CLIENT1_PASSWORD and CLIENT2_EMAIL / CLIENT2_PASSWORD in .env
  client1: {
    email:    process.env.CLIENT1_EMAIL    ?? '',
    password: process.env.CLIENT1_PASSWORD ?? '',
    accessibleRevision: parseInt(process.env.CLIENT1_REVISION ?? '2'), // Rev 2 by default
  },
  client2: {
    email:    process.env.CLIENT2_EMAIL    ?? '',
    password: process.env.CLIENT2_PASSWORD ?? '',
    accessibleRevision: parseInt(process.env.CLIENT2_REVISION ?? '3'), // Rev 3 by default
  },

  // Every test account in one place. Missing variables resolve to '' — use hasCreds(role).
  // Specs should read credentials from here (or call loginAs), never from process.env.
  roles: {
    superAdmin:   { email: process.env.USER_EMAIL         ?? '', password: process.env.USER_PASSWORD         ?? '' },
    engineer:     { email: process.env.ENGINEER_EMAIL     ?? '', password: process.env.ENGINEER_PASSWORD     ?? '' },
    pd:           { email: process.env.PD_EMAIL           ?? '', password: process.env.PD_PASSWORD           ?? '' },
    clientAdmin:  { email: process.env.CLIENT_ADMIN_EMAIL ?? '', password: process.env.CLIENT_ADMIN_PASSWORD ?? '' },
    external:     { email: process.env.EXTERNAL_EMAIL     ?? '', password: process.env.EXTERNAL_PASSWORD     ?? '' },
    affiliate:    { email: process.env.AFFILIATE_EMAIL    ?? '', password: process.env.AFFILIATE_PASSWORD    ?? '' },
    epc:          { email: process.env.EPC_EMAIL          ?? '', password: process.env.EPC_PASSWORD          ?? '' },
    installation: { email: process.env.INSTALLATION_EMAIL ?? '', password: process.env.INSTALLATION_PASSWORD ?? '' },
    workshop:     { email: process.env.WORKSHOP_EMAIL     ?? '', password: process.env.WORKSHOP_PASSWORD     ?? '' },
    globalAgent:  { email: process.env.GLOBAL_AGENT_EMAIL ?? '', password: process.env.GLOBAL_AGENT_PASSWORD ?? '' },
    partner:      { email: process.env.PARTNER_EMAIL      ?? '', password: process.env.PARTNER_PASSWORD      ?? '' },
    expert:       { email: process.env.EXPERT_EMAIL       ?? '', password: process.env.EXPERT_PASSWORD       ?? '' },
    plantOwner:   { email: process.env.PLANT_OWNER_EMAIL  ?? '', password: process.env.PLANT_OWNER_PASSWORD  ?? '' },
  },

  // Selectors of the login form (identical in every module).
  loginSelectors: {
    emailInput:    'input[type="email"]',
    passwordInput: 'input[type="password"]',
    loginButton:   'button:has-text("Continue to Verification")',
  },

  // Backend API (dev). Override with API_URL.
  apiUrl: process.env.API_URL ?? 'https://tps-api-development-bmcjbhcma3e7ecaq.southeastasia-01.azurewebsites.net',

  // The ONE project event-generating tests may create or change data on. When the designated
  // project moves, change it here (or set TEST_PROJECT_ID / _NUMBER / _NAME in .env) — nowhere else.
  testProject: {
    id:     parseInt(process.env.TEST_PROJECT_ID ?? '43'),
    number: process.env.TEST_PROJECT_NUMBER ?? '2609-01',
    name:   process.env.TEST_PROJECT_NAME   ?? "SG_INSURE'S_AUTOMATION",
  },

  timeouts: {
    navigation: parseInt(process.env.TIMEOUT_NAVIGATION ?? '30000'),
    element:    parseInt(process.env.TIMEOUT_ELEMENT    ?? '15000'),
    action:     parseInt(process.env.TIMEOUT_ACTION     ?? '10000'),
  },

  urls: {
    document:     `${base}/document`,
    tag:          `${base}/tag`,
    equipment:    `${base}/equipment`,
    dashboard:    `${base}/dashboard`,
    globalSearch: `${base}/global-search`,
    client:       `${base}/client`,
    users:        `${base}/users`,
    plantOwners:  `${base}/plant-owners`,
    externals:    `${base}/externals`,
    projects:     `${base}/projects`,
    expertCategories: `${base}/expert-categories`,
  },
} as const;
