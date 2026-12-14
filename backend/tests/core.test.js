import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import XLSX from 'xlsx';
import { createCanvas } from '@napi-rs/canvas';
import { PDFDocument } from 'pdf-lib';

import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { computeAutoFitLayout } from '../src/utils/fitText.js';
import { initFonts, listFonts } from '../src/services/fontService.js';
import { normalizeUploadedTemplate, resolveTemplateImagePath } from '../src/services/templateService.js';
import { renderCertificate } from '../src/services/renderService.js';
import { analyzeCertificatePlacement } from '../src/services/aiPlacementService.js';
import {
  extractGoogleSheetIds,
  parseSpreadsheetBuffer,
  validateMappedRecipients,
} from '../src/services/sheetService.js';
import {
  buildDispatchReport,
  formatSenderAddress,
  interpolateEmailHtml,
  interpolateEmailTemplate,
} from '../src/services/mailService.js';

test('fontService loads all bundled fonts', () => {
  initFonts();
  const fonts = listFonts();
  assert.ok(fonts.length >= 10, `Expected at least 10 fonts, got ${fonts.length}`);
  assert.ok(fonts.some((f) => f.id === 'great-vibes'));
  assert.ok(fonts.some((f) => f.id === 'berkshire-swash'));
  assert.ok(fonts.some((f) => f.id === 'playfair-display'));
});

test('computeAutoFitLayout dynamically adjusts font size to available box width', () => {
  initFonts();
  const canvas = createCanvas(1600, 1100);
  const ctx = canvas.getContext('2d');
  const box = { ymin: 420, xmin: 200, ymax: 520, xmax: 800, textAlign: 'center' };

  const shortLayout = computeAutoFitLayout({
    ctx,
    text: 'Ali',
    box,
    canvasWidth: 1600,
    canvasHeight: 1100,
    fontFamily: 'CertPlayfairDisplay',
    fontWeight: '600',
  });

  const longLayout = computeAutoFitLayout({
    ctx,
    text: 'Dr. Subramanyam Venkatakrishnan',
    box,
    canvasWidth: 1600,
    canvasHeight: 1100,
    fontFamily: 'CertPlayfairDisplay',
    fontWeight: '600',
  });

  assert.ok(shortLayout.fontSize > longLayout.fontSize);
  assert.ok(longLayout.measuredWidth <= longLayout.pixelBox.width);
  assert.equal(shortLayout.overflowWarning, false);
});

test('templateService normalizes both PNG and PDF templates and renderService outputs PNG & PDF', async () => {
  initFonts();

  // Create a synthetic light certificate PNG
  const c = createCanvas(1200, 850);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, 1200, 850);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('CERTIFICATE OF ACHIEVEMENT', 280, 180);
  const pngInput = c.toBuffer('image/png');

  const normPng = await normalizeUploadedTemplate({
    buffer: pngInput,
    mimeType: 'image/png',
    originalname: 'cert.png',
  });

  const tempPaths = [resolveTemplateImagePath(normPng.canonicalImageFilename)];

  try {
    assert.equal(normPng.naturalWidth, 1200);
    assert.equal(normPng.naturalHeight, 850);

    const analysis = await analyzeCertificatePlacement(normPng.pngBuffer);
    assert.ok(analysis.nameBox.xmin >= 0 && analysis.nameBox.xmax <= 1000);
    assert.equal(analysis.suggestedColorHex, '#1E293B');

    const fakeTemplate = {
      canonicalImageFilename: normPng.canonicalImageFilename,
      naturalWidth: normPng.naturalWidth,
      naturalHeight: normPng.naturalHeight,
      placementBox: analysis.nameBox,
      typography: {
        fontId: 'great-vibes',
        colorHex: '#1E293B',
        uppercase: false,
        letterSpacingRatio: 0,
      },
    };

    const renderedPng = await renderCertificate({
      template: fakeTemplate,
      recipientName: 'Aarav Sharma',
      outputFormat: 'png',
    });
    assert.equal(renderedPng.buffer.subarray(0, 4).toString('hex'), '89504e47');

    const renderedPdf = await renderCertificate({
      template: fakeTemplate,
      recipientName: 'Aarav Sharma',
      outputFormat: 'pdf',
    });
    assert.equal(renderedPdf.buffer.subarray(0, 5).toString('utf8'), '%PDF-');

    // Also verify PDF template upload normalization
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([800, 600]);
    page.drawText('Awarded To', { x: 300, y: 400, size: 24 });
    const pdfBytes = Buffer.from(await pdfDoc.save());

    const normPdf = await normalizeUploadedTemplate({
      buffer: pdfBytes,
      mimeType: 'application/pdf',
      originalname: 'cert.pdf',
    });
    tempPaths.push(resolveTemplateImagePath(normPdf.canonicalImageFilename));
    assert.ok(normPdf.naturalWidth >= 1200);
    assert.ok(normPdf.naturalHeight >= 900);
  } finally {
    for (const p of tempPaths) {
      if (p && fs.existsSync(p)) fs.unlinkSync(p);
    }
  }
});

