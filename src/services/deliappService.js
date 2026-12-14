import { supabase } from '../lib/supabase';
import { createBusiness } from './businessService';

const STORAGE_FN = '/.netlify/functions/deliapp-storage';

async function getAccessToken() {
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || null;
}

export async function fetchUserGeobookerBusinesses(userId) {
  if (!userId) return [];
  const { data, error } = await supabase
    .from('businesses')
    .select('id, name, category, subcategory, address, phone, whatsapp, status')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function fetchMyMerchantProfile(userId) {
  if (!userId) return { merchant: null, menuItems: [], documents: [], schemaReady: true };
  const { data: merchant, error } = await supabase
    .from('deliapp_merchants')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01' || `${error.message || ''}`.includes('does not exist')) {
      return { merchant: null, menuItems: [], documents: [], schemaReady: false };
    }
    throw error;
  }

  if (!merchant) {
    return { merchant: null, menuItems: [], documents: [], schemaReady: true };
  }

  const [{ data: menuItems }, { data: documents }] = await Promise.all([
    supabase
      .from('deliapp_menu_items')
      .select('*')
      .eq('merchant_id', merchant.id)
      .order('sort_order', { ascending: true }),
    supabase
      .from('deliapp_documents')
      .select('id, doc_kind, bucket_id, original_filename, mime_type, byte_size, status, review_notes, created_at')
      .eq('subject_type', 'merchant')
      .eq('subject_id', merchant.id)
      .order('created_at', { ascending: false })
  ]);

  return {
    merchant,
    menuItems: menuItems || [],
    documents: documents || [],
    schemaReady: true
  };
}

export async function saveMerchantApplication({ user, form, menuItems = [], submitForReview = true }) {
  if (!user?.id) throw new Error('Inicia sesión en Geobooker para guardar tu expediente.');

  let resolvedBusinessId = form.businessId || null;

  // 2ª entrada nativa a Geobooker: si el negocio pide aparecer en el mapa principal y no eligió ficha previa
  if (!resolvedBusinessId && form.syncToGeobookerMap && !form.isPrivateKitchen) {
    const createdBiz = await createBusiness(
      {
        business_name: form.branchName.trim(),
        manager_name: form.contactName.trim(),
        description: `Negocio registrado vía DeliApp by GeoBooker (${form.cuisineType || 'Restaurante'}) · ${form.city || 'México'}.`,
        category: 'alimentos',
        subcategory: form.cuisineType || 'Restaurante',
        tags: ['deliapp', 'delivery-local'],
        address: `${form.operationalAddress?.trim() || ''}, ${form.city || ''}`.replace(/^,\s*|,\s*$/g, ''),
        latitude: Number(form.latitude) || 0,
        longitude: Number(form.longitude) || 0,
        phone: form.contactPhone.trim(),
        whatsapp: form.contactPhone.trim()
      },
      user
    );
    if (createdBiz?.id) {
      resolvedBusinessId = createdBiz.id;
    }
  }

  const payload = {
    owner_id: user.id,
    business_id: resolvedBusinessId,
    legal_entity_type: form.legalEntityType || 'persona_fisica',
    legal_name: form.legalName?.trim() || null,
    tax_id_rfc: form.taxIdRfc?.trim()?.toUpperCase() || null,
    payout_clabe_last4: form.payoutClabeLast4 ? String(form.payoutClabeLast4).replace(/\D/g, '').slice(-4) || null : null,
    contact_name: form.contactName.trim(),
    contact_email: form.contactEmail.trim(),
    contact_phone: form.contactPhone.trim(),
    branch_name: form.branchName.trim(),
    cuisine_type: form.cuisineType || 'Restaurante',
    city: form.city || 'Coacalco de Berriozábal',
    operational_address: form.operationalAddress?.trim() || null,
    is_private_kitchen: Boolean(form.isPrivateKitchen),
    prep_time_minutes: Number(form.prepTimeMinutes) || 25,
    delivery_radius_km: Number(form.deliveryRadiusKm) || 5.0,
    privacy_accepted_at: form.privacyAccepted ? new Date().toISOString() : null,
    status: submitForReview ? 'pending_review' : 'draft'
  };

  let savedMerchant;
  if (form.id) {
    const { data, error } = await supabase
      .from('deliapp_merchants')
      .update(payload)
      .eq('id', form.id)
      .eq('owner_id', user.id)
      .select('*')
      .single();
    if (error) throw error;
    savedMerchant = data;
  } else {
    const { data, error } = await supabase
      .from('deliapp_merchants')
      .insert([payload])
      .select('*')
      .single();
    if (error) throw error;
    savedMerchant = data;
  }

  if (Array.isArray(menuItems) && menuItems.length > 0 && savedMerchant?.id) {
    const validItems = menuItems
      .filter((item) => item.name?.trim() && Number(item.priceMxn) > 0)
      .map((item, idx) => ({
        merchant_id: savedMerchant.id,
        owner_id: user.id,
        name: item.name.trim(),
        description: item.description?.trim() || null,
        price_cents: Math.round(Number(item.priceMxn) * 100),
        category: item.category?.trim() || 'Platillos',
        sort_order: idx
      }));

    if (validItems.length > 0) {
      await supabase.from('deliapp_menu_items').delete().eq('merchant_id', savedMerchant.id).eq('owner_id', user.id);
      const { error: menuError } = await supabase.from('deliapp_menu_items').insert(validItems);
      if (menuError) throw menuError;
    }
  }

  return savedMerchant;
}

