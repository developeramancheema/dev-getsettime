import type { SupabaseClient } from '@supabase/supabase-js';

export type customer_booking_rules = {
  allow_customer_reschedule: boolean;
  allow_customer_cancellation: boolean;
};

export function resolve_customer_booking_rules(
  general: Record<string, unknown> | null | undefined
): customer_booking_rules {
  return {
    allow_customer_reschedule: general?.allow_customer_reschedule !== false,
    allow_customer_cancellation: general?.allow_customer_cancellation !== false,
  };
}

export type event_type_customer_actions = {
  allow_reschedule: boolean;
  allow_cancellation: boolean;
};

/** Missing event-type flags stay allowed. An explicit false blocks the public link. */
export function event_type_customer_actions_from_row(
  event_type: {
    allow_reschedule?: boolean | null;
    allow_cancellation?: boolean | null;
  } | null | undefined
): event_type_customer_actions {
  return {
    allow_reschedule: event_type?.allow_reschedule !== false,
    allow_cancellation: event_type?.allow_cancellation !== false,
  };
}

export async function load_event_type_customer_actions(
  supabase: SupabaseClient,
  eventTypeId: string | number | null | undefined
): Promise<event_type_customer_actions> {
  if (eventTypeId == null || String(eventTypeId).trim() === '') {
    return { allow_reschedule: true, allow_cancellation: true };
  }

  const { data } = await supabase
    .from('event_types')
    .select('allow_reschedule, allow_cancellation')
    .eq('id', eventTypeId)
    .maybeSingle();

  return event_type_customer_actions_from_row(data);
}

export async function load_customer_booking_rules_for_workspace(
  supabase: SupabaseClient,
  workspaceId: string | number
): Promise<customer_booking_rules> {
  const { data } = await supabase
    .from('configurations')
    .select('settings')
    .eq('workspace_id', workspaceId)
    .single();

  const settings = (data?.settings ?? {}) as Record<string, unknown>;
  const general =
    settings.general && typeof settings.general === 'object'
      ? (settings.general as Record<string, unknown>)
      : {};

  return resolve_customer_booking_rules(general);
}
