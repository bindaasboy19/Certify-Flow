import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import XLSX from 'xlsx';
import { createCanvas } from '@napi-rs/canvas';
import { createApp } from '../src/app.js';
import { Template } from '../src/models/Template.js';
import { Campaign } from '../src/models/Campaign.js';
import { RecipientJob } from '../src/models/RecipientJob.js';

const app = createApp();

test('GET / and /api/health return service status and cross-origin headers', async () => {
  const rootRes = await request(app).get('/');
  assert.equal(rootRes.status, 200);
  assert.equal(rootRes.body.ok, true);

  const res = await request(app)
    .get('/api/health')
    .set('Origin', 'https://certifyflow.sanjeevchaurasia.me');
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.headers['access-control-allow-origin'], 'https://certifyflow.sanjeevchaurasia.me');
  assert.equal(res.headers['cross-origin-resource-policy'], 'cross-origin');
  assert.ok(res.body.mail);
});

test('GET /api/fonts returns bundled fonts and serves font binary', async () => {
  const listRes = await request(app).get('/api/fonts');
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.fonts.length >= 9);

  const firstFont = listRes.body.fonts[0];
  const fileRes = await request(app).get(firstFont.url);
  assert.equal(fileRes.status, 200);
  assert.ok(fileRes.body.length > 10000);
});

test('POST /api/sheets/parse-file and /api/sheets/validate handle uploaded xlsx', async () => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet([
    { Name: 'Ananya Verma', Email: 'ananya@example.com' },
    { Name: 'Kabir Mehta', Email: 'kabir@example.com' },
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const parseRes = await request(app)
    .post('/api/sheets/parse-file')
    .attach('sheet', buf, 'attendees.xlsx');

  assert.equal(parseRes.status, 200);
  assert.equal(parseRes.body.detectedMapping.nameColumn, 'Name');
  assert.equal(parseRes.body.detectedMapping.emailColumn, 'Email');
  assert.equal(parseRes.body.validation.summary.validCount, 2);

  const valRes = await request(app)
    .post('/api/sheets/validate')
    .send({
      rows: parseRes.body.rows,
      nameColumn: 'Name',
      emailColumn: 'Email',
    });

  assert.equal(valRes.status, 200);
  assert.equal(valRes.body.validation.summary.validCount, 2);
});

test('POST /api/templates/upload validates missing file and processes PNG when DB is stubbed', async () => {
  const emptyRes = await request(app).post('/api/templates/upload');
  assert.equal(emptyRes.status, 400);

  const originalCreate = Template.create;
  let storedDoc = null;
  Template.create = async (payload) => {
    storedDoc = { _id: '65f000000000000000000001', ...payload };
    return storedDoc;
  };

  try {
    const c = createCanvas(1000, 700);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 1000, 700);
    const pngBuf = c.toBuffer('image/png');

    const upRes = await request(app)
      .post('/api/templates/upload')
      .field('title', 'Test Cert')
      .attach('certificate', pngBuf, 'test-cert.png');

    assert.equal(upRes.status, 201);
    assert.equal(upRes.body.template.title, 'Test Cert');
    assert.equal(upRes.body.template.naturalWidth, 1000);
    assert.ok(upRes.body.template.placementBox);
  } finally {
    Template.create = originalCreate;
    if (storedDoc?.canonicalImageFilename) {
      const fs = await import('node:fs');
      const { resolveTemplateImagePath } = await import('../src/services/templateService.js');
      const p = resolveTemplateImagePath(storedDoc.canonicalImageFilename);
      if (p && fs.existsSync(p)) fs.unlinkSync(p);
    }
  }
});

test('POST /api/campaigns validates senderEmail and stores senderName and senderEmail', async () => {
  const badRes = await request(app).post('/api/campaigns').send({
    templateId: '65f000000000000000000001',
    senderName: 'Coding Club',
    senderEmail: 'not-an-email',
    emailSubject: 'Cert {{name}}',
    emailBodyHtml: '<p>Hi {{name}}</p>',
    recipients: [{ name: 'Aarav', email: 'aarav@example.com' }],
  });
  assert.equal(badRes.status, 400);

  const origTplFind = Template.findById;
  const origCampCreate = Campaign.create;
  const origCampFind = Campaign.findById;
  const origJobInsert = RecipientJob.insertMany;
  const origJobFind = RecipientJob.find;

  let createdCampaign = null;
  Template.findById = async () => ({ _id: '65f000000000000000000001', title: 'Hackathon' });
  Campaign.create = async (payload) => {
    createdCampaign = { _id: '65f000000000000000000002', ...payload };
    return createdCampaign;
  };
  Campaign.findById = async () => null;
  RecipientJob.insertMany = async (docs) => docs;
  RecipientJob.find = () => ({
    sort: () => ({
      lean: async () => [{ _id: 'j1', rowNumber: 2, name: 'Aarav', email: 'aarav@example.com', status: 'pending' }],
    }),
  });

  try {
    const okRes = await request(app).post('/api/campaigns').send({
      templateId: '65f000000000000000000001',
      senderName: 'IEEE Student Branch',
      senderEmail: 'ieee@college.edu',
      reportEmail: 'organizer@college.edu',
      emailSubject: 'Cert {{name}}',
      emailBodyHtml: '<p>Hi {{name}}</p>',
      recipients: [{ name: 'Aarav', email: 'aarav@example.com' }],
    });
    assert.equal(okRes.status, 202);
    assert.equal(okRes.body.campaign.senderName, 'IEEE Student Branch');
    assert.equal(okRes.body.campaign.senderEmail, 'ieee@college.edu');
    assert.equal(okRes.body.campaign.reportStatus.enabled, true);
    assert.equal(okRes.body.campaign.reportStatus.recipientEmail, 'organizer@college.edu');
    assert.equal(okRes.body.campaign.reportStatus.status, 'pending');
  } finally {
    Template.findById = origTplFind;
    Campaign.create = origCampCreate;
    Campaign.findById = origCampFind;
    RecipientJob.insertMany = origJobInsert;
    RecipientJob.find = origJobFind;
  }
});
