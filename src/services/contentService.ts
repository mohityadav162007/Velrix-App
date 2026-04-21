import { supabase } from '../config/supabase';
import { ContentItem } from '../types';

export const contentService = {
  /**
   * Fetch all content
   */
  async fetchContent(): Promise<ContentItem[]> {
    const { data, error } = await supabase
      .from('content')
      .select('*')
      .order('category', { ascending: true });

    if (error) throw error;
    return (data || []) as ContentItem[];
  },

  /**
   * Fetch content by category
   */
  async fetchContentByCategory(category: string): Promise<ContentItem[]> {
    const { data, error } = await supabase
      .from('content')
      .select('*')
      .eq('category', category);

    if (error) throw error;
    return (data || []) as ContentItem[];
  },
};