export async function updateMerchantOperationalFlags({ merchantId, userId, field, value }) {
  if (!['kitchen_open', 'show_public_pin'].includes(field)) {
    throw new Error('Campo operativo no permitido.');
  }
  const { data, error } = await supabase
    .from('deliapp_merchants')
    .update({ [field]: Boolean(value) })
    .eq('id', merchantId)
    .eq('owner_id', userId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function fetchMyCourierProfile(userId) {
  if (!userId) return { courier: null, documents: [], schemaReady: true };
  const { data: courier, error } = await supabase
    .from('deliapp_couriers')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01' || `${error.message || ''}`.includes('does not exist')) {
      return { courier: null, documents: [], schemaReady: false };
    }
    throw error;
  }

  if (!courier) return { courier: null, documents: [], schemaReady: true };

  const { data: documents } = await supabase
    .from('deliapp_documents')
    .select('id, doc_kind, bucket_id, original_filename, mime_type, byte_size, status, review_notes, created_at')
    .eq('subject_type', 'courier')
    .eq('subject_id', courier.id)
    .order('created_at', { ascending: false });

  return { courier, documents: documents || [], schemaReady: true };
}

export async function saveCourierApplication({ user, form, submitForReview = true }) {
  if (!user?.id) throw new Error('Inicia sesión en Geobooker para guardar tu solicitud de repartidor.');

  const motor = ['Motocicleta', 'Automóvil'].includes(form.vehicle);
  const payload = {
    user_id: user.id,
    city: form.city || 'Coacalco de Berriozábal',
    preferred_zone: form.preferredZone || null,
    phone: String(form.phone || '').replace(/\D/g, '').slice(-10),
    full_legal_name: form.fullLegalName.trim(),
    vehicle_type: form.vehicle,
    vehicle_brand_model: form.brandModel.trim(),
    plate_number: motor ? form.plates.trim().toUpperCase() : null,
    license_expiry: motor && form.licenseExpiry ? form.licenseExpiry : null,
    identity_doc_type: form.identity || 'INE',
    has_thermal_bag: Boolean(form.hasThermalBag),
    emergency_contact_name: form.emergencyContactName?.trim() || null,
    emergency_contact_phone: form.emergencyContactPhone?.trim() || null,
    payout_clabe_last4: form.payoutClabeLast4 ? String(form.payoutClabeLast4).replace(/\D/g, '').slice(-4) || null : null,
    privacy_accepted_at: new Date().toISOString(),
    status: submitForReview ? 'pending_review' : 'draft'
  };

  if (form.id) {
    const { data, error } = await supabase
      .from('deliapp_couriers')
      .update(payload)
      .eq('id', form.id)
      .eq('user_id', user.id)
      .select('*')
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from('deliapp_couriers')
    .insert([payload])
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateCourierAvailability({ courierId, userId, online }) {
  const { data, error } = await supabase
    .from('deliapp_couriers')
    .update({ is_available: Boolean(online) })
    .eq('id', courierId)
    .eq('user_id', userId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function uploadDeliAppDocument({ subjectType, subjectId, docKind, file }) {
  const token = await getAccessToken();
  if (!token) throw new Error('Sesión requerida para subir documentos.');

  const signRes = await fetch(STORAGE_FN, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      action: 'sign-upload',
      subjectType,
      subjectId,
      docKind,
      mimeType: file.type,
      byteSize: file.size,
      originalFilename: file.name
    })
  });

  const signPayload = await signRes.json().catch(() => ({}));
  if (!signRes.ok || !signPayload.signedUrl) {
    throw new Error(signPayload.error || 'No se pudo autorizar la carga del archivo.');
  }

  const uploadRes = await fetch(signPayload.signedUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': file.type
    },
    body: file
  });

  if (!uploadRes.ok) {
    throw new Error('Falló la transferencia del archivo al almacenamiento privado.');
  }

  return signPayload.document;
}

