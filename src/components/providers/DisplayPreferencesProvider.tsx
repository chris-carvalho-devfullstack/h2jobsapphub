'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { createSupabaseBrowser } from '@/lib/supabase/client';

export type DisplayFontScale = 'standard' | 'large' | 'extra-large';
export type DisplayPreferenceStatus =
  | 'loading'
  | 'idle'
  | 'saving'
  | 'saved'
  | 'error';

interface DisplayPreferencesContextValue {
  fontScale: DisplayFontScale;
  setFontScale: (scale: DisplayFontScale) => Promise<void>;
  isLoading: boolean;
  saveStatus: DisplayPreferenceStatus;
  errorMessage: string | null;
}

const DisplayPreferencesContext =
  createContext<DisplayPreferencesContextValue | null>(null);

function isDisplayFontScale(value: unknown): value is DisplayFontScale {
  return (
    value === 'standard' ||
    value === 'large' ||
    value === 'extra-large'
  );
}

function applyFontScale(scale: DisplayFontScale) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.fontScale = scale;
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Não foi possível salvar a preferência de leitura.';
}

export function DisplayPreferencesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [fontScale, setFontScaleState] = useState<DisplayFontScale>('standard');
  const [isLoading, setIsLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<DisplayPreferenceStatus>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowser();
    let isMounted = true;
    let requestVersion = 0;

    async function loadUserPreference(userId: string | null) {
      const currentRequest = ++requestVersion;

      if (!userId) {
        if (!isMounted || currentRequest !== requestVersion) return;
        setFontScaleState('standard');
        setErrorMessage(null);
        setSaveStatus('idle');
        setIsLoading(false);
        applyFontScale('standard');
        return;
      }

      setIsLoading(true);
      setSaveStatus('loading');
      setErrorMessage(null);

      try {
        const { data, error } = await supabase
          .from('user_preferences')
          .select('display_font_scale')
          .eq('user_id', userId)
          .maybeSingle();

        if (!isMounted || currentRequest !== requestVersion) return;

        if (error) throw error;

        const savedScale = isDisplayFontScale(data?.display_font_scale)
          ? data.display_font_scale
          : 'standard';

        setFontScaleState(savedScale);
        setErrorMessage(null);
        setSaveStatus('idle');
        applyFontScale(savedScale);
      } catch (error: unknown) {
        if (!isMounted || currentRequest !== requestVersion) return;
        console.error('[Display Preferences] Erro ao carregar preferência:', error);
        setFontScaleState('standard');
        setErrorMessage(getErrorMessage(error));
        setSaveStatus('error');
        applyFontScale('standard');
      } finally {
        if (isMounted && currentRequest === requestVersion) {
          setIsLoading(false);
        }
      }
    }

    // Carrega a preferência da sessão atual. A consulta acontece apenas no
    // navegador, depois da hidratação, e não participa da pré-renderização.
    void supabase.auth.getUser().then(({ data, error }) => {
      if (error) {
        if (isMounted) {
          console.error('[Display Preferences] Erro ao verificar sessão:', error.message);
          setErrorMessage(error.message);
          setSaveStatus('error');
          setIsLoading(false);
          applyFontScale('standard');
        }
        return;
      }

      void loadUserPreference(data.user?.id ?? null);
    });

    // Também atualiza a preferência quando o usuário entra ou sai da conta
    // sem recarregar o layout raiz.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // Adia a consulta para fora do callback interno de autenticação do Supabase.
      void Promise.resolve().then(() =>
        loadUserPreference(session?.user.id ?? null)
      );
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const setFontScale = useCallback(
    async (scale: DisplayFontScale) => {
      const previousScale = fontScale;

      // Aplica imediatamente para a interface responder sem aguardar a rede.
      setFontScaleState(scale);
      applyFontScale(scale);
      setSaveStatus('saving');
      setErrorMessage(null);

      try {
        const supabase = createSupabaseBrowser();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user) {
          throw new Error('Sua sessão expirou. Entre novamente para salvar a preferência.');
        }

        const { error } = await supabase
          .from('user_preferences')
          .upsert(
            {
              user_id: user.id,
              display_font_scale: scale,
            },
            { onConflict: 'user_id' }
          );

        if (error) throw error;

        setSaveStatus('saved');
      } catch (error: unknown) {
        console.error('[Display Preferences] Erro ao salvar preferência:', error);
        setFontScaleState(previousScale);
        applyFontScale(previousScale);
        setErrorMessage(getErrorMessage(error));
        setSaveStatus('error');
        throw error;
      }
    },
    [fontScale]
  );

  const value = useMemo(
    () => ({
      fontScale,
      setFontScale,
      isLoading,
      saveStatus,
      errorMessage,
    }),
    [fontScale, setFontScale, isLoading, saveStatus, errorMessage]
  );

  return (
    <DisplayPreferencesContext.Provider value={value}>
      {children}
    </DisplayPreferencesContext.Provider>
  );
}

export function useDisplayPreferences(): DisplayPreferencesContextValue {
  const context = useContext(DisplayPreferencesContext);

  if (!context) {
    throw new Error(
      'useDisplayPreferences deve ser utilizado dentro de DisplayPreferencesProvider.'
    );
  }

  return context;
}