test('sheetService parses xlsx buffers, maps columns, and detects duplicates/invalid emails', () => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet([
    { 'Full Name': 'Riya Patel', 'Mail ID': 'riya@example.com' },
    { 'Full Name': 'Riya Duplicate', 'Mail ID': 'RIYA@example.com' },
    { 'Full Name': 'Invalid User', 'Mail ID': 'not-an-email' },
    { 'Full Name': 'Dr. Subramanyam Venkatakrishnan', 'Mail ID': 'subra@example.com' },
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Recipients');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const parsed = parseSpreadsheetBuffer(buf, 'participants.xlsx');
  assert.equal(parsed.detectedMapping.nameColumn, 'Full Name');
  assert.equal(parsed.detectedMapping.emailColumn, 'Mail ID');

  const validation = validateMappedRecipients(
    parsed.rows,
    parsed.detectedMapping.nameColumn,
    parsed.detectedMapping.emailColumn
  );
  assert.equal(validation.summary.totalRows, 4);
  assert.equal(validation.summary.validCount, 2);
  assert.equal(validation.summary.invalidCount, 2);
  assert.equal(validation.summary.duplicateCount, 1);
  assert.equal(validation.summary.longestName, 'Dr. Subramanyam Venkatakrishnan');

  const ids = extractGoogleSheetIds('https://docs.google.com/spreadsheets/d/1AbCDefGhIJk/edit#gid=42');
  assert.equal(ids.spreadsheetId, '1AbCDefGhIJk');
  assert.equal(ids.gid, '42');
});

test('mailService escapes HTML and safely formats dynamic sender name and email', () => {
  assert.equal(interpolateEmailTemplate('Hello {{name}}!', 'Aarav'), 'Hello Aarav!');
  assert.equal(
    interpolateEmailHtml('<p>Hi {{name}}</p>', '<script>alert(1)</script>'),
    '<p>Hi &lt;script&gt;alert(1)&lt;/script&gt;</p>'
  );

  const custom = formatSenderAddress('ACM\r\nCoding "Club"', 'acm@college.edu');
  assert.equal(custom.from, '"ACM Coding \\"Club\\"" <acm@college.edu>');
  assert.equal(custom.replyTo, 'acm@college.edu');
});

test('buildDispatchReport includes full campaign details, HTML table, and formula-safe CSV', () => {
  const report = buildDispatchReport({
    campaign: {
      title: 'Winter Hackathon 2026',
      status: 'completed_with_errors',
      outputFormat: 'pdf',
      senderName: 'IEEE Club',
      senderEmail: 'ieee@college.edu',
      sourceName: 'winners.xlsx',
      emailSubject: 'Your Certificate — {{name}}',
      createdAt: '2026-12-12T00:00:00.000Z',
      completedAt: '2026-12-12T00:01:15.000Z',
    },
    template: {
      title: 'Hackathon Cert',
      naturalWidth: 2000,
      naturalHeight: 1414,
      typography: { fontId: 'playfair-display', colorHex: '#1E293B' },
    },
    jobs: [
      {
        rowNumber: 2,
        name: 'Aarav Sharma',
        email: 'aarav@example.com',
        status: 'sent',
        computedFontSize: 64,
        attempts: 1,
        messageId: '<msg-1@example.com>',
        sentAt: '2026-12-12T00:00:30.000Z',
        lastError: '',
      },
      {
        rowNumber: 3,
        name: '=CMD()User',
        email: 'bad@example.com',
        status: 'failed',
        computedFontSize: null,
        attempts: 1,
        messageId: '',
        sentAt: null,
        lastError: '550 Recipient rejected',
      },
    ],
  });

  assert.equal(report.subject, 'Certificate Dispatch Report: Winter Hackathon 2026 (1/2 Sent)');
  assert.equal(report.csvFilename, 'Winter_Hackathon_2026_Dispatch_Report.csv');
  assert.ok(report.html.includes('Winter Hackathon 2026'));
  assert.ok(report.html.includes('Aarav Sharma'));
  assert.ok(report.html.includes('550 Recipient rejected'));
  const csvStr = report.csvBuffer.toString('utf8');
  assert.ok(csvStr.includes("'=CMD()User"));
  assert.ok(csvStr.includes('aarav@example.com'));
});

test('frontend and backend fitText utilities stay in sync', () => {
  const testDir = path.dirname(fileURLToPath(import.meta.url));
  const backendFit = fs.readFileSync(
    path.resolve(testDir, '../src/utils/fitText.js'),
    'utf8'
  );
  const frontendFitPath = path.resolve(testDir, '../../frontend/src/utils/fitText.js');
  if (fs.existsSync(frontendFitPath)) {
    assert.equal(backendFit, fs.readFileSync(frontendFitPath, 'utf8'));
  }
});
