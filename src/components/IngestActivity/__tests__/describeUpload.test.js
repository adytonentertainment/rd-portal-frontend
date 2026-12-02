// What the ingest panel says about an upload must be true and must say what
// it counts. These are the exact situations of the PUB26H2 drop (Dec 2026),
// where the panel made a client believe 786 statements had vanished.
import { describeUpload } from '../IngestActivity';

const PUB26H2 = { files_expected: 1508, statements_expected: 754, unreadable_names: 0 };

test('a transfer in progress counts files AND names the statement total', () => {
  const d = describeUpload({
    upload_id: 25,
    status: 'uploaded',
    receiving: true,
    last_batch_at: new Date().toISOString(),
    counts: { ...PUB26H2, files_received: 1076 },
  });
  expect(d.detail).toBe('1,076 of 1,508 files received (754 statements)');
  expect(d.pct).toBe(71);
});

test('file names the server cannot read are flagged during the transfer', () => {
  const d = describeUpload({
    upload_id: 30,
    status: 'uploaded',
    receiving: true,
    last_batch_at: new Date().toISOString(),
    counts: { ...PUB26H2, files_received: 10, unreadable_names: 10 },
  });
  expect(d.kind).toBe('warned');
  expect(d.detail).toContain("10 file names not recognised — those files won't be ingested");
});

test('a paused transfer says nothing is lost and how to continue', () => {
  const d = describeUpload({
    upload_id: 25,
    status: 'uploaded',
    receiving: true,
    last_batch_at: new Date(Date.now() - 3 * 60_000).toISOString(),
    counts: { ...PUB26H2, files_received: 1076 },
  });
  expect(d.stalled).toBe(true);
  expect(d.detail).toContain('No files have arrived for 3 min');
  expect(d.detail).toContain('1,076 of 1,508 files received (754 statements)');
  expect(d.detail).toContain('Nothing is lost');
});

test('a cancelled upload shows the server explanation, never an engineering error', () => {
  const d = describeUpload({
    upload_id: 25,
    status: 'failed',
    receiving: false,
    error: 'Upload cancelled by daniel@example.com after 1,076 of 1,508 files had arrived',
    error_what_to_do:
      "Nothing from this upload was ingested, and a cancelled upload can't be continued. Upload the full set of files again.",
    counts: { ...PUB26H2, files_received: 1076 },
  });
  expect(d.detail).toBe(
    'Upload cancelled by daniel@example.com after 1,076 of 1,508 files had arrived. ' +
      "Nothing from this upload was ingested, and a cancelled upload can't be continued. Upload the full set of files again."
  );
  expect(d.detail.toLowerCase()).not.toContain('engineering');
});

test('a finished upload says how many of the expected statements made it', () => {
  const d = describeUpload({
    upload_id: 27,
    status: 'done',
    receiving: false,
    counts: { ...PUB26H2, files_received: 1508 },
    progress: { sorted: 749, parsed: 749, parse_total: 749, parse_failed: 0, sort_unparseable: 10 },
  });
  expect(d.detail).toBe('749 of 754 statements ingested · 5 not ingested — open the details below');
  expect(d.kind).toBe('warned');
  expect(d.label).toBe('Done — needs attention');
});

test('a clean finished upload says so plainly', () => {
  const d = describeUpload({
    upload_id: 31,
    status: 'done',
    receiving: false,
    counts: { ...PUB26H2, files_received: 1508 },
    progress: { sorted: 754, parsed: 754, parse_total: 754, parse_failed: 0 },
  });
  expect(d).toMatchObject({ kind: 'done', label: 'Done', detail: '754 of 754 statements ingested' });
});

test('every statement ingested but a duplicate file was turned away still says so', () => {
  const d = describeUpload({
    upload_id: 32,
    status: 'done',
    receiving: false,
    counts: { ...PUB26H2, files_received: 1509 },
    progress: { sorted: 754, parsed: 754, parse_total: 754, parse_failed: 0, sort_duplicates: 1 },
  });
  expect(d.detail).toBe('754 of 754 statements ingested · 1 file problem — open the details below');
  expect(d.label).toBe('Done — needs attention');
});

test('an older server without counts still gets labelled numbers', () => {
  const d = describeUpload({
    upload_id: 9,
    status: 'uploaded',
    receiving: true,
    last_batch_at: new Date().toISOString(),
    file_count: 12,
    expected: 20,
  });
  expect(d.detail).toBe('12 of 20 files received');
});
