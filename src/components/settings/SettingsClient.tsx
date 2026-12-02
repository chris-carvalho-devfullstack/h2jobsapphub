'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeft,
  BriefcaseBusiness,
  Check,
  FileText,
  Home,
  Info,
  Loader2,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Type,
  UserRound,
  X,
} from 'lucide-react';
import {
  useDisplayPreferences,
  type DisplayFontScale,
} from '@/components/providers/DisplayPreferencesProvider';

interface SettingsClientProps {
  userEmail: string;
}

const FONT_OPTIONS: Array<{
  value: DisplayFontScale;
  title: string;
  description: string;
  sample: string;
}> = [
  {
    value: 'standard',
    title: 'Padrão',
    description: 'Leitura confortável para a maioria das telas.',
    sample: 'Texto de exemplo para leitura.',
  },
  {
    value: 'large',
    title: 'Grande',
    description: 'Aumenta textos, informações e controles da plataforma.',
    sample: 'Texto com leitura ampliada.',
  },
  {
    value: 'extra-large',
    title: 'Extra grande',
    description: 'Prioriza a legibilidade, com maior ocupação de espaço.',
    sample: 'Texto em tamanho extra grande.',
  },
];

function getInitials(email: string): string {
  const name = email.split('@')[0] ?? '';
  const parts = name.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'H2';
}

