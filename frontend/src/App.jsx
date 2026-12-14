import { useCallback, useEffect, useState } from 'react';
import {
  Menu,
  Upload,
  Sparkles,
  FileSpreadsheet,
  Send,
  PlusCircle,
  Check,
} from 'lucide-react';
import { api } from './services/api.js';
import { useLoadedFonts } from './hooks/useLoadedFonts.js';
import Sidebar, { NAV_ITEMS } from './components/Sidebar.jsx';
import DashboardView from './components/DashboardView.jsx';
import Step1UploadCertificate from './components/Step1UploadCertificate.jsx';
import Step2DemoStudio from './components/Step2DemoStudio.jsx';
import Step3SheetImport from './components/Step3SheetImport.jsx';
import Step4SendCampaign from './components/Step4SendCampaign.jsx';
import AnalyticsView from './components/AnalyticsView.jsx';
import {
  ProjectsView,
  TemplatesView,
  RecipientsView,
  SettingsView,
} from './components/WorkspaceViews.jsx';

const STUDIO_STEPS = [
  { id: 1, label: 'Upload Certificate', Icon: Upload },
  { id: 2, label: 'Design & Preview', Icon: Sparkles },
  { id: 3, label: 'Add Recipients', Icon: FileSpreadsheet },
  { id: 4, label: 'Send Emails', Icon: Send },
];

