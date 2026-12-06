/**
 * Project Settings Component (Refactored)
 * Main settings modal with tabs
 */
import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Bot, Lock, Plug, Settings } from 'lucide-react';
import { SettingsModal } from './SettingsModal';
import { GeneralSettings } from './GeneralSettings';
import { AIAssistantSettings } from './AIAssistantSettings';
import { EnvironmentSettings } from './EnvironmentSettings';
import { ServiceSettings } from './ServiceSettings';
import { KnowledgeSettings } from './KnowledgeSettings';
import GlobalSettings from './GlobalSettings';

interface ProjectSettingsProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  projectDescription?: string | null;
  initialTab?: SettingsTab;
  onProjectUpdated?: (update: { name: string; description?: string | null }) => void;
}

type SettingsTab = 'general' | 'knowledge' | 'ai-assistant' | 'environment' | 'services';

export function ProjectSettings({
  isOpen,
  onClose,
  projectId,
  projectName,
  projectDescription = '',
  initialTab = 'general',
  onProjectUpdated,
}: ProjectSettingsProps) {
  const isProjectScoped = Boolean(projectId && projectId !== 'global-settings');

  const tabs = useMemo(
    () =>
      [
        {
          id: 'general' as SettingsTab,
          label: '全般',
          icon: <Settings className="h-4 w-4" />,
          hidden: !isProjectScoped,
        },
        {
          id: 'knowledge' as SettingsTab,
          label: '知識',
          icon: <BookOpen className="h-4 w-4" />,
          hidden: !isProjectScoped,
        },
        {
          id: 'ai-assistant' as SettingsTab,
          label: 'エージェント',
          icon: <Bot className="h-4 w-4" />,
        },
        {
          id: 'environment' as SettingsTab,
          label: '環境変数',
          icon: <Lock className="h-4 w-4" />,
          // 静的なサイトでは使わない（Claudable の公開の仕組み用）
          hidden: true,
        },
        {
          id: 'services' as SettingsTab,
          label: 'サービス',
          icon: <Plug className="h-4 w-4" />,
          // GitHub・Vercel・Supabase は使わない。公開は Cloudflare（aldustry スキル）
          hidden: true,
        },
      ].filter(tab => !('hidden' in tab) || !tab.hidden),
    [isProjectScoped]
  );

  const resolvedInitialTab = useMemo<SettingsTab>(() => {
    const availableTabs = tabs.map(tab => tab.id);
    if (initialTab && availableTabs.includes(initialTab)) {
      return initialTab;
    }
    return tabs[0]?.id ?? 'ai-assistant';
  }, [initialTab, tabs]);

  const [activeTab, setActiveTab] = useState<SettingsTab>(resolvedInitialTab);

  useEffect(() => {
    setActiveTab(resolvedInitialTab);
  }, [resolvedInitialTab]);

  const [showGlobalSettings, setShowGlobalSettings] = useState(false);

  const availableTabs = tabs.length ? tabs : [
    {
      id: 'ai-assistant' as SettingsTab,
      label: 'エージェント',
      icon: <Bot className="h-4 w-4" />,
    },
  ];

  return (
    <>
    {/* The drawer hides while Global Settings is open and returns when it closes */}
    <SettingsModal
      isOpen={isOpen && !showGlobalSettings}
      onClose={onClose}
      title="サイトの設定"
    >
        <div className="flex h-full max-md:flex-col">
          {/* Sidebar Tabs */}
          <div className="w-56 max-md:w-full max-md:border-b bg-white border-r border-gray-200 ">
          <nav className="p-4 space-y-1 max-md:flex max-md:overflow-x-auto max-md:space-y-0 max-md:p-1">
            {availableTabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full max-md:w-auto max-md:shrink-0 flex items-center gap-3 px-4 py-2.5 rounded-lg text-left transition-all duration-200 ${
                  activeTab === tab.id
                    ? 'bg-gray-100 text-gray-900 '
                    : 'hover:bg-gray-50 text-gray-600 hover:text-gray-900 '
                }`}
              >
                <span className={activeTab === tab.id ? 'text-brand-600 ' : 'text-gray-400 '}>
                  {tab.icon}
                </span>
                <span className="text-sm font-medium">{tab.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Content Area */}
        <div className="min-w-0 flex-1 overflow-y-auto bg-white ">
          {activeTab === 'general' && isProjectScoped && (
            <GeneralSettings
              projectId={projectId}
              projectName={projectName}
              projectDescription={projectDescription ?? ''}
              onProjectUpdated={onProjectUpdated}
            />
          )}

          {activeTab === 'knowledge' && isProjectScoped && (
            <KnowledgeSettings projectId={projectId} />
          )}
          
          {activeTab === 'ai-assistant' && (
            <AIAssistantSettings projectId={projectId} />
          )}
          
          {activeTab === 'environment' && (
            <EnvironmentSettings projectId={projectId} />
          )}
          
          {activeTab === 'services' && (
            <ServiceSettings 
              projectId={projectId} 
              onOpenGlobalSettings={() => setShowGlobalSettings(true)}
            />
          )}
        </div>
      </div>
    </SettingsModal>
    
    {/* Global Settings Modal */}
    {showGlobalSettings && (
      <GlobalSettings 
        isOpen={showGlobalSettings}
        onClose={() => setShowGlobalSettings(false)}
        initialTab="ai-agents"
      />
    )}
    </>
  );
}

export default ProjectSettings;
