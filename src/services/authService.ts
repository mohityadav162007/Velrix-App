import { supabase } from '../config/supabase';
import { User } from '../types';

export const authService = {
  /**
   * Login with email and password
   * Returns user profile and access token
   */
  async login(email: string, password: string): Promise<{ user: User; access_token: string }> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
    if (!data.session || !data.user) throw new Error('Login failed');

    // Fetch user profile from public.users
    let { data: profile, error: profileError } = await supabase
      .from('users')
      .select('*')
      .eq('id', data.user.id)
      .single();

    // If profile not found, try to auto-create it (fallback)
    if (profileError || !profile) {
      const { data: newProfile, error: createError } = await supabase
        .from('users')
        .insert({
          id: data.user.id,
          name: email.split('@')[0],
          email: email,
          role: 'closer', // Default role
        })
        .select()
        .single();

      if (createError) {
        throw new Error(`Profile creation failed: ${createError.message} (${createError.hint || ''})`);
      }
      profile = newProfile;
    }

    return {
      user: profile as User,
      access_token: data.session.access_token,
    };
  },

  /**
   * Logout current session
   */
  async logout(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  /**
   * Get current session (for auto-login)
   */
  async getSession() {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;
    return session;
  },

  /**
   * Restore user from existing session
   */
  async restoreUser(): Promise<{ user: User; access_token: string } | null> {
    const session = await this.getSession();
    if (!session) return null;

    let { data: profile, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', session.user.id)
      .single();

    // Fallback: Try to create if missing during restore
    if (error || !profile) {
      const { data: newProfile, error: createError } = await supabase
        .from('users')
        .insert({
          id: session.user.id,
          name: session.user.email?.split('@')[0] || 'User',
          email: session.user.email || '',
          role: 'closer',
        })
        .select()
        .single();
      
      if (createError) return null;
      profile = newProfile;
    }

    return {
      user: profile as User,
      access_token: session.access_token,
    };
  },
};
