/**
 * Missing Decision Detector & 13-Area Completeness Evaluator.
 * Explicitly separates missing decisions from existing client requirements
 * and marks missing items with "No supporting statement exists in the supplied request."
 */

const COMPLETENESS_AREAS = [
  {
    key: 'project_objective',
    label: 'Project Objective',
    missingDecision: 'Primary business goal and success criteria',
    whyMatters: 'Defines scope boundaries and helps prioritize features during tradeoffs.',
    priority: 'High',
    question: 'What is the main business goal or problem this software must solve first?',
    clearRegex: /\b(goal|objective|purpose|aim|solve|launch|build|create)\b.{5,}/i,
    unclearRegex: /\b(website|app|system|platform|tool)\b/i,
  },
  {
    key: 'target_users',
    label: 'Target Users',
    missingDecision: 'Primary user personas and audience scope',
    whyMatters: 'Shapes UX flows, accessibility needs, onboarding, and language localization.',
    priority: 'High',
    question: 'Who are the primary end users, and are there distinct customer or staff personas?',
    clearRegex: /\b(customers|students|patients|doctors|buyers|sellers|admins|employees|merchants|freelancers|teams|vendors|drivers)\b/i,
    unclearRegex: /\b(users|people|clients|everyone|public)\b/i,
  },
  {
    key: 'core_functionality',
    label: 'Core Functionality',
    missingDecision: 'Detailed core user workflows and feature boundaries',
    whyMatters: 'Prevents scope creep and clarifies MVP features from future enhancements.',
    priority: 'Critical',
    question: 'Which core user actions must be completed end-to-end in the initial release?',
    clearRegex: /\b(buy|sell|register|book|schedule|track|manage|search|filter|upload|generate|chat|pay|order)\b/i,
    unclearRegex: /\b(features|functionality|module|system)\b/i,
  },
  {
    key: 'platform',
    label: 'Platform',
    missingDecision: 'Target platform and browser/device support',
    whyMatters: 'Determines frontend architecture, responsive breakpoints, or mobile frameworks.',
    priority: 'High',
    question: 'Should the application target web browsers only, mobile apps (iOS/Android), or both?',
    clearRegex: /\b(web application|website|web app|android|ios|mobile app|desktop app|pwa|chrome)\b/i,
    unclearRegex: /\b(online|digital|app|device)\b/i,
  },
  {
    key: 'user_authentication',
    label: 'User Authentication',
    missingDecision: 'Authentication and account registration method',
    whyMatters: 'Impacts onboarding friction, security architecture, and third-party auth setup.',
    priority: 'Critical',
    question: 'How should users register and sign in (email/password, phone OTP, Google OAuth, or guest access)?',
    clearRegex: /\b(email|password|otp|oauth|google sign[- ]?in|sso|jwt|2fa|mfa|biometric|guest checkout)\b/i,
    unclearRegex: /\b(login|log in|sign in|register|account|auth|authentication)\b/i,
  },
  {
    key: 'user_roles',
    label: 'User Roles',
    missingDecision: 'User roles, permissions, and admin access structure',
    whyMatters: 'Controls authorization rules, admin dashboard scope, and multi-tenant boundaries.',
    priority: 'High',
    question: 'What user roles (e.g., customer, staff, super-admin) exist and what permissions does each role need?',
    clearRegex: /\b(role|roles|rbac|admin|administrator|moderator|seller|vendor|staff|manager|permission)\b/i,
    unclearRegex: null,
  },
  {
    key: 'database_requirements',
    label: 'Database Requirements',
    missingDecision: 'Data persistence, retention, and database expectations',
    whyMatters: 'Drives schema design, backup policies, search indexing, and hosting costs.',
    priority: 'Medium',
    question: 'Are there specific database preferences, data retention policies, or import/export requirements?',
    clearRegex: /\b(postgres|postgresql|mysql|mongodb|sqlite|firestore|sql|nosql|database|localstorage|retention|backup)\b/i,
    unclearRegex: /\b(store|save|history|records|data)\b/i,
  },
  {
    key: 'payment_requirements',
    label: 'Payment Requirements',
    missingDecision: 'Payment gateway, methods, and currency configuration',
    whyMatters: 'Essential for checkout flow, compliance, refunds, taxes, and payout settlement.',
    priority: 'High',
    question: 'Is online payment required, and if so, which gateway (e.g., Razorpay, Stripe) and methods (UPI, card, COD) should be supported?',
    clearRegex: /\b(stripe|razorpay|paypal|upi|credit card|debit card|netbanking|cash on delivery|cod|inr|usd)\b/i,
    unclearRegex: /\b(pay|payment|checkout|billing|subscription|invoice|purchase|buy)\b/i,
    conditionalOnlyIfCommerce: true,
  },
  {
    key: 'security_requirements',
    label: 'Security Requirements',
    missingDecision: 'Security controls, encryption, and compliance obligations',
    whyMatters: 'Protects user data and prevents late architectural rework for compliance.',
    priority: 'High',
    question: 'Are there specific security standards, privacy regulations (e.g., DPDP/GDPR), or audit logging requirements?',
    clearRegex: /\b(https|tls|ssl|encryption|pci[- ]?dss|gdpr|hipaa|dpdp|rate limit|audit log|rbac)\b/i,
    unclearRegex: /\b(secure|security|safe|privacy|protected)\b/i,
  },
  {
    key: 'third_party_integrations',
    label: 'Third-Party Integrations',
    missingDecision: 'External APIs, shipping, email/SMS, or ERP integrations',
    whyMatters: 'External integrations add vendor dependencies, API keys, and webhook handling.',
    priority: 'Medium',
    question: 'Does the system need to integrate with external services (email/SMS, shipping couriers, accounting, analytics, or CRM)?',
    clearRegex: /\b(webhook|twilio|sendgrid|shiprocket|delhivery|google maps|analytics|erp|crm|api integration|third[- ]?party)\b/i,
    unclearRegex: /\b(delivery|shipping|notification|alert|email|sms|integration)\b/i,
  },
  {
    key: 'performance_expectations',
    label: 'Performance Expectations',
    missingDecision: 'Quantitative response time, concurrency, and SLA targets',
    whyMatters: 'Informs caching, CDN, database indexing, and infrastructure sizing.',
    priority: 'Medium',
    question: 'What are the expected concurrent users, peak traffic volume, and acceptable response-time targets?',
    clearRegex: /\b(\d+\s*(ms|seconds|sec|users|concurrent|requests|uptime|99\.?\d*%))\b/i,
    unclearRegex: /\b(fast|quick|quickly|scalable|real[- ]?time|high performance|low latency)\b/i,
  },
  {
    key: 'deployment_expectations',
    label: 'Deployment Expectations',
    missingDecision: 'Hosting environment, domain, and deployment strategy',
    whyMatters: 'Affects infrastructure setup, CI/CD, cost estimation, and cloud vendor choice.',
    priority: 'Medium',
    question: 'Where should the application be hosted (cloud provider, VPS, on-premise), and who manages the domain and deployment?',
    clearRegex: /\b(aws|gcp|azure|vercel|render|railway|heroku|docker|kubernetes|on[- ]?premise|cloud hosting|vps)\b/i,
    unclearRegex: /\b(deploy|deployment|hosting|server|launch)\b/i,
  },
  {
    key: 'maintenance_expectations',
    label: 'Maintenance Expectations',
    missingDecision: 'Post-launch support, backups, monitoring, and SLA plan',
    whyMatters: 'Clarifies ongoing ownership, bug-fix SLAs, monitoring alerts, and backup schedules.',
    priority: 'Low',
    question: 'What post-launch maintenance, automated backup schedule, and support expectations are needed?',
    clearRegex: /\b(maintenance|sla|support|monitoring|backup|logging|uptime)\b/i,
    unclearRegex: null,
  },
];

