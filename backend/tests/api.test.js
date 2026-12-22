import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
const TEST_MONGO_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/opspulse_test';

const { createApp } = await import('../src/app.js');
const { connectDB, disconnectDB } = await import('../src/config/db.js');

let app;
let token;
let createdServiceId;
let createdIncidentId;

before(async () => {
  await connectDB(TEST_MONGO_URI);
  await mongoose.connection.dropDatabase();
  app = createApp();
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await disconnectDB();
});

describe('Health & Public endpoints', () => {
  it('GET /api/health reports connected MongoDB', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');
  });

  it('GET /api/public/status works without authentication', async () => {
    const res = await request(app).get('/api/public/status');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.overallStatus, 'operational');
    assert.ok(Array.isArray(res.body.data.services));
  });

  it('returns 404 JSON for unknown route', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });
});

describe('Authentication workflow', () => {
  it('blocks protected routes without JWT', async () => {
    const res = await request(app).get('/api/services');
    assert.equal(res.status, 401);
  });

  it('validates registration payload', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(Array.isArray(res.body.details));
    assert.ok(res.body.details.length >= 2);
  });

  it('registers a new engineer and prevents duplicate email', async () => {
    const payload = {
      name: 'Test Engineer',
      email: 'tester@opspulse.dev',
      password: 'Password123!',
    };

    const res = await request(app).post('/api/auth/register').send(payload);
    assert.equal(res.status, 201);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.email, 'tester@opspulse.dev');
    assert.equal(res.body.data.user.passwordHash, undefined);
    token = res.body.data.token;

    const dup = await request(app).post('/api/auth/register').send(payload);
    assert.equal(dup.status, 409);
  });

  it('rejects wrong password and accepts valid login', async () => {
    const bad = await request(app).post('/api/auth/login').send({
      email: 'tester@opspulse.dev',
      password: 'WrongPassword',
    });
    assert.equal(bad.status, 401);

    const good = await request(app).post('/api/auth/login').send({
      email: 'tester@opspulse.dev',
      password: 'Password123!',
    });
    assert.equal(good.status, 200);
    assert.ok(good.body.data.token);
  });

  it('GET /api/auth/me returns the authenticated user', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.email, 'tester@opspulse.dev');
  });
});

describe('Services CRUD & guards', () => {
  it('creates, lists, updates, and prevents duplicate service names', async () => {
    const createRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Checkout API',
        environment: 'production',
        status: 'operational',
        owner: 'Payments Team',
        description: 'Handles order creation and payment capture.',
      });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.slug, 'checkout-api');
    assert.equal(createRes.body.data.openIncidents, 0);
    createdServiceId = createRes.body.data.id;

    const dupRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Checkout API',
        environment: 'staging',
        status: 'operational',
        owner: 'Payments Team',
      });
    assert.equal(dupRes.status, 409);

    const listRes = await request(app)
      .get('/api/services')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.length, 1);

    const patchRes = await request(app)
      .patch(`/api/services/${createdServiceId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ owner: 'Core Payments' });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.owner, 'Core Payments');
  });

  it('returns 400 for invalid ObjectId format', async () => {
    const res = await request(app)
      .get('/api/services/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 400);
  });
});

describe('Incidents CRUD, timeline & dashboard aggregations', () => {
  it('creates a critical incident, escalates service to outage, and assigns INC-1001', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Checkout API returning HTTP 500',
        summary: 'All card payments are failing in production since the latest rollout.',
        serviceId: createdServiceId,
        severity: 'critical',
        assignee: 'Test Engineer',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.key, 'INC-1001');
    assert.equal(res.body.data.status, 'open');
    assert.equal(res.body.data.timeline.length, 1);
    createdIncidentId = res.body.data.id;

    // Service should have been escalated to outage
    const svcRes = await request(app)
      .get(`/api/services/${createdServiceId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(svcRes.body.data.status, 'outage');
    assert.equal(svcRes.body.data.openIncidents, 1);
  });

  it('blocks deletion of a service that still has linked incidents', async () => {
    const res = await request(app)
      .delete(`/api/services/${createdServiceId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 409);
  });

  it('posts a timeline note transitioning status to resolved and computes resolvedAt', async () => {
    const noteRes = await request(app)
      .post(`/api/incidents/${createdIncidentId}/timeline`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        note: 'Rolled back deployment and verified 0% 5xx rate.',
        status: 'resolved',
      });

    assert.equal(noteRes.status, 201);
    assert.equal(noteRes.body.data.status, 'resolved');
    assert.ok(noteRes.body.data.resolvedAt);
    assert.equal(noteRes.body.data.timeline.length, 2);
  });

  it('supports search and status filtering on GET /api/incidents', async () => {
    const res = await request(app)
      .get('/api/incidents?status=resolved&search=INC-1001')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.data.items.length, 1);
    assert.equal(res.body.data.pagination.total, 1);
  });

  it('computes accurate dashboard metrics including MTTR and 7-day trend', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.data.services.total, 1);
    assert.equal(res.body.data.incidents.resolved, 1);
    assert.equal(res.body.data.incidents.active, 0);
    assert.ok(res.body.data.incidents.avgResolutionMinutes >= 1);
    assert.equal(res.body.data.trend7Days.length, 7);
  });

  it('deletes the incident and then allows deleting the service', async () => {
    const delInc = await request(app)
      .delete(`/api/incidents/${createdIncidentId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delInc.status, 200);

    const delSvc = await request(app)
      .delete(`/api/services/${createdServiceId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(delSvc.status, 200);
  });
});