export async function getSignedDeliAppDocumentUrl(documentId) {
  const token = await getAccessToken();
  if (!token) throw new Error('Sesión requerida.');

  const res = await fetch(STORAGE_FN, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      action: 'sign-read',
      documentId
    })
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || !payload.signedUrl) {
    throw new Error(payload.error || 'No se pudo generar el enlace temporal de lectura.');
  }
  return payload.signedUrl;
}

export async function upsertPayoutAccount({
  userId,
  subjectType,
  subjectId,
  holderFullName,
  bankName,
  clabeNumber,
  rfc = null,
  taxRegime = 'plataformas_tecnologicas'
}) {
  const cleanClabe = String(clabeNumber || '').replace(/\D/g, '');
  if (!userId || !subjectId || cleanClabe.length !== 18) return { skipped: true };

  const { data, error } = await supabase
    .from('deliapp_payout_accounts')
    .upsert(
      [
        {
          subject_type: subjectType,
          subject_id: subjectId,
          owner_user_id: userId,
          holder_full_name: String(holderFullName || '').trim(),
          bank_name: String(bankName || 'Pendiente').trim(),
          clabe_number: cleanClabe,
          rfc: rfc ? String(rfc).trim().toUpperCase() : null,
          tax_regime: rfc ? taxRegime : 'sin_rfc_registrado'
        }
      ],
      { onConflict: 'subject_type,subject_id' }
    )
    .select('id, clabe_last4, has_valid_rfc, verification_status')
    .single();

  if (error) {
    if (error.code === '42P01' || `${error.message || ''}`.includes('does not exist')) {
      return { schemaMissing: true };
    }
    throw error;
  }
  return { account: data };
}

export async function fetchMonthlyAccountingCut(year, month) {
  const [{ data: summary, error: sumErr }, { data: thresholds, error: thrErr }] = await Promise.all([
    supabase.rpc('admin_get_monthly_accounting_cut', { p_year: year, p_month: month }),
    supabase.rpc('admin_get_courier_lft_thresholds', { p_year: year, p_month: month })
  ]);

  const err = sumErr || thrErr;
  if (err) {
    if (err.code === '42883' || err.code === '42P01' || `${err.message || ''}`.includes('does not exist') || `${err.message || ''}`.includes('Could not find')) {
      return { schemaMissing: true, summary: null, thresholds: [] };
    }
    throw err;
  }

  return {
    schemaMissing: false,
    summary: summary || null,
    thresholds: Array.isArray(thresholds) ? thresholds : []
  };
}

// --- Phase 3: Real Pilot Order Operations (No Stripe required) ---

