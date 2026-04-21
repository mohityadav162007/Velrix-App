import { supabase } from '../config/supabase';
import { Lead, LeadStatus, User } from '../types';

export const leadService = {
  /**
   * Fetch all closers (for assignment dropdown)
   */
  async fetchClosers(): Promise<User[]> {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('role', 'closer');

    if (error) throw error;
    return (data || []) as User[];
  },

  /**
   * Assign a lead to a closer
   */
  async assignLead(leadId: string, closerId: string): Promise<void> {
    const { error } = await supabase
      .from('leads')
      .update({
        assigned_to: closerId,
        assigned_at: new Date().toISOString(),
      })
      .eq('id', leadId);

    if (error) throw error;
  },


  /**
   * Fetch leads for the current user (role-filtered)
   */
  async fetchLeads(userId?: string, userRole?: string): Promise<Lead[]> {
    let query = supabase
      .from('leads')
      .select('*')
      .order('assigned_at', { ascending: true });

    if (userRole === 'closer' && userId) {
      query = query.eq('assigned_to', userId);
    } else if (userRole === 'social' && userId) {
      query = query.eq('source', userId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as Lead[];
  },

  /**
   * Update lead status directly via Supabase
   * Handles commission auto-calc on "Closed"
   */
  async updateLeadStatus(leadId: string, status: LeadStatus): Promise<{ success: boolean }> {
    // Update lead status
    const { error } = await supabase
      .from('leads')
      .update({ status })
      .eq('id', leadId);

    if (error) throw error;

    // Auto-calculate commission when a deal is closed
    if (status === 'Closed') {
      try {
        const { data: lead } = await supabase
          .from('leads')
          .select('*')
          .eq('id', leadId)
          .single();

        if (lead && lead.deal_value > 0) {
          const closerAmount = lead.deal_value * 0.40; // 40% closer commission
          const socialAmount = lead.source ? lead.deal_value * 0.10 : 0; // 10% social if sourced

          await supabase.from('earnings').insert({
            lead_id: leadId,
            closer_id: lead.assigned_to || null,
            social_id: lead.source || null,
            deal_value: lead.deal_value,
            closer_amount: closerAmount,
            social_amount: socialAmount,
          });
        }
      } catch (commError) {
        // Commission calc failed but status was updated — non-blocking
        console.warn('Commission calculation failed:', commError);
      }
    }

    return { success: true };
  },

  /**
   * Submit a lead (Social role only) — direct Supabase insert
   */
  async submitLead(instagramUrl: string): Promise<{ success: boolean; duplicate?: boolean }> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Not authenticated');

    // Check for duplicates
    const { data: existing } = await supabase
      .from('leads')
      .select('id')
      .eq('phone_or_instagram', instagramUrl)
      .maybeSingle();

    if (existing) {
      return { success: false, duplicate: true };
    }

    const { error } = await supabase.from('leads').insert({
      phone_or_instagram: instagramUrl,
      name: null,
      status: 'New',
      source: session.user.id,
      deal_value: 0,
      assigned_at: new Date().toISOString(),
    });

    if (error) throw error;
    return { success: true };
  },

  /**
   * Fetch a single lead by ID
   */
  async fetchLeadById(leadId: string): Promise<Lead | null> {
    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .eq('id', leadId)
      .single();

    if (error) return null;
    return data as Lead;
  },

  /**
   * Update lead notes (Closer can add notes)
   */
  async updateLeadNotes(leadId: string, notes: string): Promise<void> {
    const { error } = await supabase
      .from('leads')
      .update({ notes })
      .eq('id', leadId);

    if (error) throw error;
  },

  /**
   * Create a single lead (Founder manual add)
   */
  async createLead(lead: {
    name: string;
    phone_or_instagram?: string;
    website?: string;
    notes?: string;
    niche?: string;
    email?: string;
    deal_value?: number;
  }): Promise<Lead> {
    const { data, error } = await supabase
      .from('leads')
      .insert({
        name: lead.name || null,
        phone_or_instagram: lead.phone_or_instagram || null,
        website: lead.website || null,
        notes: lead.notes || null,
        niche: lead.niche || null,
        email: lead.email || null,
        deal_value: lead.deal_value || 0,
        status: 'New',
        assigned_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;
    return data as Lead;
  },

  /**
   * Bulk create leads (Excel import)
   */
  async bulkCreateLeads(leads: Array<{
    name: string;
    phone_or_instagram?: string;
    website?: string;
    notes?: string;
  }>): Promise<{ inserted: number; errors: number }> {
    const rows = leads.map((lead) => ({
      name: lead.name || null,
      phone_or_instagram: lead.phone_or_instagram || null,
      website: lead.website || null,
      notes: lead.notes || null,
      deal_value: 0,
      status: 'New' as const,
      assigned_at: new Date().toISOString(),
    }));

    const { data, error } = await supabase
      .from('leads')
      .insert(rows)
      .select();

    if (error) throw error;
    return { inserted: (data || []).length, errors: leads.length - (data || []).length };
  },
};
