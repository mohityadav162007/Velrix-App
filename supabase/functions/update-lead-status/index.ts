// Supabase Edge Function: update-lead-status
// Validates role, updates lead status, triggers commission on "Closed"

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Get user JWT from header
    const authHeader = req.headers.get('Authorization')!;
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the user
    const { data: { user }, error: authError } = await createClient(
      supabaseUrl,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    ).auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch user role
    const { data: userData, error: userError } = await supabaseClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (userError || !userData) {
      return new Response(JSON.stringify({ error: 'User not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Only closers and founders can update lead status
    if (!['closer', 'founder'].includes(userData.role)) {
      return new Response(JSON.stringify({ error: 'Forbidden: insufficient role' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { lead_id, status } = await req.json();

    // Validate input
    const validStatuses = ['Contacted', 'Follow-up', 'Closed', 'Lost'];
    if (!lead_id || !status || !validStatuses.includes(status)) {
      return new Response(JSON.stringify({ error: 'Invalid lead_id or status' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch current lead
    const { data: lead, error: leadError } = await supabaseClient
      .from('leads')
      .select('*')
      .eq('id', lead_id)
      .single();

    if (leadError || !lead) {
      return new Response(JSON.stringify({ error: 'Lead not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Closers can only update their own assigned leads
    if (userData.role === 'closer' && lead.assigned_to !== user.id) {
      return new Response(JSON.stringify({ error: 'Not your assigned lead' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Block same-status updates
    if (lead.status === status) {
      return new Response(JSON.stringify({ error: 'Status is already ' + status }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Update lead status
    const { error: updateError } = await supabaseClient
      .from('leads')
      .update({ status })
      .eq('id', lead_id);

    if (updateError) {
      return new Response(JSON.stringify({ error: 'Failed to update lead' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Commission calculation: triggered when status becomes "Closed"
    if (status === 'Closed' && lead.deal_value && lead.deal_value > 0) {
      const closerAmount = lead.deal_value * 0.40; // 40% for closer
      const socialAmount = lead.source ? lead.deal_value * 0.10 : 0; // 10% for social if exists

      await supabaseClient.from('earnings').insert({
        lead_id: lead_id,
        closer_id: lead.assigned_to,
        social_id: lead.source || null,
        deal_value: lead.deal_value,
        closer_amount: closerAmount,
        social_amount: socialAmount,
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