export async function fetchPublicDeliAppCatalog() {
  const { data: merchants, error } = await supabase
    .from('deliapp_public_merchants')
    .select('*')
    .order('kitchen_open', { ascending: false });

  if (error) {
    if (error.code === '42P01' || `${error.message || ''}`.includes('does not exist')) {
      return { schemaReady: false, merchants: [] };
    }
    throw error;
  }

  const list = merchants || [];
  if (list.length === 0) return { schemaReady: true, merchants: [] };

  const { data: items } = await supabase
    .from('deliapp_menu_items')
    .select('id, merchant_id, name, description, price_cents, category, sort_order')
    .eq('is_available', true)
    .in('merchant_id', list.map((m) => m.id))
    .order('sort_order', { ascending: true });

  const byMerchant = {};
  (items || []).forEach((it) => {
    byMerchant[it.merchant_id] = byMerchant[it.merchant_id] || [];
    byMerchant[it.merchant_id].push(it);
  });

  return {
    schemaReady: true,
    merchants: list.map((m) => ({ ...m, items: byMerchant[m.id] || [] }))
  };
}

export async function createPilotOrder({
  merchantId,
  items,
  fulfillmentMode = 'delivery',
  paymentMethod = 'cash',
  tipCents = 0,
  deliveryAddress = '',
  deliveryNotes = '',
  distanceKm = 2,
  cashChangeForCents = null
}) {
  const { data, error } = await supabase.rpc('deliapp_create_pilot_order', {
    p_merchant_id: merchantId,
    p_items: items,
    p_fulfillment_mode: fulfillmentMode,
    p_payment_method: paymentMethod,
    p_tip_cents: Math.max(0, Math.round(Number(tipCents || 0))),
    p_delivery_address: deliveryAddress || null,
    p_delivery_notes: deliveryNotes || null,
    p_distance_km: Number(distanceKm || 2),
    p_cash_change_for_cents: cashChangeForCents ? Math.round(Number(cashChangeForCents)) : null
  });
  if (error) throw error;
  return data;
}

export async function fetchMyCustomerOrders(userId) {
  if (!userId) return [];
  const { data, error } = await supabase
    .from('deliapp_orders')
    .select(
      'id, order_code, merchant_id, fulfillment_mode, payment_method, status, food_subtotal_cents, delivery_fee_cents, service_fee_cents, tip_cents, customer_total_cents, items_json, delivery_address, delivery_pin_code, created_at, delivered_at'
    )
    .eq('customer_user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) return [];
  const list = data || [];
  if (list.length === 0) return [];

  // Read isolated customer delivery PIN from deliapp_order_secrets when hardening migration is applied
  const { data: secrets } = await supabase
    .from('deliapp_order_secrets')
    .select('order_id, delivery_pin_code')
    .in('order_id', list.map((o) => o.id));

  if (Array.isArray(secrets) && secrets.length > 0) {
    const pinMap = Object.fromEntries(secrets.map((s) => [s.order_id, s.delivery_pin_code]));
    return list.map((o) => ({
      ...o,
      delivery_pin_code: pinMap[o.id] || o.delivery_pin_code || null
    }));
  }
  return list;
}

export async function fetchMerchantOrders(merchantId) {
  if (!merchantId) return [];
  const { data, error } = await supabase
    .from('deliapp_orders')
    .select(
      'id, order_code, fulfillment_mode, payment_method, status, food_subtotal_cents, merchant_commercial_fee_cents, merchant_net_payout_cents, items_json, delivery_notes, pickup_qr_code, courier_id, created_at, delivered_at'
    )
    .eq('merchant_id', merchantId)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) return [];
  return data || [];
}

export async function advanceMerchantOrder(orderId, action) {
  const { data, error } = await supabase.rpc('deliapp_merchant_advance_order', {
    p_order_id: orderId,
    p_action: action
  });
  if (error) throw error;
  return data;
}

export async function fetchMerchantMenuItems(merchantId) {
  if (!merchantId) return [];
  const { data, error } = await supabase
    .from('deliapp_menu_items')
    .select('id, name, description, price_cents, category, is_available, sort_order')
    .eq('merchant_id', merchantId)
    .order('sort_order', { ascending: true });
  if (error) return [];
  return data || [];
}

