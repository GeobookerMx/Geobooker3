import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('Phase 3 SQL migration masks private kitchens, computes prices server-side, and enforces PIN & admin guards', () => {
  const sql = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20261214200000_deliapp_phase3_pilot_operations.sql'),
    'utf8'
  );

  // Private kitchen address masking in public catalog view
  assert.ok(sql.includes('CREATE OR REPLACE VIEW public.deliapp_public_merchants'));
  assert.ok(sql.includes('WHEN m.is_private_kitchen THEN'));
  assert.ok(sql.includes("WHERE m.status = 'approved'"));

  // Server-side menu pricing lookup (no client price spoofing)
  assert.ok(sql.includes('FROM public.deliapp_menu_items'));
  assert.ok(sql.includes("IF p_payment_method NOT IN ('cash', 'transfer_pilot') THEN"));

  // Courier available offers must never select delivery_pin_code
  const offersBlock = sql.slice(
    sql.indexOf('CREATE OR REPLACE FUNCTION public.deliapp_courier_available_offers()'),
    sql.indexOf('CREATE OR REPLACE FUNCTION public.deliapp_courier_accept_order(')
  );
  assert.ok(!offersBlock.includes('delivery_pin_code'), 'deliapp_courier_available_offers must not leak delivery_pin_code');

  // Delivery completion enforces PIN verification and cash custody state
  assert.ok(sql.includes("trim(COALESCE(p_pin, '')) <> trim(COALESCE(v_order.delivery_pin_code, ''))"));
  assert.ok(sql.includes("THEN 'held_by_courier'"));

  // Admin RPCs guarded by deliapp_is_admin()
  const adminSettleBlock = sql.slice(
    sql.indexOf('CREATE OR REPLACE FUNCTION public.admin_settle_cash_custody('),
    sql.indexOf('CREATE OR REPLACE FUNCTION public.admin_get_deliapp_overview()')
  );
  const adminOverviewBlock = sql.slice(
    sql.indexOf('CREATE OR REPLACE FUNCTION public.admin_get_deliapp_overview()')
  );
  assert.ok(adminSettleBlock.includes('IF NOT public.deliapp_is_admin() THEN'));
  assert.ok(adminOverviewBlock.includes('IF NOT public.deliapp_is_admin() THEN'));
});

test('deliappService courier queries never request delivery_pin_code', () => {
  const svc = fs.readFileSync(path.join(ROOT, 'src/services/deliappService.js'), 'utf8');
  const courierOpsBlock = svc.slice(
    svc.indexOf('export async function fetchCourierOperations('),
    svc.indexOf('export async function acceptCourierOffer(')
  );
  assert.ok(!courierOpsBlock.includes('delivery_pin_code'), 'Courier client query must never select delivery_pin_code');
});

test('Security hardening migration isolates delivery PIN into deliapp_order_secrets and blocks direct customer INSERT', () => {
  const sql = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20261214210000_deliapp_security_hardening.sql'),
    'utf8'
  );
  assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS public.deliapp_order_secrets'));
  assert.ok(sql.includes('ALTER TABLE public.deliapp_order_secrets ENABLE ROW LEVEL SECURITY;'));
  assert.ok(sql.includes('CREATE POLICY deliapp_orders_insert_admin_only ON public.deliapp_orders'));
  assert.ok(sql.includes('FROM public.deliapp_order_secrets s'));
});