export function SettingsClient({ userEmail }: SettingsClientProps) {
  const {
    fontScale,
    setFontScale,
    isLoading,
    saveStatus,
    errorMessage,
  } = useDisplayPreferences();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isSaving = saveStatus === 'saving';
  const isBusy = isLoading || isSaving;

  const navItems: Array<{
    label: string;
    href: string;
    icon: LucideIcon;
    disabled?: boolean;
    active?: boolean;
  }> = [
    { label: 'H2 Jobs Hub', href: '/', icon: Home },
    { label: 'Job Intelligence', href: '/#job-intelligence', icon: Search },
    { label: 'Candidate Center', href: '/perfil', icon: UserRound },
    { label: 'Career Documents', href: '/#career-documents', icon: FileText, disabled: true },
    { label: 'Visa Intelligence', href: '/#visa-intelligence', icon: ShieldCheck, disabled: true },
    { label: 'Application Center', href: '/#application-center', icon: BriefcaseBusiness },
    { label: 'Configurações', href: '/configuracoes', icon: Settings, active: true },
  ];

  function handleFontScaleChange(scale: DisplayFontScale) {
    void setFontScale(scale).catch(() => {
      // O provider apresenta o erro na própria tela e restaura a opção anterior.
    });
  }

  function renderSidebar(isMobile = false) {
    const collapsed = !isMobile && sidebarCollapsed;

    return (
      <aside
        className={`h2-sidebar ${collapsed ? 'is-collapsed' : ''} ${
          isMobile ? 'is-mobile-drawer' : 'is-desktop-sidebar'
        } ${isMobile && mobileMenuOpen ? 'is-mobile-open' : ''}`}
        aria-label="Navegação principal"
      >
        <div className="h2-sidebar-top">
          <div className="h2-sidebar-brand-row">
            <Link
              href="/"
              className="h2-sidebar-brand"
              aria-label="H2 Jobs Hub - início"
              onClick={() => setMobileMenuOpen(false)}
            >
              <span className="h2-sidebar-brand-mark">
                <BriefcaseBusiness size={19} strokeWidth={2.1} />
              </span>
              <span className="h2-sidebar-brand-copy">
                <strong>H2 Jobs Hub</strong>
                <small>DOL H-2A &amp; H-2B</small>
              </span>
            </Link>

            {isMobile ? (
              <button
                type="button"
                className="h2-sidebar-close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu"
              >
                <X size={19} />
              </button>
            ) : (
              <button
                type="button"
                className="h2-sidebar-collapse"
                onClick={() => setSidebarCollapsed((value) => !value)}
                aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
                title={collapsed ? 'Expandir menu' : 'Recolher menu'}
              >
                {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
              </button>
            )}
          </div>

          <div className="h2-sidebar-section-label">WORKSPACE</div>
          <nav className="h2-sidebar-nav">
            {navItems.map((item) => {
              const Icon = item.icon;
              const content = (
                <>
                  <span className="h2-sidebar-nav-main">
                    <Icon size={18} strokeWidth={1.9} />
                    <span className="h2-sidebar-nav-label">{item.label}</span>
                  </span>
                  {item.disabled && <span className="h2-sidebar-soon">Em breve</span>}
                </>
              );

              if (item.disabled) {
                return (
                  <div
                    key={item.label}
                    className="h2-sidebar-nav-item is-disabled"
                    aria-disabled="true"
                  >
                    {content}
                  </div>
                );
              }

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`h2-sidebar-nav-item ${item.active ? 'is-active' : ''}`}
                  onClick={() => setMobileMenuOpen(false)}
                  title={collapsed ? item.label : undefined}
                >
                  {content}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="h2-sidebar-bottom">
          <div className="h2-ai-status">
            <span className="h2-ai-status-dot" />
            <span className="h2-ai-status-label">GEMINI AI ENGINE</span>
          </div>
          <p className="h2-sidebar-ai-copy">
            Preferências de leitura e acessibilidade da área do candidato.
          </p>
          <div className="h2-sidebar-version">
            H2 JOBS HUB <span>·</span> WORKSPACE
          </div>
        </div>
      </aside>
    );
  }

  let preferenceStatusMessage = 'A preferência está sincronizada com sua conta.';
  if (isLoading) {
    preferenceStatusMessage = 'Carregando preferência salva na sua conta...';
  } else if (isSaving) {
    preferenceStatusMessage = 'Salvando preferência na sua conta...';
  } else if (saveStatus === 'saved') {
    preferenceStatusMessage = 'Preferência salva na sua conta e sincronizada.';
  } else if (saveStatus === 'error') {
    preferenceStatusMessage = 'Não foi possível sincronizar sua preferência.';
  }

  return (
    <div className={`h2-app-shell ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}>
      {renderSidebar(false)}

      {mobileMenuOpen && (
        <button
          type="button"
          className="h2-mobile-backdrop"
          aria-label="Fechar menu de navegação"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      {renderSidebar(true)}

      <div className="h2-workspace">
        <header className="h2-topbar">
          <div className="h2-topbar-left">
            <button
              type="button"
              className="h2-mobile-menu-button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
            >
              <Menu size={21} />
            </button>
            <div className="h2-topbar-heading">
              <span className="h2-topbar-kicker">PREFERÊNCIAS DA PLATAFORMA</span>
              <h1>Configurações</h1>
              <p>Personalize a leitura e a apresentação das informações.</p>
            </div>
          </div>

          <div className="h2-topbar-actions">
            <Link href="/" className="h2-detail-back-link">
              <ArrowLeft size={15} /> Voltar ao painel
            </Link>
            <div className="h2-account-identity" title={userEmail}>
              <span className="h2-account-avatar">{getInitials(userEmail)}</span>
              <span className="h2-account-copy">
                <strong>{userEmail}</strong>
                <small>Área do candidato</small>
              </span>
            </div>
          </div>
        </header>

        <main className="h2-settings-main">
          <div className="h2-settings-intro">
            <span className="h2-settings-eyebrow">ACCESSIBILITY &amp; DISPLAY</span>
            <h2>Leitura do H2 Jobs Hub</h2>
            <p>
              Ajuste o tamanho dos textos para tornar vagas, requisitos, remuneração,
              documentos e informações de candidatura mais confortáveis de ler. A
              preferência fica vinculada à sua conta e acompanha você em outros
              navegadores e dispositivos.
            </p>
          </div>

          <section className="h2-settings-panel" aria-labelledby="font-size-heading">
            <div className="h2-settings-panel-heading">
              <span className="h2-settings-panel-icon"><Type size={21} /></span>
              <div>
                <h3 id="font-size-heading">Tamanho da fonte</h3>
                <p>
                  Escolha o tamanho que melhor atende à sua leitura. A mudança é
                  aplicada imediatamente e salva na sua conta.
                </p>
              </div>
            </div>

            <div
              className="h2-settings-options"
              role="radiogroup"
              aria-label="Tamanho da fonte"
              aria-busy={isBusy}
            >
              {FONT_OPTIONS.map((option) => {
                const selected = fontScale === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={isBusy}
                    className={`h2-settings-option ${selected ? 'is-selected' : ''}`}
                    onClick={() => handleFontScaleChange(option.value)}
                  >
                    <span className="h2-settings-option-top">
                      <span className="h2-settings-option-title">{option.title}</span>
                      {selected && (
                        <span className="h2-settings-selected-mark">
                          <Check size={14} /> Selecionado
                        </span>
                      )}
                    </span>
                    <span className="h2-settings-option-description">
                      {option.description}
                    </span>
                    <span className="h2-settings-preview">
                      <strong
                        style={{
                          fontSize:
                            option.value === 'standard'
                              ? '17px'
                              : option.value === 'large'
                                ? '20px'
                                : '23px',
                        }}
                      >
                        Aa
                      </strong>
                      <span
                        style={{
                          fontSize:
                            option.value === 'standard'
                              ? '12px'
                              : option.value === 'large'
                                ? '14px'
                                : '16px',
                        }}
                      >
                        {option.sample}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="h2-settings-note">
              <Info size={17} />
              <span>
                Esta preferência é armazenada na sua conta H2 Jobs Hub. Ao entrar
                com a mesma conta em outro dispositivo, o tamanho escolhido será
                recuperado automaticamente. Em tamanhos maiores, alguns blocos
                podem ocupar mais altura e exigir rolagem adicional.
              </span>
            </div>

            <button
              type="button"
              className="h2-settings-reset"
              onClick={() => handleFontScaleChange('standard')}
              disabled={isBusy || fontScale === 'standard'}
            >
              Restaurar tamanho padrão
            </button>

            <p className="h2-settings-status" role="status" aria-live="polite">
              {isBusy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {preferenceStatusMessage}
            </p>

            {saveStatus === 'error' && errorMessage && (
              <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
                {errorMessage}
                {' '}Confirme se a migration `user_preferences` já foi executada no Supabase.
              </p>
            )}
          </section>

          <section className="h2-settings-panel">
            <div className="h2-settings-panel-heading">
              <span className="h2-settings-panel-icon"><Settings size={21} /></span>
              <div>
                <h3>Preferência atual</h3>
                <p className="h2-settings-status">
                  <Check size={14} /> Configuração aplicada à plataforma
                </p>
              </div>
            </div>
            <p className="h2-settings-option-description">
              {FONT_OPTIONS.find((option) => option.value === fontScale)?.title ?? 'Padrão'}
              {' — '}a alteração não modifica seus dados, candidaturas ou documentos.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