export async function toggleMerchantMenuItemAvailability({ itemId, userId, isAvailable }) {
  const { data, error } = await supabase
    .from('deliapp_menu_items')
    .update({ is_available: Boolean(isAvailable) })
    .eq('id', itemId)
    .eq('owner_id', userId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function addMerchantMenuItem({ merchantId, userId, name, priceMxn, category = 'Platillos', description = '' }) {
  const cleanName = String(name || '').trim();
  const priceCents = Math.round(Number(priceMxn || 0) * 100);
  if (!cleanName || priceCents <= 0) {
    throw new Error('Ingresa un nombre de platillo y un precio válido en MXN.');
  }
  const { data, error } = await supabase
    .from('deliapp_menu_items')
    .insert([
      {
        merchant_id: merchantId,
        owner_id: userId,
        name: cleanName,
        description: description?.trim() || null,
        price_cents: priceCents,
        category: category?.trim() || 'Platillos',
        is_available: true
      }
    ])
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function fetchCourierOperations(courierId) {
  if (!courierId) return { offers: [], myOrders: [], phase3Ready: true };

  const [offersRes, myRes] = await Promise.all([
    supabase.rpc('deliapp_courier_available_offers'),
    supabase
      .from('deliapp_orders')
      .select(
        'id, order_code, merchant_id, fulfillment_mode, payment_method, cash_custody_status, distance_km, customer_total_cents, courier_route_pay_cents, courier_wait_pay_cents, tip_cents, delivery_address, delivery_notes, cash_change_for_cents, pickup_qr_code, status, courier_cash_remittance_note, courier_cash_remitted_at, created_at, delivered_at'
      )
      .eq('courier_id', courierId)
      .order('created_at', { ascending: false })
      .limit(25)
  ]);

  if (offersRes.error && (`${offersRes.error.code}` === '42883' || `${offersRes.error.message || ''}`.includes('Could not find'))) {
    return { offers: [], myOrders: [], phase3Ready: false };
  }

  return {
    phase3Ready: true,
    offers: Array.isArray(offersRes.data) ? offersRes.data : [],
    myOrders: myRes.data || []
  };
}

export async function acceptCourierOffer(orderId) {
  const { data, error } = await supabase.rpc('deliapp_courier_accept_order', { p_order_id: orderId });
  if (error) throw error;
  return data;
}

export async function confirmCourierPickup(orderId, pickupCode = '') {
  const { data, error } = await supabase.rpc('deliapp_courier_confirm_pickup', {
    p_order_id: orderId,
    p_pickup_code: pickupCode || null
  });
  if (error) throw error;
  return data;
}

export async function completeCourierDelivery(orderId, pin) {
  const { data, error } = await supabase.rpc('deliapp_courier_complete_delivery', {
    p_order_id: orderId,
    p_pin: String(pin || '').trim()
  });
  if (error) throw error;
  return data;
}

export async function declareCourierCashRemittance(orderId, reference) {
  const { data, error } = await supabase.rpc('deliapp_courier_declare_cash_remittance', {
    p_order_id: orderId,
    p_reference: reference
  });
  if (error) throw error;
  return data;
}

export async function fetchAdminDeliAppOverview() {
  const { data, error } = await supabase.rpc('admin_get_deliapp_overview');
  if (error) {
    if (error.code === '42883' || `${error.message || ''}`.includes('Could not find') || `${error.message || ''}`.includes('does not exist')) {
      return { phase3Ready: false, overview: null };
    }
    throw error;
  }
  return { phase3Ready: true, overview: data };
}

export async function fetchAdminLiveOrders() {
  const { data, error } = await supabase
    .from('deliapp_orders')
    .select(
      'id, order_code, fulfillment_mode, payment_method, cash_custody_status, status, food_subtotal_cents, delivery_fee_cents, service_fee_cents, tip_cents, customer_total_cents, courier_route_pay_cents, merchant_commercial_fee_cents, courier_cash_remittance_note, created_at, delivered_at'
    )
    .order('created_at', { ascending: false })
    .limit(40);
  if (error) return [];
  return data || [];
}

export async function adminSettleCashCustody(orderId, newStatus, notes = '') {
  const { data, error } = await supabase.rpc('admin_settle_cash_custody', {
    p_order_id: orderId,
    p_new_status: newStatus,
    p_notes: notes || null
  });
  if (error) throw error;
  return data;
}
