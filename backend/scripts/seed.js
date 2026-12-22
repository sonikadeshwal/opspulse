import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.js';
import { Service } from '../src/models/Service.js';
import { Incident } from '../src/models/Incident.js';
import { Counter } from '../src/models/Counter.js';

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

async function seed() {
  await connectDB(env.mongoUri);
  console.log('Connected to MongoDB for seeding...');

  // Idempotent demo engineer account
  const demoEmail = 'demo@opspulse.dev';
  let demoUser = await User.findOne({ email: demoEmail });
  if (!demoUser) {
    const passwordHash = await bcrypt.hash('Demo@1234', 10);
    demoUser = await User.create({
      name: 'Sonika Sharma',
      email: demoEmail,
      passwordHash,
      role: 'lead',
    });
    console.log('Created demo user: demo@opspulse.dev / Demo@1234');
  } else {
    console.log('Demo user already exists, skipping creation.');
  }

  const serviceDefinitions = [
    {
      name: 'API Gateway',
      slug: 'api-gateway',
      environment: 'production',
      status: 'operational',
      owner: 'Platform Core',
      repoUrl: 'https://github.com/example/api-gateway',
      description: 'Edge routing, TLS termination, and rate limiting across public endpoints.',
    },
    {
      name: 'Auth Service',
      slug: 'auth-service',
      environment: 'production',
      status: 'operational',
      owner: 'Identity Team',
      repoUrl: 'https://github.com/example/auth-service',
      description: 'OAuth2/OIDC token issuance, session validation, and RBAC policies.',
    },
    {
      name: 'Billing Engine',
      slug: 'billing-engine',
      environment: 'production',
      status: 'degraded',
      owner: 'Revenue Ops',
      repoUrl: 'https://github.com/example/billing-engine',
      description: 'Usage metering, invoice generation, and payment gateway webhooks.',
    },
    {
      name: 'Deploy Pipeline',
      slug: 'deploy-pipeline',
      environment: 'production',
      status: 'outage',
      owner: 'DevOps Infra',
      repoUrl: 'https://github.com/example/deploy-pipeline',
      description: 'Container build runner, artifact promotion, and blue-green rollouts.',
    },
    {
      name: 'Notification Worker',
      slug: 'notification-worker',
      environment: 'staging',
      status: 'operational',
      owner: 'Messaging',
      repoUrl: 'https://github.com/example/notification-worker',
      description: 'Async email, Slack, and webhook fan-out consumer queue.',
    },
    {
      name: 'Metrics Collector',
      slug: 'metrics-collector',
      environment: 'production',
      status: 'operational',
      owner: 'Observability',
      repoUrl: 'https://github.com/example/metrics-collector',
      description: 'OpenTelemetry ingestion pipeline and alert evaluation engine.',
    },
  ];

  const servicesBySlug = new Map();
  for (const def of serviceDefinitions) {
    const svc = await Service.findOneAndUpdate(
      { slug: def.slug },
      { $setOnInsert: { ...def, createdBy: demoUser._id } },
      { upsert: true, new: true }
    );
    servicesBySlug.set(def.slug, svc);
  }

  const existingIncidentCount = await Incident.countDocuments();
  if (existingIncidentCount > 0) {
    console.log(`Found ${existingIncidentCount} existing incidents; leaving incident data untouched.`);
    await disconnectDB();
    return;
  }

  const incidentsData = [
    {
      key: 'INC-1001',
      title: 'TLS certificate auto-renewal alert on EU edge node',
      summary: 'Staging cert-manager hit a DNS-01 propagation delay causing renewal retries.',
      serviceSlug: 'api-gateway',
      severity: 'low',
      status: 'resolved',
      assignee: 'Rohan Mehta',
      rootCause: 'Temporary Route53 TXT record TTL caching delayed ACME challenge verification.',
      createdAt: hoursAgo(132),
      resolvedAt: hoursAgo(130.5),
      timeline: [
        { status: 'open', note: 'Renewal alert triggered by Metrics Collector.', authorName: 'Sonika Sharma', createdAt: hoursAgo(132) },
        { status: 'investigating', note: 'Checked cert-manager logs; DNS-01 TXT record stale in cache.', authorName: 'Rohan Mehta', createdAt: hoursAgo(131.5) },
        { status: 'resolved', note: 'Flushed challenge record and forced renewal; cert valid for 90 days.', authorName: 'Rohan Mehta', createdAt: hoursAgo(130.5) },
      ],
    },
    {
      key: 'INC-1002',
      title: 'Intermittent 502 errors during login token refresh',
      summary: 'About 2% of refresh calls returned 502 for 18 minutes following a replica restart.',
      serviceSlug: 'auth-service',
      severity: 'medium',
      status: 'resolved',
      assignee: 'Ananya Rao',
      rootCause: 'Connection pool idle timeout exceeded upstream ALB keep-alive interval.',
      createdAt: hoursAgo(108),
      resolvedAt: hoursAgo(106.8),
      timeline: [
        { status: 'open', note: 'Synthetic auth probe reported spike in 502 responses.', authorName: 'Sonika Sharma', createdAt: hoursAgo(108) },
        { status: 'resolved', note: 'Lowered HTTP keep-alive timeout below ALB threshold and rolled out patch.', authorName: 'Ananya Rao', createdAt: hoursAgo(106.8) },
      ],
    },
    {
      key: 'INC-1003',
      title: 'Webhook consumer lag exceeding 10 minutes',
      summary: 'Staging email notifications backed up after batch import queued 15,000 events.',
      serviceSlug: 'notification-worker',
      severity: 'low',
      status: 'resolved',
      assignee: 'Sonika Sharma',
      rootCause: 'Worker concurrency limit was pinned to 2 replicas in staging manifest.',
      createdAt: hoursAgo(84),
      resolvedAt: hoursAgo(82.5),
      timeline: [
        { status: 'open', note: 'Queue depth passed 12k messages on notification-worker.', authorName: 'Sonika Sharma', createdAt: hoursAgo(84) },
        { status: 'resolved', note: 'Scaled staging worker replicas to 6; backlog drained cleanly.', authorName: 'Sonika Sharma', createdAt: hoursAgo(82.5) },
      ],
    },
    {
      key: 'INC-1004',
      title: 'Prometheus scrape timeouts on cluster-b',
      summary: 'Metrics ingestion latency rose from 200ms to 4s during hourly compaction.',
      serviceSlug: 'metrics-collector',
      severity: 'medium',
      status: 'resolved',
      assignee: 'Karan Verma',
      rootCause: 'High cardinality label introduced by a temporary debug endpoint.',
      createdAt: hoursAgo(62),
      resolvedAt: hoursAgo(60.2),
      timeline: [
        { status: 'open', note: 'Memory usage climbed above 88% on collector pods.', authorName: 'Karan Verma', createdAt: hoursAgo(62) },
        { status: 'investigating', note: 'Isolated request_id label causing time-series explosion.', authorName: 'Karan Verma', createdAt: hoursAgo(61.2) },
        { status: 'resolved', note: 'Dropped unbounded label from scrape config and restarted pods.', authorName: 'Karan Verma', createdAt: hoursAgo(60.2) },
      ],
    },
    {
      key: 'INC-1005',
      title: 'Rate limiter rejecting burst traffic from partner integration',
      summary: 'A valid partner batch sync exceeded the default 120 req/min burst ceiling.',
      serviceSlug: 'api-gateway',
      severity: 'high',
      status: 'resolved',
      assignee: 'Rohan Mehta',
      rootCause: 'Partner API key was missing custom tier quota after migration.',
      createdAt: hoursAgo(38),
      resolvedAt: hoursAgo(36.7),
      timeline: [
        { status: 'open', note: 'Partner reported 429 responses on inventory webhook.', authorName: 'Rohan Mehta', createdAt: hoursAgo(38) },
        { status: 'resolved', note: 'Restored partner rate-limit tier and added migration checklist guard.', authorName: 'Rohan Mehta', createdAt: hoursAgo(36.7) },
      ],
    },
    {
      key: 'INC-1006',
      title: 'Delayed invoice PDF generation on Billing Engine',
      summary: 'Invoice export queue p95 latency is averaging 45 seconds (normal is 3 seconds).',
      serviceSlug: 'billing-engine',
      severity: 'high',
      status: 'investigating',
      assignee: 'Ananya Rao',
      rootCause: '',
      createdAt: hoursAgo(7),
      resolvedAt: null,
      timeline: [
        { status: 'open', note: 'Billing Engine marked degraded; PDF jobs retrying on timeout.', authorName: 'Sonika Sharma', createdAt: hoursAgo(7) },
        { status: 'investigating', note: 'Identified slow font-bundle fetch from external CDN inside worker container.', authorName: 'Ananya Rao', createdAt: hoursAgo(4.5) },
      ],
    },
    {
      key: 'INC-1007',
      title: 'Container registry push failures blocking deployments',
      summary: 'CI builds are failing at image push stage with HTTP 503 from artifact storage backend.',
      serviceSlug: 'deploy-pipeline',
      severity: 'critical',
      status: 'investigating',
      assignee: 'Sonika Sharma',
      rootCause: '',
      createdAt: hoursAgo(2.5),
      resolvedAt: null,
      timeline: [
        { status: 'open', note: 'All production rollouts halted pending registry stability.', authorName: 'Sonika Sharma', createdAt: hoursAgo(2.5) },
        { status: 'investigating', note: 'Disk quota exhaustion detected on primary build-cache node; provisioning replacement volume.', authorName: 'Sonika Sharma', createdAt: hoursAgo(1.2) },
      ],
    },
    {
      key: 'INC-1008',
      title: 'Minor clock drift warning on worker node ap-south-1b',
      summary: 'NTP offset briefly reached 650ms on a staging host without user impact.',
      serviceSlug: 'metrics-collector',
      severity: 'low',
      status: 'open',
      assignee: 'Unassigned',
      rootCause: '',
      createdAt: hoursAgo(1.1),
      resolvedAt: null,
      timeline: [
        { status: 'open', note: 'Automated alert filed for triage during next ops standup.', authorName: 'Sonika Sharma', createdAt: hoursAgo(1.1) },
      ],
    },
  ];

  for (const inc of incidentsData) {
    const service = servicesBySlug.get(inc.serviceSlug);
    await Incident.create({
      key: inc.key,
      title: inc.title,
      summary: inc.summary,
      service: service._id,
      severity: inc.severity,
      status: inc.status,
      assignee: inc.assignee,
      rootCause: inc.rootCause,
      timeline: inc.timeline,
      resolvedAt: inc.resolvedAt,
      createdBy: demoUser._id,
      createdAt: inc.createdAt,
      updatedAt: inc.resolvedAt || inc.timeline[inc.timeline.length - 1]?.createdAt || inc.createdAt,
    });
  }

  await Counter.findByIdAndUpdate('incident', { $set: { seq: 1008 } }, { upsert: true });
  console.log(`Seeded ${serviceDefinitions.length} services and ${incidentsData.length} incidents.`);

  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
