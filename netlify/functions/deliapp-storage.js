const { randomUUID } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { getCorsHeaders, handlePreflight, rejectUnauthorizedOrigin } = require('./_cors');
const { bearerToken } = require('./_email-request-auth');

const MAX_BYTES = 8 * 1024 * 1024;
const VERIFICATION_KINDS = new Set([
  'ine_front',
  'ine_back',
  'driver_license',
  'circulation_card',
  'insurance_policy',
  'selfie',
  'constancia_fiscal'
]);
const DRAFT_MEDIA_KINDS = new Set([
  'menu_pdf',
  'dish_photo',
  'promo_banner',
  'store_cover'
]);

const MIME_EXTENSIONS = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

function sanitizeFilename(value) {
  return String(value || 'archivo')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 100);
}

function resolveBucketAndValidate({ subjectType, docKind, mimeType, byteSize }) {
  if (!['merchant', 'courier'].includes(subjectType)) {
    return { error: 'invalid_subject_type', statusCode: 400 };
  }
  const size = Number(byteSize);
  if (!Number.isInteger(size) || size <= 0 || size > MAX_BYTES) {
    return { error: 'invalid_file_size', statusCode: 400 };
  }

  let bucketId = null;
  if (VERIFICATION_KINDS.has(docKind)) {
    bucketId = 'deliapp-verification';
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(mimeType)) {
      return { error: 'invalid_verification_mime', statusCode: 400 };
    }
  } else if (DRAFT_MEDIA_KINDS.has(docKind)) {
    if (subjectType !== 'merchant') {
      return { error: 'media_only_for_merchants', statusCode: 400 };
    }
    bucketId = 'deliapp-media-drafts';
    if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
      return { error: 'invalid_media_mime', statusCode: 400 };
    }
  } else {
    return { error: 'unsupported_doc_kind', statusCode: 400 };
  }

  return {
    bucketId,
    extension: MIME_EXTENSIONS[mimeType] || 'bin',
    size
  };
}

exports.resolveBucketAndValidate = resolveBucketAndValidate;

exports.handler = async (event) => {
  const preflight = handlePreflight(event);
  if (preflight) return preflight;

  const rejectedOrigin = rejectUnauthorizedOrigin(event);
  if (rejectedOrigin) return rejectedOrigin;

  const headers = getCorsHeaders(event, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }

  const token = bearerToken(event);
  if (!token) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: 'authentication_required' }) };
  }

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'server_not_configured' }) };
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData?.user) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: 'invalid_session' }) };
  }

  const user = authData.user;
  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid_json' }) };
  }

  if (payload.action === 'sign-upload') {
    const validation = resolveBucketAndValidate({
      subjectType: payload.subjectType,
      docKind: payload.docKind,
      mimeType: payload.mimeType,
      byteSize: payload.byteSize
    });
    if (validation.error) {
      return { statusCode: validation.statusCode, headers, body: JSON.stringify({ error: validation.error }) };
    }

    const subjectId = String(payload.subjectId || '');
    if (!/^[a-f0-9-]{36}$/i.test(subjectId)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid_subject_id' }) };
    }

    const table = payload.subjectType === 'merchant' ? 'deliapp_merchants' : 'deliapp_couriers';
    const ownerCol = payload.subjectType === 'merchant' ? 'owner_id' : 'user_id';
    const { data: subjectRow, error: subjectError } = await admin
      .from(table)
      .select(`id, ${ownerCol}`)
      .eq('id', subjectId)
      .maybeSingle();

    if (subjectError || !subjectRow || subjectRow[ownerCol] !== user.id) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'subject_access_denied' }) };
    }

    const storagePath = `${payload.subjectType}/${subjectId}/${payload.docKind}/${randomUUID()}.${validation.extension}`;
    const { data: signed, error: signError } = await admin.storage
      .from(validation.bucketId)
      .createSignedUploadUrl(storagePath);

    if (signError || !signed?.signedUrl) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'signed_upload_failed' }) };
    }

    const { data: docRecord, error: docError } = await admin
      .from('deliapp_documents')
      .insert([{
        owner_id: user.id,
        subject_type: payload.subjectType,
        subject_id: subjectId,
        doc_kind: payload.docKind,
        bucket_id: validation.bucketId,
        storage_path: storagePath,
        original_filename: sanitizeFilename(payload.originalFilename),
        mime_type: payload.mimeType,
        byte_size: validation.size,
        status: 'uploaded'
      }])
      .select('id, bucket_id, storage_path, doc_kind, status')
      .single();

    if (docError) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'document_metadata_failed' }) };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        document: docRecord,
        signedUrl: signed.signedUrl,
        token: signed.token,
        path: signed.path
      })
    };
  }

  if (payload.action === 'sign-read') {
    const documentId = String(payload.documentId || '');
    if (!/^[a-f0-9-]{36}$/i.test(documentId)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid_document_id' }) };
    }

    const { data: docRow, error: docError } = await admin
      .from('deliapp_documents')
      .select('*')
      .eq('id', documentId)
      .maybeSingle();

    if (docError || !docRow) {
      return { statusCode: 404, headers, body: JSON.stringify({ error: 'document_not_found' }) };
    }

    let isAllowed = docRow.owner_id === user.id;
    if (!isAllowed) {
      const { data: adminUser } = await admin
        .from('admin_users')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();
      isAllowed = Boolean(adminUser);
    }

    if (!isAllowed) {
      return { statusCode: 403, headers, body: JSON.stringify({ error: 'document_access_denied' }) };
    }

    const { data: signedRead, error: readError } = await admin.storage
      .from(docRow.bucket_id)
      .createSignedUrl(docRow.storage_path, 300);

    if (readError || !signedRead?.signedUrl) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'signed_read_failed' }) };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        signedUrl: signedRead.signedUrl,
        expiresInSeconds: 300,
        document: {
          id: docRow.id,
          doc_kind: docRow.doc_kind,
          mime_type: docRow.mime_type,
          status: docRow.status
        }
      })
    };
  }

  return { statusCode: 400, headers, body: JSON.stringify({ error: 'unsupported_action' }) };
};
