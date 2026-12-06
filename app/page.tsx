"use client";
import { useEffect, useState, useRef, useCallback } from 'react';
import Spinner from '@/components/ui/Spinner';
import ChatInput, { type UploadedImage } from '@/components/chat/ChatInput';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import GlobalSettings from '@/components/settings/GlobalSettings';
import UpdateBanner from '@/components/UpdateBanner';
import { useGlobalSettings } from '@/contexts/GlobalSettingsContext';
import { getDefaultModelForCli, getModelDisplayName } from '@/lib/constants/cliModels';
import Image from 'next/image';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Settings,
  Trash2,
} from 'lucide-react';
import type { Project as ProjectSummary } from '@/types/project';
import { fetchCliStatusSnapshot, createCliStatusFallback } from '@/hooks/useCLI';
import { useReasoningEffort } from '@/hooks/useReasoningEffort';
import type { CLIStatus } from '@/types/cli';
import {
  ACTIVE_CLI_OPTIONS,
  ACTIVE_CLI_OPTIONS_MAP,
  DEFAULT_ACTIVE_CLI,
  normalizeModelForCli,
  sanitizeActiveCli,
  type ActiveCliId,
  buildActiveModelOptions,
} from '@/lib/utils/cliOptions';

// Ensure fetch is available
const fetchAPI = globalThis.fetch || fetch;

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? '';

const ASSISTANT_OPTIONS = ACTIVE_CLI_OPTIONS.map(({ id, name, icon }) => ({
  id,
  name,
  icon,
}));

const SIDEBAR_STORAGE_KEY = 'claudable:sidebar-open';

// 押すと入力欄に例文が入る。
const EXAMPLE_PROMPTS = [
  {
    text: '今のサイトを作り直す',
    prompt: '今のホームページ（ここに URL を貼ってください）が古いので、作り直してください。'
  },
  {
    text: '新しくサイトを作る',
    prompt: 'ホームページを新しく作りたいです。何から始めればいいですか？'
  },
  {
    text: 'お知らせを変える',
    prompt: 'お知らせを「」に変えてください。'
  }
];

