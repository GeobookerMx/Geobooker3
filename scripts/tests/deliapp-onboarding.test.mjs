import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { URL } from 'node:url';

const require = createRequire(import.meta.url);
const { resolveBucketAndValidate } = require('../../netlify/functions/deliapp-storage.js');

const migrationPath = new URL('../../supabase/migrations/20261214120000_deliapp_onboarding_foundation.sql', import.meta.url);

test('deliapp-storage routes verification and media drafts to separate buckets with strict size/mime limits', () => {
  assert.deepEqual(
    resolveBucketAndValidate({
      subjectType: 'courier',
      docKind: 'ine_front',
      mimeType: 'image/jpeg',
      byteSize: 102400
    }),
    { bucketId: 'deliapp-verification', extension: 'jpg', size: 102400 }
  );

  assert.deepEqual(
    resolveBucketAndValidate({
      subjectType: 'merchant',
      docKind: 'menu_pdf',
      mimeType: 'application/pdf',
      byteSize: 512000
    }),
    { bucketId: 'deliapp-media-drafts', extension: 'pdf', size: 512000 }
  );

  assert.equal(
    resolveBucketAndValidate({
      subjectType: 'courier',
      docKind: 'menu_pdf',
      mimeType: 'application/pdf',
      byteSize: 1024
    }).error,
    'media_only_for_merchants'
  );

  assert.equal(
    resolveBucketAndValidate({
      subjectType: 'merchant',
      docKind: 'ine_front',
      mimeType: 'image/webp',
      byteSize: 1024
    }).error,
    'invalid_verification_mime'
  );

  assert.equal(
    resolveBucketAndValidate({
      subjectType: 'merchant',
      docKind: 'dish_photo',
      mimeType: 'image/png',
      byteSize: 9 * 1024 * 1024
    }).error,
    'invalid_file_size'
  );
});

test('deliapp onboarding migration enforces RLS, bucket creation, and anti-self-approval triggers', async () => {
  const sql = await readFile(migrationPath, 'utf8');

  assert.match(sql, /INSERT INTO storage\.buckets/i);
  assert.match(sql, /'deliapp-verification'/);
  assert.match(sql, /'deliapp-media-drafts'/);
  assert.match(sql, /'deliapp-catalog'/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.guard_deliapp_merchant_write/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.guard_deliapp_courier_write/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.admin_review_deliapp_subject[^;]+FROM PUBLIC, anon/i);
});
