import { supabase } from '../config/supabase';
import { Earning } from '../types';

export const earningsService = {
  /**
   * Fetch earnings for the current user (filtered)
   */
  async fetchEarnings(userId?: string, userRole?: string): Promise<Earning[]> {
    let query = supabase
      .from('earnings')
      .select('*')
      .order('created_at', { ascending: false });

    if (userRole === 'closer' && userId) {
      query = query.eq('closer_id', userId);
    } else if (userRole === 'social' && userId) {
      query = query.eq('social_id', userId);
    }

    const { data, error } = await query;

    if (error) throw error;
    return (data || []) as Earning[];
  },
};
