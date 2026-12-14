import XLSX from 'xlsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const NAME_HEADER_PATTERNS = [
  /^full[\s_-]*name$/i,
  /^recipient[\s_-]*name$/i,
  /^participant[\s_-]*name$/i,
  /^student[\s_-]*name$/i,
  /^candidate[\s_-]*name$/i,
  /^name$/i,
  /name/i,
];

const EMAIL_HEADER_PATTERNS = [
  /^e[\s_-]*mail[\s_-]*id$/i,
  /^mail[\s_-]*id$/i,
  /^e[\s_-]*mail[\s_-]*address$/i,
  /^e[\s_-]*mail$/i,
  /^email$/i,
  /(e?mail)/i,
];

function findBestHeader(headers, patterns) {
  for (const pattern of patterns) {
    const match = headers.find((h) => pattern.test(String(h).trim()));
    if (match) return match;
  }
  return headers[0] || '';
}

export function extractGoogleSheetIds(url) {
  const match = String(url || '').match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) {
    throw new Error('Invalid Google Sheets URL. Expected https://docs.google.com/spreadsheets/d/<ID>/...');
  }
  const spreadsheetId = match[1];
  const gidMatch = String(url).match(/[?#&]gid=([0-9]+)/);
  const gid = gidMatch ? gidMatch[1] : null;
  return { spreadsheetId, gid };
}

export async function fetchGoogleSheetCsvBuffer(url) {
  const { spreadsheetId, gid } = extractGoogleSheetIds(url);
  const exportUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv${
    gid ? `&gid=${gid}` : ''
  }`;

  const res = await fetch(exportUrl, {
    redirect: 'follow',
    headers: { 'User-Agent': 'CertifyApp/1.0' },
  });

  if (!res.ok) {
    throw new Error(
      `Could not fetch Google Sheet (HTTP ${res.status}). Make sure sharing is set to "Anyone with the link can view", or export as .xlsx/.csv and upload directly.`
    );
  }

  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  if (contentType.includes('text/html') || text.trim().startsWith('<!DOCTYPE html') || text.includes('accounts.google.com')) {
    throw new Error(
      'This Google Sheet is private. Change sharing to "Anyone with the link (Viewer)" or download it as .xlsx/.csv and upload the file.'
    );
  }

  return Buffer.from(text, 'utf8');
}

export function parseSpreadsheetBuffer(buffer, filename = 'sheet.xlsx') {
  const workbook = XLSX.read(buffer, { type: 'buffer', raw: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The uploaded spreadsheet contains no sheets.');
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const rawObjects = XLSX.utils.sheet_to_json(worksheet, {
    defval: '',
    blankrows: false,
  });

  if (!rawObjects.length) {
    throw new Error('No data rows found in the spreadsheet.');
  }

  const headerSet = new Set();
  for (const row of rawObjects) {
    for (const key of Object.keys(row)) {
      const cleaned = String(key).trim();
      if (cleaned && !cleaned.startsWith('__EMPTY')) {
        headerSet.add(cleaned);
      }
    }
  }

  const headers = Array.from(headerSet);
  if (!headers.length) {
    throw new Error('Could not find column headers in the spreadsheet.');
  }

  // Normalize keys by trimming whitespace
  const rows = rawObjects.map((row, idx) => {
    const cleanRow = {};
    for (const [k, v] of Object.entries(row)) {
      const trimmedKey = String(k).trim();
      if (trimmedKey && !trimmedKey.startsWith('__EMPTY')) {
        cleanRow[trimmedKey] = String(v ?? '').trim();
      }
    }
    return { _rowNumber: idx + 2, ...cleanRow };
  });

  const nameColumn = findBestHeader(headers, NAME_HEADER_PATTERNS);
  let emailColumn = findBestHeader(headers, EMAIL_HEADER_PATTERNS);
  if (emailColumn === nameColumn && headers.length > 1) {
    emailColumn = headers.find((h) => h !== nameColumn) || emailColumn;
  }

  return {
    sheetName: firstSheetName,
    sourceName: filename,
    headers,
    detectedMapping: { nameColumn, emailColumn },
    rows,
  };
}

export function validateMappedRecipients(rows, nameColumn, emailColumn) {
  const seenEmails = new Set();
  const recipients = [];
  let validCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;
  let longestName = '';

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const rowNumber = row._rowNumber || i + 2;
    const name = String(row[nameColumn] ?? '').trim();
    const email = String(row[emailColumn] ?? '').trim().toLowerCase();

    const issues = [];
    if (!name) issues.push('Missing name');
    if (!email) {
      issues.push('Missing email');
    } else if (!EMAIL_REGEX.test(email)) {
      issues.push('Invalid email format');
    } else if (seenEmails.has(email)) {
      issues.push('Duplicate email');
      duplicateCount += 1;
    }

    if (email && EMAIL_REGEX.test(email)) {
      seenEmails.add(email);
    }

    const isValid = issues.length === 0;
    if (isValid) {
      validCount += 1;
      if (name.length > longestName.length) {
        longestName = name;
      }
    } else {
      invalidCount += 1;
    }

    recipients.push({
      rowNumber,
      name,
      email,
      isValid,
      issues,
    });
  }

  return {
    recipients,
    summary: {
      totalRows: recipients.length,
      validCount,
      invalidCount,
      duplicateCount,
      longestName,
    },
  };
}
