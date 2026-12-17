import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@app/db';
import { BOOKING_EVENT_TYPE_PUBLIC_SELECT } from '@/src/features/booking-flow';
import {
  filterEventTypesForServiceProvider,
  filterEventTypesOwnedByServiceProvider,
} from '@/src/utils/bookingFormUtils';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const workspaceSlug = searchParams.get('workspace_slug');
    const workspaceId = searchParams.get('workspace_id');
    const serviceProviderId = searchParams.get('service_provider_id')?.trim() || null;
    const ownedOnly = searchParams.get('owned_only') === '1';
    const slugParam = searchParams.get('slug');

    if (!workspaceSlug && !workspaceId) {
      return NextResponse.json(
        { error: 'Workspace slug or ID is required' },
        { status: 400 }
      );
    }

    const supabase = createSupabaseServerClient();
    let workspaceIdResolved: string | null = null;

    // Resolve workspace ID from slug if needed
    if (workspaceSlug && !workspaceId) {
      const { data: workspace } = await supabase
        .from('workspaces')
        .select('id')
        .eq('slug', workspaceSlug)
        .single();

      if (!workspace) {
        return NextResponse.json(
          { error: 'Workspace not found' },
          { status: 404 }
        );
      }

      workspaceIdResolved = workspace.id;
    } else if (workspaceId) {
      workspaceIdResolved = workspaceId;
    }

    if (!workspaceIdResolved) {
      return NextResponse.json(
        { error: 'Workspace not found' },
        { status: 404 }
      );
    }

    const slug =
      typeof slugParam === 'string' && slugParam.trim() !== ''
        ? decodeURIComponent(slugParam.trim())
        : null;

    if (slug) {
      const { data: row, error: slugError } = await supabase
        .from('event_types')
        .select(BOOKING_EVENT_TYPE_PUBLIC_SELECT)
        .eq('workspace_id', workspaceIdResolved)
        .eq('slug', slug)
        .eq('status', 'active')
        .maybeSingle();

      if (slugError) {
        console.error('Error fetching event type by slug:', slugError);
        return NextResponse.json(
          { error: slugError.message },
          { status: 500 }
        );
      }

      if (!row) {
        return NextResponse.json(
          { error: 'Event type not found' },
          { status: 404 }
        );
      }

      if (serviceProviderId) {
        const scoped = ownedOnly
          ? filterEventTypesOwnedByServiceProvider([row], serviceProviderId)
          : filterEventTypesForServiceProvider([row], serviceProviderId);
        if (scoped.length === 0) {
          return NextResponse.json(
            { error: 'Event type not found' },
            { status: 404 }
          );
        }
      }

      return NextResponse.json({ data: [row] });
    }

    const { data, error } = await supabase
      .from('event_types')
      .select(BOOKING_EVENT_TYPE_PUBLIC_SELECT)
      .eq('workspace_id', workspaceIdResolved)
      .eq('is_public', true)
      .eq('status', 'active')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching event types:', error);
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    const rows = data || [];
    return NextResponse.json({
      data: ownedOnly
        ? filterEventTypesOwnedByServiceProvider(rows, serviceProviderId)
        : filterEventTypesForServiceProvider(rows, serviceProviderId),
    });
  } catch (err: unknown) {
    const error = err as Error;
    console.error('Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Server error' },
      { status: 500 }
    );
  }
}