/**
 * Evaluates all 13 project decision areas and extracts missing decisions.
 * Note: For very short non-commerce requests, payment is still noted as Low priority
 * unless commerce terms appear, avoiding irrelevant noise.
 * @param {string} originalText
 * @returns {{ missing: Array<object>, areaResults: Array<object> }}
 */
function detectMissingDecisions(originalText) {
  const text = (originalText || '').trim();
  const isCommerceContext = /\b(buy|sell|shop|e-?commerce|store|product|cart|checkout|order|payment|subscription|billing|invoice)\b/i.test(text);

  const missing = [];
  const areaResults = [];
  let counter = 1;

  for (const area of COMPLETENESS_AREAS) {
    const hasClear = area.clearRegex ? area.clearRegex.test(text) : false;
    const hasUnclear = area.unclearRegex ? area.unclearRegex.test(text) : false;

    let status = 'missing';
    if (hasClear) {
      status = 'completed';
    } else if (hasUnclear) {
      status = 'unclear';
    }

    areaResults.push({
      key: area.key,
      label: area.label,
      status,
    });

    if (status === 'missing') {
      let priority = area.priority;
      let whyMatters = area.whyMatters;

      if (area.conditionalOnlyIfCommerce && !isCommerceContext) {
        priority = 'Low';
        whyMatters = 'Clarifies whether monetization or paid features will be needed now or in future phases.';
      }

      missing.push({
        id: `MIS-${String(counter++).padStart(3, '0')}`,
        area: area.label,
        missing_decision: area.missingDecision,
        why_it_matters: whyMatters,
        priority,
        suggested_question: area.question,
        evidence: 'No supporting statement exists in the supplied request.',
        evidence_location: {
          sentence_id: null,
          start: null,
          end: null,
          verified: false,
          match_type: 'missing',
        },
        validation_status: 'pending',
        ai_original: {
          missing_decision: area.missingDecision,
          why_it_matters: whyMatters,
          suggested_question: area.question,
        },
      });
    }
  }

  return { missing, areaResults };
}

module.exports = {
  COMPLETENESS_AREAS,
  detectMissingDecisions,
};
