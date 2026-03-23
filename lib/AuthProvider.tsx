import React, { useEffect, useState, useCallback } from 'react';
import { AuthContext } from './auth';
import { supabase } from './supabase';
import { Profile } from '../types/database';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    return data as Profile | null;
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const profile = await fetchProfile(session.user.id);
        setUser(profile);
      }
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          const profile = await fetchProfile(session.user.id);
          setUser(profile);
        } else {
          setUser(null);
        }
        setIsLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signInWithPin = async (pin: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('pin', pin)
      .eq('is_active', true)
      .single();

    if (error || !data) throw new Error('Invalid PIN');

    // Sign in with a known dev password for PIN-based auth
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: `pin_${pin}_dev`,
    });
    if (authError) throw authError;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, signInWithPin, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