export default function HomePage() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  // 一覧で押したサイト。画面が切り替わるまで、その行に読み込み中の輪を出す
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showGlobalSettings, setShowGlobalSettings] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectSummary | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; project: ProjectSummary | null }>({ isOpen: false, project: null });
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [prompt, setPrompt] = useState('');
  const DEFAULT_ASSISTANT: ActiveCliId = DEFAULT_ACTIVE_CLI;
  const DEFAULT_MODEL = getDefaultModelForCli(DEFAULT_ASSISTANT);
  const sanitizeAssistant = useCallback(
    (cli?: string | null) => sanitizeActiveCli(cli, DEFAULT_ASSISTANT),
    [DEFAULT_ASSISTANT]
  );
  const normalizeModelForAssistant = useCallback(
    (assistant: string, model?: string | null) => normalizeModelForCli(assistant, model, DEFAULT_ASSISTANT),
    [DEFAULT_ASSISTANT]
  );

  const normalizeProjectPayload = useCallback((project: any): ProjectSummary => {
    const preferred = sanitizeAssistant(project?.preferredCli ?? project?.preferred_cli);
    const selected = normalizeModelForAssistant(preferred, project?.selectedModel ?? project?.selected_model);

    return {
      id: project.id,
      name: project.name,
      description: project.description ?? null,
      status: project.status,
      previewUrl: project.previewUrl ?? project.preview_url ?? null,
      createdAt: project.createdAt ?? project.created_at ?? new Date().toISOString(),
      updatedAt: project.updatedAt ?? project.updated_at,
      lastActiveAt: project.lastActiveAt ?? project.last_active_at ?? null,
      lastMessageAt: project.lastMessageAt ?? project.last_message_at ?? null,
      initialPrompt: project.initialPrompt ?? project.initial_prompt ?? null,
      services: project.services,
      preferredCli: preferred as ProjectSummary['preferredCli'],
      selectedModel: selected,
      fallbackEnabled: project.fallbackEnabled ?? project.fallback_enabled ?? false,
    };
  }, [sanitizeAssistant, normalizeModelForAssistant]);
  const [selectedAssistant, setSelectedAssistant] = useState<ActiveCliId>(DEFAULT_ASSISTANT);
  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODEL);
  const {
    effort: reasoningEffort,
    levels: reasoningEffortLevels,
    setEffort: setReasoningEffort,
  } = useReasoningEffort(selectedAssistant, selectedModel);
  const [usingGlobalDefaults, setUsingGlobalDefaults] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [cliStatus, setCLIStatus] = useState<CLIStatus>({});
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const selectedAssistantOption = ACTIVE_CLI_OPTIONS_MAP[selectedAssistant];

  // Restore the sidebar preference; small screens start collapsed
  useEffect(() => {
    const storedPreference = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    } else if (storedPreference !== null) {
      setSidebarOpen(storedPreference === 'true');
    }
  }, []);

  const toggleSidebar = (open: boolean) => {
    setSidebarOpen(open);
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(open));
  };
  
  // Get available models based on current assistant
  // 入力欄（ChatInput）に渡す、エージェントとモデルの選択肢
  const homeCliOptions = ASSISTANT_OPTIONS.map(({ id, name }) => ({ id, name, available: Boolean(cliStatus[id]?.installed) }));
  const homeModelOptions = buildActiveModelOptions(
    Object.fromEntries(ASSISTANT_OPTIONS.map(({ id }) => [id, { available: Boolean(cliStatus[id]?.installed) }])),
  );
  
  // Sync with Global Settings (until user overrides locally)
  const { settings: globalSettings } = useGlobalSettings();
  
  // Check if this is a fresh page load (not navigation)
  useEffect(() => {
    const isPageRefresh = !sessionStorage.getItem('navigationFlag');
    
    if (isPageRefresh) {
      // Fresh page load or refresh - use global defaults
      sessionStorage.setItem('navigationFlag', 'true');
      setIsInitialLoad(true);
      setUsingGlobalDefaults(true);
    } else {
      // Navigation within session - check for stored selections
      const storedAssistantRaw = sessionStorage.getItem('selectedAssistant');
      const storedModelRaw = sessionStorage.getItem('selectedModel');

      if (storedModelRaw) {
        const storedAssistant = sanitizeAssistant(storedAssistantRaw);
        const storedModel = normalizeModelForAssistant(storedAssistant, storedModelRaw);
        setSelectedAssistant(storedAssistant);
        setSelectedModel(storedModel);
        setUsingGlobalDefaults(false);
        setIsInitialLoad(false);
        return;
      }
    }
    
    // Clean up navigation flag on unmount
    return () => {
      // Don't clear on navigation, only on actual page unload
    };
  }, [sanitizeAssistant, normalizeModelForAssistant]);
  
  // Apply global settings when using defaults
  useEffect(() => {
    if (!usingGlobalDefaults || !isInitialLoad) return;
    
    const cli = sanitizeAssistant(globalSettings?.default_cli);
    setSelectedAssistant(cli);
    const modelFromGlobal = globalSettings?.cli_settings?.[cli]?.model;
    setSelectedModel(normalizeModelForAssistant(cli, modelFromGlobal));
  }, [globalSettings, usingGlobalDefaults, isInitialLoad, sanitizeAssistant, normalizeModelForAssistant]);
  
  // Save selections to sessionStorage when they change
  useEffect(() => {
    if (!isInitialLoad && selectedAssistant && selectedModel) {
      const normalizedAssistant = sanitizeAssistant(selectedAssistant);
      sessionStorage.setItem('selectedAssistant', normalizedAssistant);
      sessionStorage.setItem('selectedModel', normalizeModelForAssistant(normalizedAssistant, selectedModel));
    }
  }, [selectedAssistant, selectedModel, isInitialLoad, sanitizeAssistant, normalizeModelForAssistant]);
  
  // Clear navigation flag on page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      sessionStorage.removeItem('navigationFlag');
    };
    
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const router = useRouter();
  const prefetchTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());


  // Check CLI installation status
  useEffect(() => {
    const checkingStatus = ASSISTANT_OPTIONS.reduce<CLIStatus>((acc, cli) => {
      acc[cli.id] = {
        installed: false,
        checking: true,
        available: false,
        configured: false,
      };
      return acc;
    }, {});
    setCLIStatus(checkingStatus);

    fetchCliStatusSnapshot()
      .then((status) => setCLIStatus(status))
      .catch((error) => {
        console.error('Failed to check CLI status:', error);
        setCLIStatus(createCliStatusFallback());
      });
  }, []);


  // Format time for display
  const formatTime = (dateString: string | null) => {
    if (!dateString) return 'Never';
    
    // Server sends UTC time without 'Z' suffix, so we need to add it
    // to ensure it's parsed as UTC, not local time
    let utcDateString = dateString;
    
    // Check if the string has timezone info
    const hasTimezone = dateString.endsWith('Z') || 
                       dateString.includes('+') || 
                       dateString.match(/[-+]\d{2}:\d{2}$/);
    
    if (!hasTimezone) {
      // Add 'Z' to indicate UTC
      utcDateString = dateString + 'Z';
    }
    
    // Parse the date as UTC
    const date = new Date(utcDateString);
    const now = new Date();
    // Calculate the actual time difference
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'たった今';
    if (diffMins < 60) return `${diffMins}分前`;
    if (diffHours < 24) return `${diffHours}時間前`;
    if (diffDays < 30) return `${diffDays}日前`;
    
    return date.toLocaleDateString('ja-JP', { 
      month: 'short', 
      day: 'numeric',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
  };

  // Format CLI and model information
  const formatCliInfo = (cli?: string, model?: string) => {
    const normalizedCli = sanitizeAssistant(cli);
    const assistantOption = ACTIVE_CLI_OPTIONS_MAP[normalizedCli];
    const cliName = assistantOption?.name ?? 'Claude Code';
    const modelId = normalizeModelForAssistant(normalizedCli, model);
    const modelLabel = getModelDisplayName(normalizedCli, modelId);
    return `${cliName} • ${modelLabel}`;
  };

  const formatFullTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const load = useCallback(async () => {
    try {
      const r = await fetchAPI(`${API_BASE}/api/projects`);
      if (!r.ok) {
        console.warn('Failed to load projects: HTTP', r.status);
        setProjects([]);
        return;
      }

      const payload = await r.json();
      if (payload?.success === false) {
        console.error('Failed to load projects:', payload?.error || payload?.message);
        setProjects([]);
        return;
      }

      const items: unknown[] = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload)
        ? payload
        : [];

      const normalized: ProjectSummary[] = items
        .filter((project): project is Record<string, unknown> => Boolean(project && typeof project === 'object'))
        .map((project) => normalizeProjectPayload(project));

      const sortedProjects = normalized.sort((a, b) => {
        const aTime = a.lastMessageAt ?? a.createdAt;
        const bTime = b.lastMessageAt ?? b.createdAt;
        if (!aTime) return 1;
        if (!bTime) return -1;
        return new Date(bTime).getTime() - new Date(aTime).getTime();
      });

      setProjects(sortedProjects);
    } catch (error) {
      console.warn('Failed to load projects:', error);
      setProjects([]);
    } finally {
      setProjectsLoaded(true);
    }
  }, [normalizeProjectPayload]);
  
  async function onCreated() { await load(); }
  
  async function start(projectId: string) {
    try {
      await fetchAPI(`${API_BASE}/api/projects/${projectId}/preview/start`, { method: 'POST' });
      await load();
    } catch (error) {
      console.warn('Failed to start project:', error);
    }
  }
  
  async function stop(projectId: string) {
    try {
      await fetchAPI(`${API_BASE}/api/projects/${projectId}/preview/stop`, { method: 'POST' });
      await load();
    } catch (error) {
      console.warn('Failed to stop project:', error);
    }
  }

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const openDeleteModal = (project: ProjectSummary) => {
    setDeleteModal({ isOpen: true, project });
  };

  const closeDeleteModal = () => {
    setDeleteModal({ isOpen: false, project: null });
  };

  async function deleteProject() {
    if (!deleteModal.project) return;
    
    setIsDeleting(true);
    try {
      const response = await fetchAPI(`${API_BASE}/api/projects/${deleteModal.project.id}`, { method: 'DELETE' });
      
      if (response.ok) {
        showToast('サイトを削除しました', 'success');
        await load();
        closeDeleteModal();
      } else {
        const errorData = await response.json().catch(() => ({ detail: 'サイトを削除できませんでした' }));
        showToast(errorData.detail || 'サイトを削除できませんでした', 'error');
      }
    } catch (error) {
      console.warn('Failed to delete project:', error);
      showToast('サイトを削除できませんでした。もう一度お試しください。', 'error');
    } finally {
      setIsDeleting(false);
    }
  }

  async function duplicateProject(project: ProjectSummary) {
    try {
      const response = await fetchAPI(`${API_BASE}/api/projects/${project.id}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: `${project.name} (Copy)` }),
      });

      if (response.ok) {
        showToast(`「${project.name}」を複製しました`, 'success');
        await load();
      } else {
        const errorData = await response.json().catch(() => ({ error: '複製できませんでした' }));
        showToast(errorData.error || '複製できませんでした', 'error');
      }
    } catch (error) {
      console.warn('Failed to duplicate project:', error);
      showToast('複製できませんでした。もう一度お試しください。', 'error');
    }
  }

  async function updateProject(projectId: string, newName: string) {
    try {
      const response = await fetchAPI(`${API_BASE}/api/projects/${projectId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName })
      });
      
      if (response.ok) {
        showToast('名前を変更しました', 'success');
        await load();
        setEditingProject(null);
      } else {
        const errorData = await response.json().catch(() => ({ detail: '名前を変更できませんでした' }));
        showToast(errorData.detail || '名前を変更できませんでした', 'error');
      }
    } catch (error) {
      console.warn('Failed to update project:', error);
      showToast('名前を変更できませんでした。もう一度お試しください。', 'error');
    }
  }

  const handleSubmit = async (text: string, uploadedImages: UploadedImage[]) => {
    if ((!text.trim() && uploadedImages.length === 0) || isCreatingProject) return;
    setPrompt(text);
    
    setIsCreatingProject(true);
    
    // Generate a unique project ID
    const projectId = `project-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    try {
      // Create a new project first
      const response = await fetchAPI(`${API_BASE}/api/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId,
          name: text.slice(0, 50) + (text.length > 50 ? '...' : ''),
          initialPrompt: text.trim(),
          preferredCli: selectedAssistant,
          selectedModel
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        console.error('Failed to create project:', errorData);
        showToast('サイトを作れませんでした', 'error');
        setIsCreatingProject(false);
        return;
      }
      
      const payload = await response.json();
      const projectData = (payload && typeof payload === 'object') ? (payload.data ?? payload) : payload;
      const createdProjectId: string | undefined = projectData?.id ?? projectId;
      if (!createdProjectId) {
        console.error('Create project response missing id:', payload);
        showToast('サイトを作れませんでした（応答が不正です）', 'error');
        setIsCreatingProject(false);
        return;
      }
      if (createdProjectId !== projectId) {
        console.warn('Project ID mismatch between request and response:', {
          requestedId: projectId,
          responseId: createdProjectId,
          payload
        });
      }
      
      // Upload images if any
      let imageData: any[] = [];
      
      if (uploadedImages.length > 0) {
        try {
          for (let i = 0; i < uploadedImages.length; i++) {
            const image = uploadedImages[i];
            if (!image.file) continue;
            
            const formData = new FormData();
            formData.append('file', image.file);

            const uploadResponse = await fetchAPI(`${API_BASE}/api/assets/${createdProjectId}/upload`, {
              method: 'POST',
              body: formData
            });

            if (uploadResponse.ok) {
              const result = await uploadResponse.json();
              // Track image data for API
              imageData.push({
                name: result.filename || image.filename,
                path: result.absolute_path,
                public_url: typeof result.public_url === 'string' ? result.public_url : undefined
              });
            }
          }
        } catch (uploadError) {
          console.error('Image upload failed:', uploadError);
          showToast('画像を追加できませんでしたが、サイトは作られました', 'error');
        }
      }
      
      // Execute initial prompt directly with images
      if (text.trim()) {
        try {
          const actResponse = await fetchAPI(`${API_BASE}/api/chat/${createdProjectId}/act`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              instruction: text.trim(), // Original prompt without image paths
              images: imageData,
              isInitialPrompt: true,
              cliPreference: selectedAssistant,
              selectedModel,
              reasoningEffort
            })
          });
          
          if (actResponse.ok) {
            // Successfully kicked off ACT with image payloads
          } else {
            console.error('ACT failed:', await actResponse.text());
          }
        } catch (actError) {
          console.error('ACT API error:', actError);
        }
      }
      
      // Navigate to chat page with model and CLI parameters
      uploadedImages.forEach(image => {
        if (image.url) {
          URL.revokeObjectURL(image.url);
        }
      });
      setPrompt('');

      const params = new URLSearchParams();
      if (selectedAssistant) params.set('cli', selectedAssistant);
      if (selectedModel) params.set('model', selectedModel);
      router.push(`/${createdProjectId}/chat${params.toString() ? '?' + params.toString() : ''}`);
      
    } catch (error) {
      console.error('Failed to create project:', error);
      showToast('サイトを作れませんでした', 'error');
    } finally {
      setIsCreatingProject(false);
    }
  };

  useEffect(() => { 
    load();
    
    const timers = prefetchTimers.current;

    // Cleanup prefetch timers
    return () => {
      timers.forEach(timer => clearTimeout(timer));
      timers.clear();
    };
  }, [load]);

  // Update models when assistant changes
  const handleAssistantChange = (assistant: string) => {
    // Don't allow selecting uninstalled CLIs
    if (!cliStatus[assistant]?.installed) return;

    const sanitized = sanitizeAssistant(assistant);
    setUsingGlobalDefaults(false);
    setIsInitialLoad(false);
    setSelectedAssistant(sanitized);
    setSelectedModel(getDefaultModelForCli(sanitized));

  };

  const handleModelChange = (modelId: string) => {
    setUsingGlobalDefaults(false);
    setIsInitialLoad(false);
    setSelectedModel(normalizeModelForAssistant(selectedAssistant, modelId));
  };


  return (
    <div className="flex h-dvh max-lg:flex-col overflow-hidden bg-white text-gray-900">
      {sidebarOpen ? (
        <>
          {/* Backdrop when the sidebar overlays the page on small screens */}
          <div
            className="fixed inset-0 z-30 bg-gray-900/20 lg:hidden"
            onClick={() => toggleSidebar(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-gray-200 bg-white lg:static lg:z-auto">
            <div className="flex h-14 items-center justify-between pl-4 pr-2">
              <div className="flex items-center gap-2">
                <Image src="/aldustry-logo.svg" alt="Aldustry" width={93} height={28} className="h-7 w-auto" />
              </div>
              <button
                type="button"
                onClick={() => toggleSidebar(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
                title="サイドバーを閉じる"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between px-4 pb-1.5 pt-3">
              <span className="text-xs font-medium text-gray-500">サイト一覧</span>
              {projects.length > 0 && (
                <span className="text-xs tabular-nums text-gray-400">{projects.length}</span>
              )}
            </div>

            <nav className="custom-scrollbar flex-1 overflow-y-auto px-2 pb-2">
              {!projectsLoaded ? (
                <div role="status" className="animate-delayed-fade-in space-y-1 px-2 pt-1">
                  <div className="flex items-center gap-2 py-1 text-xs text-gray-500">
                    <Spinner className="h-3.5 w-3.5" />
                    サイトの一覧を読み込んでいます…
                  </div>
                  {[0, 1, 2].map((row) => (
                    <div key={row} aria-hidden="true" className="flex animate-pulse items-center gap-2.5 py-2">
                      <div className="h-8 w-8 rounded-lg bg-gray-200/70" />
                      <div className="h-3 flex-1 rounded bg-gray-200/70" />
                    </div>
                  ))}
                </div>
              ) : projects.length === 0 ? (
                <p className="px-2 py-8 text-center text-sm text-gray-500">まだサイトがありません</p>
              ) : (
                <ul className="space-y-0.5">
                  {projects.map((project) => {
                    const projectCli = sanitizeAssistant(project.preferredCli);
                    const projectIcon = ACTIVE_CLI_OPTIONS_MAP[projectCli]?.icon ?? '/claude.png';
                    const projectModel = getModelDisplayName(
                      projectCli,
                      normalizeModelForAssistant(projectCli, project.selectedModel)
                    );

                    if (editingProject?.id === project.id) {
                      return (
                        <li key={project.id}>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const formData = new FormData(e.target as HTMLFormElement);
                              const newName = formData.get('name') as string;
                              if (newName.trim()) {
                                updateProject(project.id, newName.trim());
                              }
                            }}
                            className="rounded-lg bg-white p-2 shadow-sm ring-1 ring-gray-200"
                          >
                            <input
                              name="name"
                              defaultValue={project.name}
                              className="w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                              autoFocus
                              onFocus={(e) => e.currentTarget.select()}
                              onBlur={() => setEditingProject(null)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  setEditingProject(null);
                                }
                              }}
                            />
                            <div className="mt-2 flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingProject(null)}
                                className="rounded-md px-2 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100"
                              >
                                キャンセル
                              </button>
                              <button
                                type="submit"
                                onMouseDown={(e) => e.preventDefault()}
                                className="rounded-md bg-gray-900 px-2 py-1 text-xs font-medium text-white transition-colors hover:bg-gray-700"
                              >
                                保存
                              </button>
                            </div>
                          </form>
                        </li>
                      );
                    }

                    return (
                      <li key={project.id} className="group relative">
                        <button
                          type="button"
                          // Open the project with its own agent and model, the composer selection only applies to new projects
                          onClick={() => { setOpeningId(project.id); router.push(`/${project.id}/chat`); }}
                          disabled={openingId !== null}
                          aria-busy={openingId === project.id}
                          title={`${project.name}\n${formatCliInfo(projectCli, project.selectedModel ?? undefined)}`}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2 max-lg:pr-24 py-2 text-left transition-colors hover:bg-gray-200/60"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white">
                            {openingId === project.id ? <Spinner /> : <Image src={projectIcon} alt="" width={16} height={16} className="h-4 w-4 object-contain" />}
                          </span>
                          <span className="min-w-0 flex-1 group-focus-within:pr-20 group-hover:pr-20">
                            <span className="block truncate text-xs font-medium text-gray-800">{project.name}</span>
                            <span className="block truncate text-xs text-gray-500">
                              {openingId === project.id ? '開いています…' : <>{formatTime(project.lastMessageAt || project.createdAt)} · {projectModel}</>}
                            </span>
                          </span>
                        </button>
                        <div className="absolute right-1.5 top-1/2 hidden max-lg:flex -translate-y-1/2 items-center gap-0.5 rounded-md bg-gray-100 p-0.5 shadow-sm ring-1 ring-gray-200 group-focus-within:flex group-hover:flex">
                          <button
                            type="button"
                            onClick={() => duplicateProject(project)}
                            className="flex h-6 w-6 items-center justify-center rounded text-gray-500 transition-colors hover:bg-white hover:text-gray-900"
                            title="複製"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingProject(project)}
                            className="flex h-6 w-6 items-center justify-center rounded text-gray-500 transition-colors hover:bg-white hover:text-gray-900"
                            title="名前を変更"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(project)}
                            className="flex h-6 w-6 items-center justify-center rounded text-gray-500 transition-colors hover:bg-white hover:text-red-600"
                            title="削除"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </nav>

            <div className="border-t border-gray-200 p-2">
              <button
                type="button"
                onClick={() => setShowGlobalSettings(true)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-gray-700 transition-colors hover:bg-gray-200/60 hover:text-gray-900"
              >
                <Settings className="h-4 w-4 text-gray-500" />
                設定
              </button>
            </div>
          </aside>
        </>
      ) : (
        <aside className="flex w-[60px] max-lg:h-12 max-lg:w-full max-lg:flex-row max-lg:justify-between max-lg:border-b max-lg:px-2 shrink-0 flex-col items-center gap-1 border-r border-gray-200 bg-white py-3">
          <Image src="/aldustry-mark.svg" alt="Aldustry" width={28} height={28} className="mb-2 h-7 w-7" />
          <button
            type="button"
            onClick={() => toggleSidebar(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
            title="サイドバーを開く"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowGlobalSettings(true)}
            className="mt-auto max-lg:mt-0 flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
            title="設定"
          >
            <Settings className="h-4 w-4" />
          </button>
        </aside>
      )}

      {/* Main stage */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col p-2">
        <div className="relative flex flex-1 flex-col overflow-hidden rounded-xl border border-gray-200/80 bg-gray-25">
          
          <div className="relative flex flex-1 flex-col items-center overflow-y-auto px-3 py-4 sm:px-6 sm:py-12">
            <div className="my-auto w-full max-w-[720px] shrink-0">
              <div className="mb-10 text-center">
                <h1 className="select-none">
                  <Image src="/aldustry-logo.svg" alt="Aldustry" width={320} height={96} priority className="mx-auto h-16 w-auto sm:h-20" />
                </h1>
                <p className="mt-5 text-base font-light tracking-tight text-gray-600 sm:text-lg">
                  作りたいサイトや、変えたいところをひとこと
                </p>
              </div>

              <ChatInput
                variant="home"
                value={prompt}
                onValueChange={setPrompt}
                onSendMessage={(text, images) => { void handleSubmit(text, images ?? []); }}
                busy={isCreatingProject}
                preferredCli={selectedAssistant}
                selectedModel={selectedModel}
                modelOptions={homeModelOptions}
                onModelChange={(option) => handleModelChange(option.id)}
                cliOptions={homeCliOptions}
                onCliChange={handleAssistantChange}
                reasoningEffort={reasoningEffort}
                reasoningEffortLevels={reasoningEffortLevels}
                onReasoningEffortChange={setReasoningEffort}
              />

              {/* Example prompts */}
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {EXAMPLE_PROMPTS.map((example) => (
                  <button
                    key={example.text}
                    type="button"
                    onClick={() => setPrompt(example.prompt)}
                    disabled={isCreatingProject}
                    className="rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-sm text-gray-600 transition-colors hover:border-gray-300 hover:bg-white hover:text-gray-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {example.text}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Global Settings Modal */}
      <UpdateBanner />
      <GlobalSettings
        isOpen={showGlobalSettings}
        onClose={() => setShowGlobalSettings(false)}
      />

      {/* Delete Project Modal */}
      <AnimatePresence>
        {deleteModal.isOpen && deleteModal.project && (
          <motion.div
            key="delete-project"
            className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/30 p-4 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!isDeleting) closeDeleteModal();
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-project-title"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl"
            >
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50">
                  <Trash2 className="h-5 w-5 text-red-600" />
                </div>
                <div>
                  <h3 id="delete-project-title" className="text-base font-semibold text-gray-900">サイトを削除</h3>
                  <p className="text-sm text-gray-500">この操作は取り消せません</p>
                </div>
              </div>

              <p className="mb-6 text-sm leading-relaxed text-gray-700">
                <strong className="font-semibold text-gray-900">&quot;{deleteModal.project.name}&quot;</strong> を削除しますか？
                プロジェクトのファイルとチャット履歴がすべて完全に削除されます。
              </p>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeDeleteModal}
                  disabled={isDeleting}
                  className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  onClick={deleteProject}
                  disabled={isDeleting}
                  className="flex items-center gap-2 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      削除しています…
                    </>
                  ) : (
                    'サイトを削除'
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Messages */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="toast"
            className="fixed bottom-5 right-5 z-50"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.15 }}
          >
            <div role="status" className="flex max-w-sm items-center gap-2.5 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-popover">
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              )}
              <p className="text-sm font-medium text-gray-800">{toast.message}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