export default function App() {
  const [activeView, setActiveView] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [step, setStep] = useState(1);
  const [initialScanAnim, setInitialScanAnim] = useState(false);
  const [health, setHealth] = useState(null);
  const [fonts, setFonts] = useState([]);
  const [recentTemplates, setRecentTemplates] = useState([]);
  const [campaigns, setCampaigns] = useState([]);

  const [template, setTemplate] = useState(null);
  const [placementBox, setPlacementBox] = useState(null);
  const [typography, setTypography] = useState(null);
  const [demoName, setDemoName] = useState('Aarav Sharma');

  const [sheetState, setSheetState] = useState(null);
  const [activeCampaign, setActiveCampaign] = useState(null);

  const fontLoadVersion = useLoadedFonts(fonts);

  const refreshWorkspaceData = useCallback(async () => {
    try {
      const [healthRes, fontsRes, templatesRes, campaignsRes] = await Promise.all([
        api.getHealth(),
        api.getFonts(),
        api.listTemplates(),
        api.listCampaigns(),
      ]);
      setHealth(healthRes);
      setFonts(fontsRes.fonts || []);
      setRecentTemplates(templatesRes.templates || []);
      setCampaigns(campaignsRes.campaigns || []);
    } catch (err) {
      console.warn('Initial workspace sync failed:', err);
    }
  }, []);

  useEffect(() => {
    refreshWorkspaceData();
  }, [refreshWorkspaceData]);

  const handleTemplateReady = (tpl, loadedFonts, triggerScan = false) => {
    if (loadedFonts?.length) setFonts(loadedFonts);
    setTemplate(tpl);
    setPlacementBox(tpl.placementBox);
    setTypography(tpl.typography);
    setActiveCampaign(null);
    setInitialScanAnim(Boolean(triggerScan));
    setRecentTemplates((prev) => [tpl, ...prev.filter((t) => t._id !== tpl._id)]);
    setActiveView('studio');
    setStep(2);
  };

  const handleStartNewProject = () => {
    setActiveCampaign(null);
    setActiveView('studio');
    setStep(1);
  };

  const handleInspectCampaign = async (campaignId) => {
    try {
      const data = await api.getCampaign(campaignId);
      setActiveCampaign(data);
      const matchedTpl = recentTemplates.find((t) => t._id === data.campaign.templateId);
      if (matchedTpl) {
        setTemplate(matchedTpl);
        setPlacementBox(matchedTpl.placementBox);
        setTypography(matchedTpl.typography);
      }
      setActiveView('campaigns');
    } catch (err) {
      console.warn('Could not load campaign:', err);
    }
  };

  const handleCampaignUpdated = useCallback((updatedCampaign) => {
    if (!updatedCampaign?._id) return;
    setCampaigns((prev) => {
      const exists = prev.some((c) => c._id === updatedCampaign._id);
      if (!exists) return [updatedCampaign, ...prev];
      return prev.map((c) => (c._id === updatedCampaign._id ? updatedCampaign : c));
    });
  }, []);

  const canNavigateToStep = (targetStep) => {
    if (targetStep === 1 || targetStep === 3) return true;
    if (targetStep === 2) return Boolean(template);
    if (targetStep === 4) return Boolean(template && sheetState);
    return false;
  };

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeView) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-[#F8F9FC] text-[#1E293B]">
      <Sidebar
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          if (view === 'studio' && !template && step !== 3) {
            setStep(1);
          }
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        health={health}
        campaignsCount={campaigns.length}
        templatesCount={recentTemplates.length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Application Header */}
        <header className="sticky top-0 z-20 border-b border-[#E6EAF2] bg-white/95 backdrop-blur-xs">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-xl border border-slate-200 p-2 text-[#172554] hover:bg-[#F8F9FC]"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div>
                <h1 className="text-base font-bold text-[#172554] leading-tight">
                  {currentNavMeta.label}
                </h1>
                <p className="text-[11px] text-[#64748B]">
                  {activeView === 'studio'
                    ? `Step ${step} of 4`
                    : 'Create, personalize & send certificates automatically'}
                </p>
              </div>
            </div>

            {/* Guided Studio Stepper when inside Create Project */}
            {activeView === 'studio' ? (
              <nav className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                {STUDIO_STEPS.map(({ id, label, Icon }) => {
                  const active = step === id;
                  const done = step > id && canNavigateToStep(id);
                  const enabled = canNavigateToStep(id);

                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!enabled}
                      onClick={() => enabled && setStep(id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                        active
                          ? 'bg-[#172554] text-white shadow-xs'
                          : done
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : enabled
                              ? 'bg-[#F8F9FC] text-[#172554] border border-slate-200 hover:bg-slate-100'
                              : 'bg-slate-50 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {done ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#D6B56D]' : ''}`} />
                      )}
                      <span>
                        {id}. {label}
                      </span>
                    </button>
                  );
                })}
              </nav>
            ) : (
              <button
                type="button"
                onClick={handleStartNewProject}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B5BDB] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#2F4AC7] transition cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                New Project
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
          {activeView === 'dashboard' && (
            <DashboardView
              templates={recentTemplates}
              campaigns={campaigns}
              health={health}
              onStartProject={handleStartNewProject}
              onOpenTemplate={(tpl) => handleTemplateReady(tpl, undefined, false)}
              onInspectCampaign={handleInspectCampaign}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'studio' && (
            <>
              {step === 1 && (
                <Step1UploadCertificate
                  recentTemplates={recentTemplates}
                  aiStatus={health}
                  onTemplateReady={handleTemplateReady}
                />
              )}

              {step === 2 && template && (
                <Step2DemoStudio
                  key={template._id}
                  template={template}
                  fonts={fonts}
                  fontLoadVersion={fontLoadVersion}
                  demoName={demoName}
                  setDemoName={setDemoName}
                  placementBox={placementBox}
                  setPlacementBox={setPlacementBox}
                  typography={typography}
                  setTypography={setTypography}
                  longestSheetName={sheetState?.validation?.summary?.longestName || ''}
                  initialScanAnim={initialScanAnim}
                  onConsumeInitialScan={() => setInitialScanAnim(false)}
                  onFontsUpdated={setFonts}
                  onTemplateUpdated={(updated) => {
                    setTemplate(updated);
                    setRecentTemplates((prev) =>
                      prev.map((t) => (t._id === updated._id ? updated : t))
                    );
                  }}
                  onNext={() => setStep(3)}
                />
              )}

              {step === 3 && (
                <Step3SheetImport
                  sheetState={sheetState}
                  onSheetLoaded={setSheetState}
                  onTestLongestName={(longest) => {
                    setDemoName(longest);
                    if (template) setStep(2);
                  }}
                  onNext={() => {
                    if (template) {
                      setStep(4);
                    } else {
                      setStep(1);
                    }
                  }}
                />
              )}

              {step === 4 && template && sheetState && (
                <Step4SendCampaign
                  key={activeCampaign?.campaign?._id || template._id}
                  template={template}
                  placementBox={placementBox}
                  typography={typography}
                  demoName={demoName}
                  sheetState={sheetState}
                  mailStatus={health?.mail}
                  activeCampaign={activeCampaign}
                  setActiveCampaign={setActiveCampaign}
                  onCampaignUpdated={handleCampaignUpdated}
                />
              )}
            </>
          )}

          {activeView === 'projects' && (
            <ProjectsView
              campaigns={campaigns}
              onInspectCampaign={handleInspectCampaign}
              onStartProject={handleStartNewProject}
            />
          )}

          {activeView === 'templates' && (
            <TemplatesView
              templates={recentTemplates}
              onOpenTemplate={(tpl) => handleTemplateReady(tpl, undefined, false)}
              onUploadNew={handleStartNewProject}
            />
          )}

          {activeView === 'recipients' && (
            <RecipientsView
              sheetState={sheetState}
              campaigns={campaigns}
              onImportSheet={() => {
                setActiveView('studio');
                setStep(3);
              }}
              onInspectCampaign={handleInspectCampaign}
            />
          )}

          {activeView === 'campaigns' && (
            <>
              {(activeCampaign?.campaign || (template && sheetState)) ? (
                <Step4SendCampaign
                  key={activeCampaign?.campaign?._id || template?._id || 'campaign'}
                  template={template}
                  placementBox={placementBox}
                  typography={typography}
                  demoName={demoName}
                  sheetState={sheetState}
                  mailStatus={health?.mail}
                  activeCampaign={activeCampaign}
                  setActiveCampaign={setActiveCampaign}
                  onCampaignUpdated={handleCampaignUpdated}
                />
              ) : (
                <ProjectsView
                  campaigns={campaigns}
                  onInspectCampaign={handleInspectCampaign}
                  onStartProject={handleStartNewProject}
                />
              )}
            </>
          )}

          {activeView === 'analytics' && (
            <AnalyticsView
              campaigns={campaigns}
              templates={recentTemplates}
              onInspectCampaign={handleInspectCampaign}
              onStartProject={handleStartNewProject}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              health={health}
              fonts={fonts}
              onFontsUpdated={setFonts}
            />
          )}
        </main>
      </div>
    </div>
  );
}
