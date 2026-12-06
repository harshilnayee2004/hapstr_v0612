import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { dataApi, seedIfEmpty, resetDemoStore, clearDemoStore } from '@/lib/dataApi';
import {
  setDemoMode,
  clearDemoSession,
  DEMO_SESSION_KEY,
  isDemoMode,
  getDemoPersona,
  setDemoPersona,
} from '@/lib/utils';
import { SAMPLE_AGENTS } from '@/data/sampleData';

const AuthContext = createContext(null);

/** Quick-login demo personas — bypass Base44 email/OTP; in-memory data only. */
export const DEMO_PERSONAS = {
  demo: {
    key: 'demo',
    label: 'Demo',
    user: {
      id: 'user-demo-001',
      email: 'demo@referralplatform.local',
      full_name: 'Demo Agent',
    },
    agentId: 'agent-001',
  },
  referrer: {
    key: 'referrer',
    label: 'Referrer',
    user: {
      id: 'user-demo-005',
      email: 'referrer@demo.local',
      full_name: 'Alex Referrer',
    },
    agentId: 'agent-005', // SAMPLE role: referring
  },
  receiver: {
    key: 'receiver',
    label: 'Receiver',
    user: {
      id: 'user-demo-002',
      email: 'receiver@demo.local',
      full_name: 'Jordan Receiver',
    },
    agentId: 'agent-002', // SAMPLE role: receiving
  },
  admin: {
    key: 'admin',
    label: 'Admin',
    user: {
      id: 'user-demo-admin',
      email: 'admin@referralplatform.com',
      full_name: 'Admin User',
    },
    agentId: 'agent-008', // SAMPLE role: admin
  },
};

function resolvePersonaAgent(personaKey) {
  const persona = DEMO_PERSONAS[personaKey] || DEMO_PERSONAS.demo;
  const base = SAMPLE_AGENTS.find((a) => a.id === persona.agentId) || SAMPLE_AGENTS[0];
  const roleOverride =
    persona.key === 'referrer'
      ? 'referring'
      : persona.key === 'receiver'
        ? 'receiving'
        : persona.key === 'admin'
          ? 'admin'
          : base.role;
  return {
    user: { ...persona.user },
    agent: {
      ...base,
      full_name: persona.user.full_name,
      email: persona.user.email,
      user_id: persona.user.id,
      role: roleOverride,
    },
    label: persona.label,
    key: persona.key,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [agent, setAgent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [demoPersona, setDemoPersonaState] = useState('demo');

  const applyDemoPersona = useCallback((personaKey, { fresh = false } = {}) => {
    const resolved = resolvePersonaAgent(personaKey);
    setDemoMode(true);
    setDemoPersona(resolved.key);
    try {
      sessionStorage.setItem(DEMO_SESSION_KEY, '1');
      localStorage.setItem(DEMO_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    if (fresh) resetDemoStore();
    setUser(resolved.user);
    setAgent(resolved.agent);
    setDemoPersonaState(resolved.key);
    setIsDemo(true);
    setLoading(false);
  }, []);

  const refresh = useCallback(async () => {
    try {
      if (sessionStorage.getItem(DEMO_SESSION_KEY) === '1' || localStorage.getItem(DEMO_SESSION_KEY) === '1') {
        const personaKey = getDemoPersona();
        applyDemoPersona(personaKey, { fresh: false });
        return;
      }
      const me = await base44.auth.me();
      setUser(me);
      setIsDemo(false);
      setDemoPersonaState('demo');
      if (me) {
        // Production sessions must stay on live Base44 data — never flip into demo
        // because seed/list failed. Surface empty profile / errors instead.
        try {
          await seedIfEmpty({ allowSampleAgents: false });
        } catch {
          // ignore seed errors; agent list may still load
        }
        const profile = await dataApi.getAgentByUserId(me.id);
        setAgent(profile);
      } else {
        setAgent(null);
      }
    } catch {
      setUser(null);
      setAgent(null);
      setIsDemo(false);
    } finally {
      setLoading(false);
    }
  }, [applyDemoPersona]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = async (email, password) => {
    clearDemoSession();
    clearDemoStore();
    setIsDemo(false);
    await base44.auth.loginViaEmailPassword(email, password);
    await refresh();
  };

  const loginGoogle = async () => {
    clearDemoSession();
    clearDemoStore();
    setIsDemo(false);
    await base44.auth.loginWithProvider('google');
    await refresh();
  };

  const register = async (data) => {
    clearDemoSession();
    clearDemoStore();
    setIsDemo(false);
    // Registration only creates the account + emails an OTP — user is not
    // authenticated until verifyOtp + loginViaEmailPassword succeed.
    return base44.auth.register(data);
  };

  const verifyOtp = async (email, otpCode) => {
    clearDemoSession();
    clearDemoStore();
    setIsDemo(false);
    return base44.auth.verifyOtp({ email, otpCode });
  };

  const resendOtp = async (email) => base44.auth.resendOtp(email);

  /** Bypass auth — in-memory sample data only; nothing is written to Base44. */
  const enterDemo = () => applyDemoPersona('demo', { fresh: true });

  /** Quick-login as Referrer or Receiver without email/OTP. */
  const enterDemoAs = (personaKey) => applyDemoPersona(personaKey, { fresh: true });

  /** Switch persona mid-session without wiping the in-memory demo store. */
  const switchDemoPersona = (personaKey) => applyDemoPersona(personaKey, { fresh: false });

  /**
   * Leave demo / Quick-test mode and return to production auth.
   * Clears sticky demo flags so dataApi hits live Base44 entities again.
   */
  const exitDemoToProduction = () => {
    clearDemoSession();
    clearDemoStore();
    setDemoMode(false);
    setIsDemo(false);
    setDemoPersonaState('demo');
    setUser(null);
    setAgent(null);
    setLoading(false);
  };

  const logout = async () => {
    clearDemoSession();
    clearDemoStore();
    setIsDemo(false);
    setDemoPersonaState('demo');
    try {
      await base44.auth.logout();
    } catch {
      // demo session may not have Base44 auth
    }
    setUser(null);
    setAgent(null);
  };

  const updateAgent = async (id, data) => {
    const updated = await dataApi.updateAgent(id, data);
    setAgent(updated);
    return updated;
  };

  const createAgent = async (data) => {
    const created = await dataApi.createAgent(data);
    setAgent(created);
    return created;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        agent,
        loading,
        isDemo,
        demoPersona,
        refresh,
        login,
        loginGoogle,
        register,
        verifyOtp,
        resendOtp,
        logout,
        enterDemo,
        enterDemoAs,
        switchDemoPersona,
        exitDemoToProduction,
        updateAgent,
        createAgent,
        isAdmin:
          agent?.role === 'admin' ||
          user?.email === 'hapstrca@gmail.com' ||
          user?.email === 'admin@referralplatform.com',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
