import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  Info,
  LayoutList,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Palette,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  clearCalendarAccessToken,
  getCalendarAccessToken,
  refreshVerifiedUser,
  resendVerificationEmail,
  signInWithGooglePopup,
  translateFirebaseAuthError,
} from './lib/firebase';
import {
  applyCloudSections,
  canUserEditSection,
  extractSectionPayload,
  fetchWorkspaceSectionsOnce,
  getMyAccessRecord,
  saveSectionToCloud,
  SECTION_PERMISSION_META,
  subscribeWorkspaceSections,
  uploadAllSectionsToCloud,
  WORKSPACE_SECTION_KEYS,
  type WorkspaceSectionKey,
} from './lib/tcCloudSync';
import {
  syncAllLinkedProkers,
  syncFromCommitteeRoleAssign,
  syncFromCommitteeTimelineEdit,
  syncFromDeptEventDelete,
  syncFromDeptEventSave,
  syncFromProkerDelete,
  syncFromProkerSave,
} from './lib/tcSyncProker';
import {
  createDefaultJobGuides,
  createDefaultState,
  getContrastInk,
  getWallpaperStyle,
  hexToRgbTuple,
  hexToRgba,
  STORAGE_KEY,
  uid,
} from './tcData';
import type {
  TcArchiveState,
  TcColorPalette,
  TcCustomCardsData,
  TcCustomEmbedData,
  TcCustomNotesData,
  TcCustomPageData,
  TcCustomTableData,
  TcMenuItem,
  TcThemeSettings,
  TcToast,
} from './tcTypes';
import { TcIcon } from './components/tc/TcIcons';
import { TcConfirmDialog, TcToastStack, ThemeStudioDrawer } from './components/tc/TcUi';
import {
  BirthdayView,
  DashboardView,
  KalenderView,
  PengurusView,
  ProkerView,
} from './components/tc/TcMainViews';
import {
  AbsensiView,
  ArsipView,
  CustomCardsView,
  CustomEmbedView,
  CustomNotesView,
  CustomTableView,
  NotulensiView,
  PanitiaView,
  SuratView,
} from './components/tc/TcAdminViews';
import {
  AboutModal,
  AdminLoginModal,
  MenuFormModal,
  MenuManagerModal,
  SearchModal,
  SiteSettingsModal,
} from './components/tc/TcModals';
import { GuideJobView } from './components/tc/TcGuideJobView';
import { DeptCalendarView } from './components/tc/TcDeptCalendarView';
import { SiteLogo, SlideManagerModal } from './components/tc/TcHeroSlideshow';
import { StnkView } from './components/tc/TcStnkView';
import { TcCloudModal, type CloudSyncState } from './components/tc/TcCloudModal';

function loadInitialState(): TcArchiveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<TcArchiveState>;
    const fallback = createDefaultState();
    const rawMenus = Array.isArray(parsed.menus) && parsed.menus.length > 0 ? parsed.menus : fallback.menus;
    const hasGuideJob = rawMenus.some((m) => m.type === 'guidejob' || m.id === 'guidejob');
    let mergedMenus = hasGuideJob
      ? [...rawMenus]
      : [
          ...rawMenus.slice(0, 3),
          {
            id: 'guidejob',
            label: 'Guide Job',
            group: 'Utama',
            icon: 'star' as const,
            type: 'guidejob' as const,
            visible: true,
            desc: 'Panduan jobdesk BPH Proker, Kadiv & Staff Divisi',
          },
          ...rawMenus.slice(3),
        ];
    const hasDeptCal = mergedMenus.some((m) => m.type === 'kalender-dept' || m.id === 'kalender-dept');
    if (!hasDeptCal) {
      const akIdx = mergedMenus.findIndex((m) => m.type === 'kalender' || m.id === 'kalender');
      const deptMenu = {
        id: 'kalender-dept',
        label: 'Kalender Departemen',
        group: 'Akademik',
        icon: 'calendar' as const,
        type: 'kalender-dept' as const,
        visible: true,
        desc: 'Timeline bulanan departemen terhubung ke akademik & libur nasional',
      };
      if (akIdx >= 0) {
        mergedMenus.splice(akIdx, 0, deptMenu);
      } else {
        mergedMenus.push(deptMenu);
      }
    }
    const hasStnk = mergedMenus.some((m) => m.type === 'stnk' || m.id === 'stnk');
    if (!hasStnk) {
      const bdayIdx = mergedMenus.findIndex((m) => m.type === 'birthday' || m.id === 'birthday');
      const stnkMenu = {
        id: 'stnk',
        label: 'Pemenang STNK',
        group: 'Anggota',
        icon: 'sparkles' as const,
        type: 'stnk' as const,
        visible: true,
        desc: 'Apresiasi pemenang STNK bulanan & dokumen transparansi penilaian',
      };
      if (bdayIdx >= 0) {
        mergedMenus.splice(bdayIdx + 1, 0, stnkMenu);
      } else {
        mergedMenus.push(stnkMenu);
      }
    }
    return {
      ...fallback,
      ...parsed,
      site: { ...fallback.site, ...(parsed.site || {}) },
      theme: { ...fallback.theme, ...(parsed.theme || {}) },
      letterFormat: { ...fallback.letterFormat, ...(parsed.letterFormat || {}) },
      menus: mergedMenus,
      members: Array.isArray(parsed.members) ? parsed.members : fallback.members,
      prokers: Array.isArray(parsed.prokers) ? parsed.prokers : fallback.prokers,
      guides: Array.isArray(parsed.guides) ? parsed.guides : fallback.guides,
      letters: Array.isArray(parsed.letters) ? parsed.letters : fallback.letters,
      archivePeriods: Array.isArray(parsed.archivePeriods) ? parsed.archivePeriods : fallback.archivePeriods,
      attendanceCols: Array.isArray(parsed.attendanceCols) ? parsed.attendanceCols : fallback.attendanceCols,
      attendanceRecords: parsed.attendanceRecords || {},
      committees: Array.isArray(parsed.committees) ? parsed.committees : fallback.committees,
      notulensi: Array.isArray(parsed.notulensi) ? parsed.notulensi : fallback.notulensi,
      calendars: Array.isArray(parsed.calendars) && parsed.calendars.length > 0 ? parsed.calendars : fallback.calendars,
      deptEvents: Array.isArray(parsed.deptEvents) ? parsed.deptEvents : [],
      jobGuides: Array.isArray(parsed.jobGuides) && parsed.jobGuides.length > 0 ? parsed.jobGuides : createDefaultJobGuides(),
      stnkWinners: Array.isArray(parsed.stnkWinners) ? parsed.stnkWinners : [],
      stnkTransparencyUrl: typeof parsed.stnkTransparencyUrl === 'string' ? parsed.stnkTransparencyUrl : '',
      stnkTransparencyNote: typeof parsed.stnkTransparencyNote === 'string' ? parsed.stnkTransparencyNote : '',
      customPages: parsed.customPages || {},
    };
  } catch {
    return createDefaultState();
  }
}

export default function App() {
  const [state, setState] = useState<TcArchiveState>(loadInitialState);
  const [activeView, setActiveView] = useState<string>('dashboard');
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);

  const [themeOpen, setThemeOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [siteModalKey, setSiteModalKey] = useState(0);
  const [slideManagerOpen, setSlideManagerOpen] = useState(false);
  const [menuMgrOpen, setMenuMgrOpen] = useState(false);
  const [menuFormOpen, setMenuFormOpen] = useState(false);
  const [menuFormKey, setMenuFormKey] = useState(0);
  const [editingMenu, setEditingMenu] = useState<TcMenuItem | null>(null);
  const [deletingMenu, setDeletingMenu] = useState<TcMenuItem | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [toasts, setToasts] = useState<TcToast[]>([]);

  // Firebase Auth & Firestore real-time sync state
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(false);
  const [calendarToken, setCalendarToken] = useState<string | null>(() => getCalendarAccessToken());
  const [syncState, setSyncState] = useState<CloudSyncState>('signed-out');
  const [cloudDocCount, setCloudDocCount] = useState<number>(0);
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string>('');
  const [myAllowedSections, setMyAllowedSections] = useState<string[] | null>(null);
  const lastCloudPayloadsRef = useRef<Partial<Record<WorkspaceSectionKey, string>>>({});
  const cloudVersionsRef = useRef<Partial<Record<WorkspaceSectionKey, number>>>({});
  const dirtySectionsRef = useRef<Set<WorkspaceSectionKey>>(new Set());
  const inFlightSectionsRef = useRef<Set<WorkspaceSectionKey>>(new Set());
  const pushTimerRef = useRef<number | null>(null);
  const cloudReadyRef = useRef<boolean>(false);
  const autoSeededRef = useRef<boolean>(false);
  const stateRef = useRef<TcArchiveState>(state);
  const authPermRef = useRef<{ isFullCloudAdmin: boolean; myAllowedSections: string[] | null }>({
    isFullCloudAdmin: false,
    myAllowedSections: null,
  });
  stateRef.current = state;

  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const isBootstrappedAdmin =
    isEmailVerified &&
    (fbUser?.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  // Granular per-section edit permission:
  // - When signed into Firebase with a verified email: strictly governed by Firestore role & allowedSections.
  // - When signed out: Kode Admin (PIN) enables local editing.
  const isFullCloudAdmin =
    Boolean(fbUser) &&
    isEmailVerified &&
    (isBootstrappedAdmin || Boolean(myAllowedSections?.includes('*')));
  const isFullAdmin = fbUser ? isFullCloudAdmin : isAdmin;
  authPermRef.current = { isFullCloudAdmin, myAllowedSections };

  const canEdit = useCallback(
    (sectionKey: WorkspaceSectionKey): boolean => {
      if (fbUser) {
        return canUserEditSection(isFullCloudAdmin, myAllowedSections, sectionKey);
      }
      return isAdmin;
    },
    [fbUser, isFullCloudAdmin, myAllowedSections, isAdmin]
  );

  const toast = useCallback((message: string, type: TcToast['type'] = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors (e.g. huge custom wallpaper)
    }
  }, [state]);

  // Listen to Firebase Auth state & load per-menu permissions
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      autoSeededRef.current = false;
      if (!user) {
        setIsEmailVerified(false);
        clearCalendarAccessToken();
        setCalendarToken(null);
        cloudReadyRef.current = false;
        lastCloudPayloadsRef.current = {};
        cloudVersionsRef.current = {};
        dirtySectionsRef.current.clear();
        inFlightSectionsRef.current.clear();
        if (pushTimerRef.current) {
          window.clearTimeout(pushTimerRef.current);
          pushTimerRef.current = null;
        }
        setMyAllowedSections(null);
        setCloudDocCount(0);
        setSyncState('signed-out');
        return;
      }
      const verified = Boolean(user.emailVerified);
      setIsEmailVerified(verified);
      if (!verified) {
        cloudReadyRef.current = false;
        setMyAllowedSections(null);
        setSyncState('unverified');
        return;
      }
      setSyncState('connecting');
      const email = (user.email || '').toLowerCase();
      if (email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
        setMyAllowedSections(['*']);
      } else {
        getMyAccessRecord(email)
          .then((rec) => {
            if (!rec.found) {
              setMyAllowedSections([]);
              setSyncState('permission-denied');
            } else {
              setMyAllowedSections(rec.allowedSections);
            }
          })
          .catch(() => {
            setMyAllowedSections([]);
          });
      }
    });
    return unsub;
  }, []);

  // Load permissions immediately if user becomes verified via refresh button
  const fbUid = fbUser?.uid || '';
  useEffect(() => {
    if (!fbUser || !isEmailVerified) return;
    const email = (fbUser.email || '').toLowerCase();
    if (email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      setMyAllowedSections(['*']);
    } else if (myAllowedSections === null) {
      getMyAccessRecord(email)
        .then((rec) => {
          if (!rec.found) {
            setMyAllowedSections([]);
            setSyncState('permission-denied');
          } else {
            setMyAllowedSections(rec.allowedSections);
          }
        })
        .catch(() => {
          setMyAllowedSections([]);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fbUid, isEmailVerified]);

  // Subscribe to real-time Firestore workspaceDocs when signed in & verified
  const canAutoSeed = isBootstrappedAdmin || Boolean(myAllowedSections?.includes('*'));
  useEffect(() => {
    if (!fbUid || !isEmailVerified) return;
    setSyncState('connecting');
    const unsub = subscribeWorkspaceSections(
      (docsMap, versions, count) => {
        setCloudDocCount(count);
        if (count === 0) {
          cloudVersionsRef.current = versions;
          cloudReadyRef.current = false;
          if (canAutoSeed && !autoSeededRef.current) {
            autoSeededRef.current = true;
            setSyncState('syncing');
            uploadAllSectionsToCloud(stateRef.current, fbUid, versions)
              .then((uploaded) => {
                lastCloudPayloadsRef.current = { ...lastCloudPayloadsRef.current, ...uploaded };
                cloudReadyRef.current = true;
                setCloudDocCount(WORKSPACE_SECTION_KEYS.length);
                setLastSyncedLabel(
                  new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                );
                setSyncState('synced');
              })
              .catch(() => {
                autoSeededRef.current = false;
                setSyncState('empty-cloud');
              });
          } else {
            setSyncState('empty-cloud');
          }
          return;
        }

        // Only apply cloud updates for sections that do NOT have unsaved or in-flight local edits.
        const current = stateRef.current;
        const { isFullCloudAdmin: fullAdmin, myAllowedSections: allowed } = authPermRef.current;
        const safeDocsMap: Partial<Record<WorkspaceSectionKey, string>> = {};
        let hasPendingLocal = false;

        for (const key of WORKSPACE_SECTION_KEYS) {
          const incomingPayload = docsMap[key];
          if (incomingPayload === undefined) continue;

          const editable = canUserEditSection(fullAdmin, allowed, key);
          const localPayload = extractSectionPayload(current, key);
          const cachedPayload = lastCloudPayloadsRef.current[key];
          const isDirty =
            cloudReadyRef.current &&
            editable &&
            (dirtySectionsRef.current.has(key) ||
              inFlightSectionsRef.current.has(key) ||
              (cachedPayload !== undefined && localPayload !== cachedPayload));

          if (isDirty) {
            hasPendingLocal = true;
            if (!inFlightSectionsRef.current.has(key) && versions[key] !== undefined) {
              cloudVersionsRef.current[key] = Math.max(
                cloudVersionsRef.current[key] || 0,
                versions[key] || 0
              );
            }
            continue;
          }

          lastCloudPayloadsRef.current[key] = incomingPayload;
          if (versions[key] !== undefined) {
            cloudVersionsRef.current[key] = versions[key];
          }
          safeDocsMap[key] = incomingPayload;
        }

        cloudReadyRef.current = true;
        if (Object.keys(safeDocsMap).length > 0) {
          setState((prev) => applyCloudSections(prev, safeDocsMap));
        }
        if (!hasPendingLocal) {
          setLastSyncedLabel(
            new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
          );
          setSyncState('synced');
        }
      },
      (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        cloudReadyRef.current = false;
        if (msg.toLowerCase().includes('permission')) {
          setSyncState('permission-denied');
        } else {
          setSyncState('error');
        }
      }
    );
    return () => {
      unsub();
    };
  }, [fbUid, isEmailVerified, canAutoSeed]);

  // Automatic real-time push to Firestore (550ms debounce, only changed & permitted sections)
  useEffect(() => {
    if (!fbUid || !isEmailVerified || !cloudReadyRef.current) return;
    let newlyDirty = false;
    for (const key of WORKSPACE_SECTION_KEYS) {
      if (!canUserEditSection(isFullCloudAdmin, myAllowedSections, key)) continue;
      const payload = extractSectionPayload(state, key);
      if (lastCloudPayloadsRef.current[key] !== payload) {
        dirtySectionsRef.current.add(key);
        newlyDirty = true;
      }
    }
    if (!newlyDirty && dirtySectionsRef.current.size === 0) return;

    if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    pushTimerRef.current = window.setTimeout(() => {
      const latestState = stateRef.current;
      const { isFullCloudAdmin: fullAdmin, myAllowedSections: allowed } = authPermRef.current;
      const toPush: { key: WorkspaceSectionKey; payload: string }[] = [];

      for (const key of Array.from(dirtySectionsRef.current)) {
        if (!canUserEditSection(fullAdmin, allowed, key)) {
          dirtySectionsRef.current.delete(key);
          continue;
        }
        if (inFlightSectionsRef.current.has(key)) continue;
        const payload = extractSectionPayload(latestState, key);
        if (lastCloudPayloadsRef.current[key] === payload) {
          dirtySectionsRef.current.delete(key);
          continue;
        }
        toPush.push({ key, payload });
      }
      if (toPush.length === 0) return;

      setSyncState('syncing');
      toPush.forEach(({ key }) => inFlightSectionsRef.current.add(key));

      Promise.all(
        toPush.map(async ({ key, payload }) => {
          const nextVer = (cloudVersionsRef.current[key] || 0) + 1;
          try {
            await saveSectionToCloud(key, payload, fbUid, nextVer);
            lastCloudPayloadsRef.current[key] = payload;
            cloudVersionsRef.current[key] = nextVer;
            const currentPayload = extractSectionPayload(stateRef.current, key);
            if (currentPayload === payload) {
              dirtySectionsRef.current.delete(key);
            }
          } finally {
            inFlightSectionsRef.current.delete(key);
          }
        })
      )
        .then(() => {
          setLastSyncedLabel(
            new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
          );
          setSyncState(dirtySectionsRef.current.size > 0 ? 'syncing' : 'synced');
        })
        .catch((err) => {
          // Clear failed keys from dirty set so UI doesn't loop forever; user sees the exact reason.
          toPush.forEach(({ key }) => dirtySectionsRef.current.delete(key));
          const msg = err instanceof Error ? err.message : String(err);
          const lower = msg.toLowerCase();
          toast(
            lower.includes('permission')
              ? 'Perubahan pada menu ini tidak diizinkan untuk akunmu.'
              : lower.includes('245 kb') || lower.includes('melebihi batas')
              ? msg
              : `Gagal menyinkronkan ke cloud: ${msg.slice(0, 110)}`,
            'error'
          );
          setSyncState(lower.includes('permission') ? 'synced' : 'error');
        });
    }, 550);

    return () => {
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    };
  }, [state, fbUid, isFullCloudAdmin, myAllowedSections, toast]);

  // Apply dynamic theme CSS variables
  useEffect(() => {
    const t = state.theme;
    const root = document.documentElement.style;
    root.setProperty('--c-primary', t.primary);
    root.setProperty('--c-primary-ink', getContrastInk(t.primary));
    root.setProperty('--c-secondary', t.secondary);
    root.setProperty('--c-secondary-ink', getContrastInk(t.secondary));
    root.setProperty('--c-accent', t.accent);
    root.setProperty('--c-accent-ink', getContrastInk(t.accent));
    root.setProperty('--c-bg', t.bg);
    root.setProperty('--c-surface', hexToRgbTuple(t.surface));
    root.setProperty('--c-surface-alpha', String(t.surfaceAlpha));
    root.setProperty('--c-text', t.text);
    root.setProperty('--c-muted', t.muted);
    root.setProperty('--c-border', hexToRgba(t.text, 0.12));
    root.setProperty('--radius-card', `${t.radius}px`);
    root.setProperty('--wp-blur', `${t.wallpaperBlur}px`);
    root.setProperty('--wp-dim', String(t.wallpaperDim));
  }, [state.theme]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setThemeOpen(false);
        setSidebarOpen(false);
        setAdminLoginOpen(false);
        setSiteModalOpen(false);
        setSlideManagerOpen(false);
        setMenuMgrOpen(false);
        setMenuFormOpen(false);
        setAboutOpen(false);
        setCloudModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleMenus = useMemo(
    () => state.menus.filter((m) => m.visible || isAdmin),
    [state.menus, isAdmin]
  );

  const groupedMenus = useMemo(() => {
    const groups: { name: string; items: TcMenuItem[] }[] = [];
    visibleMenus.forEach((m) => {
      const gName = m.group || 'Lainnya';
      let existing = groups.find((g) => g.name === gName);
      if (!existing) {
        existing = { name: gName, items: [] };
        groups.push(existing);
      }
      existing.items.push(m);
    });
    return groups;
  }, [visibleMenus]);

  const activeMenu =
    state.menus.find((m) => m.id === activeView) || state.menus[0];

  const todayId = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date());
    } catch {
      return '';
    }
  }, []);

  const updateTheme = (patch: Partial<TcThemeSettings>) => {
    setState((prev) => ({ ...prev, theme: { ...prev.theme, ...patch } }));
  };

  const applyPalette = (pal: TcColorPalette) => {
    setState((prev) => ({
      ...prev,
      theme: {
        ...prev.theme,
        paletteId: pal.id,
        primary: pal.primary,
        secondary: pal.secondary,
        accent: pal.accent,
        bg: pal.bg,
        surface: pal.surface,
        text: pal.text,
        muted: pal.muted,
        wallpaper: prev.theme.wallpaper === 'custom' ? 'custom' : pal.wallpaper,
      },
    }));
    toast(`Palet "${pal.name}" diterapkan!`, 'success');
  };

  const handleBackupJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `backup-arsip-pddk-tc-sv-ipb-${dateTag}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Backup JSON berhasil diunduh.', 'success');
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Partial<TcArchiveState>;
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.members)) {
          toast('Format file JSON backup tidak valid.', 'error');
          return;
        }
        const fallback = createDefaultState();
        setState({
          ...fallback,
          ...parsed,
          site: { ...fallback.site, ...(parsed.site || {}) },
          theme: { ...fallback.theme, ...(parsed.theme || {}) },
          letterFormat: { ...fallback.letterFormat, ...(parsed.letterFormat || {}) },
          menus: Array.isArray(parsed.menus) && parsed.menus.length ? parsed.menus : fallback.menus,
        });
        toast('Data berhasil dipulihkan dari Backup JSON!', 'success');
      } catch {
        toast('Gagal membaca file JSON backup.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveMenu = (menu: TcMenuItem, isNew: boolean) => {
    setState((prev) => {
      if (!isNew) {
        return {
          ...prev,
          menus: prev.menus.map((m) => (m.id === menu.id ? menu : m)),
        };
      }
      const nextCustom: Record<string, TcCustomPageData> = { ...prev.customPages };
      if (menu.type === 'custom-table') {
        nextCustom[menu.id] = { columns: ['Judul', 'Kategori', 'Keterangan', 'Tautan'], rows: [] };
      } else if (menu.type === 'custom-cards') {
        nextCustom[menu.id] = { cards: [] };
      } else if (menu.type === 'custom-notes') {
        nextCustom[menu.id] = { notes: [] };
      } else if (menu.type === 'custom-embed') {
        nextCustom[menu.id] = { embedUrl: '', openUrl: '', caption: menu.desc || menu.label };
      }
      return {
        ...prev,
        menus: [...prev.menus, menu],
        customPages: nextCustom,
      };
    });
    if (isNew) {
      setActiveView(menu.id);
      toast(`Halaman "${menu.label}" berhasil dibuat!`, 'success');
    } else {
      toast(`Menu "${menu.label}" diperbarui.`, 'success');
    }
  };

  const updateCustomPage = (pageId: string, data: TcCustomPageData) => {
    setState((prev) => ({
      ...prev,
      customPages: { ...prev.customPages, [pageId]: data },
    }));
  };

  const navigate = (id: string) => {
    setActiveView(id);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderMainContent = () => {
    switch (activeMenu.type) {
      case 'dashboard':
        return (
          <DashboardView
            state={state}
            isAdmin={canEdit('site')}
            onNavigate={navigate}
            onOpenSiteSettings={() => {
              setSiteModalKey((k) => k + 1);
              setSiteModalOpen(true);
            }}
            onOpenSlideManager={() => setSlideManagerOpen(true)}
            onSaveDashboardLayout={(order, subOrders) => {
              setState((prev) => ({
                ...prev,
                site: {
                  ...prev.site,
                  dashboardOrder: order,
                  dashboardSubOrders: subOrders,
                },
              }));
            }}
            onToast={toast}
          />
        );
      case 'proker':
        return (
          <ProkerView
            state={state}
            isAdmin={canEdit('prokers')}
            driveToken={calendarToken}
            userEmail={fbUser?.email || ''}
            onConnectDrive={async () => {
              const { accessToken } = await signInWithGooglePopup();
              setCalendarToken(accessToken);
              if (accessToken) {
                toast('Google Drive berhasil terhubung!', 'success');
              }
              return accessToken;
            }}
            onDriveTokenExpired={() => {
              clearCalendarAccessToken();
              setCalendarToken(null);
            }}
            onSaveProker={(p, isNew) => {
              setState((prev) => syncFromProkerSave(prev, p, isNew));
              toast(
                isNew
                  ? 'Program kerja ditambahkan & disinkronkan ke Panitia/Kalender.'
                  : 'Program kerja diperbarui & tersinkron ke Panitia/Kalender.',
                'success'
              );
            }}
            onDeleteProker={(id) => {
              setState((prev) => syncFromProkerDelete(prev, id));
              toast('Program kerja dihapus (timeline terkait ikut dibersihkan).', 'info');
            }}
            onSaveFootnote={(txt) => {
              setState((prev) => ({ ...prev, prokerFootnote: txt }));
              toast('Catatan diperbarui.', 'success');
            }}
            onNavigate={navigate}
            onSyncAll={() => {
              setState((prev) => syncAllLinkedProkers(prev).nextState);
              toast('Program Kerja, Struktur Panitia & Kalender Departemen tersinkron!', 'success');
            }}
            onToast={toast}
          />
        );
      case 'pengurus':
        return (
          <PengurusView
            state={state}
            isAdmin={canEdit('members')}
            driveToken={calendarToken}
            onConnectDrive={async () => {
              const { accessToken } = await signInWithGooglePopup();
              setCalendarToken(accessToken);
              if (accessToken) toast('Google Drive berhasil terhubung!', 'success');
              return accessToken;
            }}
            onDriveTokenExpired={() => {
              clearCalendarAccessToken();
              setCalendarToken(null);
            }}
            onSaveMember={(m, isNew) => {
              setState((prev) => ({
                ...prev,
                members: isNew ? [...prev.members, m] : prev.members.map((x) => (x.id === m.id ? m : x)),
              }));
              toast(isNew ? 'Anggota baru ditambahkan.' : 'Data anggota diperbarui.', 'success');
            }}
            onDeleteMember={(id) => {
              setState((prev) => ({ ...prev, members: prev.members.filter((x) => x.id !== id) }));
              toast('Anggota dihapus.', 'info');
            }}
            onToast={toast}
          />
        );
      case 'birthday':
        return (
          <BirthdayView
            state={state}
            isAdmin={canEdit('members')}
            calendarToken={calendarToken}
            userEmail={fbUser?.email || ''}
            onConnectCalendar={async () => {
              const { accessToken } = await signInWithGooglePopup();
              setCalendarToken(accessToken);
              if (accessToken) {
                toast('Google Calendar & Drive berhasil terhubung!', 'success');
              }
              return accessToken;
            }}
            onCalendarTokenExpired={() => {
              clearCalendarAccessToken();
              setCalendarToken(null);
            }}
            onSaveMember={(m) => {
              setState((prev) => ({
                ...prev,
                members: prev.members.map((x) => (x.id === m.id ? m : x)),
              }));
              toast('Data ulang tahun diperbarui.', 'success');
            }}
            onToast={toast}
          />
        );
      case 'stnk':
        return (
          <StnkView
            state={state}
            isAdmin={canEdit('members')}
            driveToken={calendarToken}
            onConnectDrive={async () => {
              const { accessToken } = await signInWithGooglePopup();
              setCalendarToken(accessToken);
              if (accessToken) {
                toast('Google Drive berhasil terhubung!', 'success');
              }
              return accessToken;
            }}
            onDriveTokenExpired={() => {
              clearCalendarAccessToken();
              setCalendarToken(null);
            }}
            onSaveWinner={(winner, isNew) => {
              setState((prev) => ({
                ...prev,
                stnkWinners: isNew
                  ? [winner, ...(prev.stnkWinners || [])]
                  : (prev.stnkWinners || []).map((x) => (x.id === winner.id ? winner : x)),
              }));
              toast(
                isNew ? 'Pemenang STNK berhasil ditambahkan!' : 'Data pemenang STNK diperbarui.',
                'success'
              );
            }}
            onDeleteWinner={(id) => {
              setState((prev) => ({
                ...prev,
                stnkWinners: (prev.stnkWinners || []).filter((x) => x.id !== id),
              }));
              toast('Data pemenang STNK dihapus.', 'info');
            }}
            onSaveTransparency={(url, note) => {
              setState((prev) => ({
                ...prev,
                stnkTransparencyUrl: url,
                stnkTransparencyNote: note,
              }));
              toast('Link dokumen transparansi penilaian disimpan!', 'success');
            }}
            onToast={toast}
          />
        );
      case 'kalender-dept':
        return (
          <DeptCalendarView
            state={state}
            isAdmin={canEdit('calendars')}
            onSaveDeptEvent={(ev, isNew) => {
              setState((prev) => syncFromDeptEventSave(prev, ev, isNew));
              toast(
                ev.prokerId && ev.category === 'Proker'
                  ? 'Timeline disimpan & ikut memperbarui Proker serta Struktur Panitia!'
                  : isNew
                  ? 'Timeline ditambahkan ke Kalender Departemen!'
                  : 'Timeline departemen diperbarui.',
                'success'
              );
            }}
            onDeleteDeptEvent={(id) => {
              setState((prev) => syncFromDeptEventDelete(prev, id));
              toast('Timeline dihapus.', 'info');
            }}
            onNavigate={navigate}
            onToast={toast}
          />
        );
      case 'kalender':
        return (
          <KalenderView
            state={state}
            isAdmin={canEdit('calendars')}
            onOpenDeptCalendar={() => navigate('kalender-dept')}
            onSelectSemester={(id) => setState((prev) => ({ ...prev, activeSemesterId: id }))}
            onAddSemester={(sem) => {
              setState((prev) => ({
                ...prev,
                calendars: [sem, ...prev.calendars],
                activeSemesterId: sem.id,
              }));
              toast(`Semester "${sem.name}" ditambahkan.`, 'success');
            }}
            onSaveEvent={(semId, ev, isNew) => {
              setState((prev) => ({
                ...prev,
                calendars: prev.calendars.map((c) =>
                  c.id !== semId
                    ? c
                    : { ...c, events: isNew ? [...c.events, ev] : c.events.map((e) => (e.id === ev.id ? ev : e)) }
                ),
              }));
              toast(isNew ? 'Agenda ditambahkan.' : 'Agenda diperbarui.', 'success');
            }}
            onDeleteEvent={(semId, evId) => {
              setState((prev) => ({
                ...prev,
                calendars: prev.calendars.map((c) =>
                  c.id !== semId ? c : { ...c, events: c.events.filter((e) => e.id !== evId) }
                ),
              }));
              toast('Agenda dihapus.', 'info');
            }}
            onSaveReplacement={(semId, rp) => {
              setState((prev) => ({
                ...prev,
                calendars: prev.calendars.map((c) =>
                  c.id !== semId ? c : { ...c, replacements: [...c.replacements, rp] }
                ),
              }));
              toast('Jadwal kuliah pengganti ditambahkan.', 'success');
            }}
            onDeleteReplacement={(semId, rpId) => {
              setState((prev) => ({
                ...prev,
                calendars: prev.calendars.map((c) =>
                  c.id !== semId ? c : { ...c, replacements: c.replacements.filter((r) => r.id !== rpId) }
                ),
              }));
            }}
            onSaveGraduation={(semId, gr) => {
              setState((prev) => ({
                ...prev,
                calendars: prev.calendars.map((c) =>
                  c.id !== semId ? c : { ...c, graduations: [...c.graduations, gr] }
                ),
              }));
              toast('Jadwal wisuda ditambahkan.', 'success');
            }}
            onDeleteGraduation={(semId, grId) => {
              setState((prev) => ({
                ...prev,
                calendars: prev.calendars.map((c) =>
                  c.id !== semId ? c : { ...c, graduations: c.graduations.filter((g) => g.id !== grId) }
                ),
              }));
            }}
          />
        );
      case 'surat':
        return (
          <SuratView
            state={state}
            isAdmin={canEdit('letters')}
            onSaveLetter={(l, isNew) => {
              setState((prev) => ({
                ...prev,
                letters: isNew ? [l, ...prev.letters] : prev.letters.map((x) => (x.id === l.id ? l : x)),
              }));
              toast(isNew ? 'Surat dicatat!' : 'Data surat diperbarui.', 'success');
            }}
            onDeleteLetter={(id) => {
              setState((prev) => ({ ...prev, letters: prev.letters.filter((x) => x.id !== id) }));
              toast('Catatan surat dihapus.', 'info');
            }}
            onSaveFormat={(prefix, year) => {
              setState((prev) => ({ ...prev, letterFormat: { prefix, year } }));
              toast('Format nomor surat diperbarui.', 'success');
            }}
            onToast={toast}
          />
        );
      case 'absensi':
        return (
          <AbsensiView
            state={state}
            isAdmin={canEdit('attendance')}
            onToggleIncludeSc={() =>
              setState((prev) => ({ ...prev, includeScInAttendance: !prev.includeScInAttendance }))
            }
            onAddMeetingCol={(label) => {
              setState((prev) => ({
                ...prev,
                attendanceCols: prev.attendanceCols.includes(label)
                  ? prev.attendanceCols
                  : [...prev.attendanceCols, label],
              }));
              toast(`Kolom "${label}" ditambahkan.`, 'success');
            }}
            onCycleAttendance={(memberId, colName) => {
              const order = ['', 'H', 'I', 'S', 'A'];
              setState((prev) => {
                const memRec = { ...(prev.attendanceRecords[memberId] || {}) };
                const idx = order.indexOf(memRec[colName] || '');
                memRec[colName] = order[(idx + 1) % order.length];
                return {
                  ...prev,
                  attendanceRecords: { ...prev.attendanceRecords, [memberId]: memRec },
                };
              });
            }}
            onToast={toast}
          />
        );
      case 'panitia':
        return (
          <PanitiaView
            state={state}
            isAdmin={canEdit('committees')}
            onAddPeriod={(period) => {
              setState((prev) => ({ ...prev, committees: [...prev.committees, period] }));
              toast('Periode kepanitiaan ditambahkan.', 'success');
            }}
            onAddRole={(periodId, programId, roleTitle, whatsapp, person) => {
              const newRoleId = uid('r');
              setState((prev) => {
                const next = {
                  ...prev,
                  committees: prev.committees.map((p) =>
                    p.id !== periodId
                      ? p
                      : {
                          ...p,
                          programs: p.programs.map((pr) =>
                            pr.id !== programId
                              ? pr
                              : {
                                  ...pr,
                                  roles: [
                                    ...pr.roles,
                                    {
                                      id: newRoleId,
                                      title: roleTitle,
                                      person: person || '',
                                      whatsapp: whatsapp || '',
                                    },
                                  ],
                                }
                          ),
                        }
                  ),
                };
                return person ? syncFromCommitteeRoleAssign(next, periodId, programId, newRoleId, person) : next;
              });
              toast('Posisi panitia ditambahkan.', 'success');
            }}
            onAssignRole={(periodId, programId, roleId, person) => {
              setState((prev) => syncFromCommitteeRoleAssign(prev, periodId, programId, roleId, person));
            }}
            onUpdateRole={(periodId, programId, roleId, patch) => {
              setState((prev) => {
                let next = {
                  ...prev,
                  committees: prev.committees.map((p) =>
                    p.id !== periodId
                      ? p
                      : {
                          ...p,
                          programs: p.programs.map((pr) =>
                            pr.id !== programId
                              ? pr
                              : {
                                  ...pr,
                                  roles: pr.roles.map((r) =>
                                    r.id !== roleId
                                      ? r
                                      : {
                                          ...r,
                                          ...(patch.title !== undefined ? { title: patch.title } : {}),
                                          ...(patch.whatsapp !== undefined ? { whatsapp: patch.whatsapp } : {}),
                                          ...(patch.person !== undefined ? { person: patch.person } : {}),
                                        }
                                  ),
                                }
                          ),
                        }
                  ),
                };
                if (patch.person !== undefined) {
                  next = syncFromCommitteeRoleAssign(next, periodId, programId, roleId, patch.person);
                }
                return next;
              });
              toast('Data posisi & kontak panitia diperbarui.', 'success');
            }}
            onDeleteRole={(periodId, programId, roleId) => {
              setState((prev) => ({
                ...prev,
                committees: prev.committees.map((p) =>
                  p.id !== periodId
                    ? p
                    : {
                        ...p,
                        programs: p.programs.map((pr) =>
                          pr.id !== programId
                            ? pr
                            : { ...pr, roles: pr.roles.filter((r) => r.id !== roleId) }
                        ),
                      }
                ),
              }));
              toast('Posisi panitia dihapus.', 'success');
            }}
            onReorderRoles={(periodId, programId, nextRoles) => {
              setState((prev) => ({
                ...prev,
                committees: prev.committees.map((p) =>
                  p.id !== periodId
                    ? p
                    : {
                        ...p,
                        programs: p.programs.map((pr) =>
                          pr.id !== programId ? pr : { ...pr, roles: nextRoles }
                        ),
                      }
                ),
              }));
            }}
            onReorderPrograms={(periodId, nextPrograms) => {
              setState((prev) => ({
                ...prev,
                committees: prev.committees.map((p) =>
                  p.id !== periodId ? p : { ...p, programs: nextPrograms }
                ),
              }));
            }}
            onDeleteProgram={(periodId, programId) => {
              setState((prev) => ({
                ...prev,
                committees: prev.committees.map((p) =>
                  p.id !== periodId
                    ? p
                    : { ...p, programs: p.programs.filter((pr) => pr.id !== programId) }
                ),
              }));
              toast('Kotak kepanitiaan dihapus.', 'success');
            }}
            onUpdateProgramTimeline={(periodId, programId, patch) => {
              setState((prev) => syncFromCommitteeTimelineEdit(prev, periodId, programId, patch));
              toast('Timeline diperbarui & disinkronkan ke Proker serta Kalender Departemen!', 'success');
            }}
            onSyncAll={() => {
              setState((prev) => syncAllLinkedProkers(prev).nextState);
              toast('Seluruh proker berhasil disinkronkan ke Struktur Panitia & Kalender!', 'success');
            }}
            onNavigate={navigate}
          />
        );
      case 'guidejob':
        return (
          <GuideJobView
            state={state}
            isAdmin={canEdit('jobGuides')}
            onSaveJobGuide={(item, isNew) => {
              setState((prev) => ({
                ...prev,
                jobGuides: isNew
                  ? [item, ...(prev.jobGuides || [])]
                  : (prev.jobGuides || []).map((x) => (x.id === item.id ? item : x)),
              }));
              toast(isNew ? 'Guide Job baru ditambahkan!' : 'Guide Job diperbarui!', 'success');
            }}
            onDeleteJobGuide={(id) => {
              setState((prev) => ({
                ...prev,
                jobGuides: (prev.jobGuides || []).filter((x) => x.id !== id),
              }));
              toast('Guide Job dihapus.', 'info');
            }}
            onToast={toast}
          />
        );
      case 'notulensi':
        return (
          <NotulensiView
            state={state}
            isAdmin={canEdit('notulensi')}
            onSaveNotulensi={(item) => {
              setState((prev) => ({
                ...prev,
                notulensi: prev.notulensi.map((n) => (n.id === item.id ? item : n)),
              }));
              toast('Notulensi disimpan.', 'success');
            }}
            onAddNotulensi={(item) => {
              setState((prev) => ({ ...prev, notulensi: [...prev.notulensi, item] }));
              toast('Notulensi baru ditambahkan.', 'success');
            }}
          />
        );
      case 'arsip':
        return (
          <ArsipView
            state={state}
            isAdmin={canEdit('guides') || canEdit('archivePeriods')}
            driveToken={calendarToken}
            userEmail={fbUser?.email || ''}
            onConnectDrive={async () => {
              const { accessToken } = await signInWithGooglePopup();
              setCalendarToken(accessToken);
              if (accessToken) {
                toast('Google Drive berhasil terhubung!', 'success');
              }
              return accessToken;
            }}
            onDriveTokenExpired={() => {
              clearCalendarAccessToken();
              setCalendarToken(null);
            }}
            onSaveGuide={(g, isNew) => {
              setState((prev) => ({
                ...prev,
                guides: isNew ? [...prev.guides, g] : prev.guides.map((x) => (x.id === g.id ? g : x)),
              }));
              toast(isNew ? 'Panduan ditambahkan.' : 'Panduan diperbarui.', 'success');
            }}
            onAddPeriod={(period) => {
              setState((prev) => ({ ...prev, archivePeriods: [...prev.archivePeriods, period] }));
              toast('Periode arsip baru ditambahkan.', 'success');
            }}
            onSaveItem={(periodId, item, isNew) => {
              setState((prev) => ({
                ...prev,
                archivePeriods: prev.archivePeriods.map((ap) =>
                  ap.id !== periodId
                    ? ap
                    : {
                        ...ap,
                        items: isNew ? [...ap.items, item] : ap.items.map((x) => (x.id === item.id ? item : x)),
                      }
                ),
              }));
              toast('Item arsip disimpan.', 'success');
            }}
            onDeleteItem={(periodId, itemId) => {
              setState((prev) => ({
                ...prev,
                archivePeriods: prev.archivePeriods.map((ap) =>
                  ap.id !== periodId ? ap : { ...ap, items: ap.items.filter((x) => x.id !== itemId) }
                ),
              }));
              toast('Item arsip dihapus.', 'info');
            }}
            onToast={toast}
          />
        );
      case 'custom-table':
        return (
          <CustomTableView
            menu={activeMenu}
            data={(state.customPages[activeMenu.id] as TcCustomTableData) || { columns: ['Kolom 1', 'Kolom 2'], rows: [] }}
            isAdmin={canEdit('customPages')}
            onChange={(d) => updateCustomPage(activeMenu.id, d)}
            onToast={toast}
          />
        );
      case 'custom-cards':
        return (
          <CustomCardsView
            data={(state.customPages[activeMenu.id] as TcCustomCardsData) || { cards: [] }}
            isAdmin={canEdit('customPages')}
            onChange={(d) => updateCustomPage(activeMenu.id, d)}
          />
        );
      case 'custom-notes':
        return (
          <CustomNotesView
            data={(state.customPages[activeMenu.id] as TcCustomNotesData) || { notes: [] }}
            isAdmin={canEdit('customPages')}
            onChange={(d) => updateCustomPage(activeMenu.id, d)}
          />
        );
      case 'custom-embed':
        return (
          <CustomEmbedView
            data={(state.customPages[activeMenu.id] as TcCustomEmbedData) || { embedUrl: '', openUrl: '', caption: '' }}
            isAdmin={canEdit('customPages')}
            onChange={(d) => updateCustomPage(activeMenu.id, d)}
          />
        );
      default:
        return null;
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b theme-border flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
        >
          <SiteLogo
            logoUrl={state.site.logoUrl}
            logoEmoji={state.site.logoEmoji}
            title={state.site.title}
          />
          <div className="min-w-0">
            <p className="font-extrabold text-sm leading-tight truncate">{state.site.title}</p>
            <p className="text-[11px] theme-muted truncate">{state.site.subtitle}</p>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {groupedMenus.map((grp) => (
          <div key={grp.name} className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-widest theme-muted opacity-80">
              {grp.name}
            </p>
            {grp.items.map((m) => {
              const active = m.id === activeMenu.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => navigate(m.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    active ? 'nav-item-active font-bold' : 'hover:bg-black/[0.06]'
                  } ${!m.visible ? 'opacity-50' : ''}`}
                >
                  <TcIcon name={m.icon} className="w-4 h-4 shrink-0" />
                  <span className="truncate flex-1 text-left">{m.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t theme-border space-y-2">
        {canEdit('menus') && (
          <button
            type="button"
            onClick={() => setMenuMgrOpen(true)}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border theme-border hover:bg-black/5 text-[11px] font-bold cursor-pointer"
          >
            <LayoutList className="w-3.5 h-3.5" /> Kelola Menu
          </button>
        )}
        <button
          type="button"
          onClick={() => setCloudModalOpen(true)}
          className="w-full px-3 py-2 rounded-xl bg-black/[0.03] hover:bg-black/[0.06] text-[11px] flex items-center justify-between cursor-pointer transition"
        >
          <span className="theme-muted font-medium">Akses</span>
          <span
            className={`font-bold px-2 py-0.5 rounded-full text-[10px] truncate max-w-[140px] ${
              isFullAdmin
                ? 'btn-secondary'
                : fbUser && myAllowedSections && myAllowedSections.length > 0
                ? 'bg-[var(--c-primary)]/45'
                : 'bg-black/8 theme-muted'
            }`}
          >
            {isBootstrappedAdmin
              ? 'Admin Utama'
              : isFullAdmin
              ? 'Admin Penuh'
              : fbUser
              ? myAllowedSections && myAllowedSections.length > 0
                ? `${myAllowedSections.length} Menu`
                : 'Hanya Lihat'
              : 'Pengunjung'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen relative">
      {/* Dynamic Wallpaper Layers */}
      <div id="wallpaper-layer" style={getWallpaperStyle(state.theme)} />
      <div id="wallpaper-overlay" />

      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen p-3">
          <div className="glass-card h-full overflow-hidden">{sidebarContent}</div>
        </aside>

        {/* Mobile Drawer */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 lg:hidden bg-black/40 backdrop-blur-xs"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setSidebarOpen(false);
            }}
          >
            <aside className="w-72 max-w-[82vw] h-full theme-surface-solid shadow-2xl border-r theme-border animate-in">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col p-3 lg:pl-1 lg:pr-4 gap-3.5">
          {/* Topbar */}
          <header className="sticky top-3 z-30 glass-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl border theme-border hover:bg-black/5 cursor-pointer"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
                    {activeMenu.label}
                  </h1>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--c-primary)]/45 shrink-0">
                    {state.site.periodeBadge}
                  </span>
                </div>
                {activeMenu.desc && (
                  <p className="text-[11px] theme-muted truncate">{activeMenu.desc}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="px-3 py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                title="Cari Cepat (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cari</span>
                <kbd className="hidden md:inline text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/8 theme-muted">
                  Ctrl+K
                </kbd>
              </button>
              <button
                type="button"
                onClick={() => setCloudModalOpen(true)}
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                  syncState === 'synced'
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700'
                    : syncState === 'syncing' || syncState === 'connecting'
                    ? 'border-[var(--c-secondary)]/40 bg-[var(--c-secondary)]/12 text-[var(--c-secondary)]'
                    : syncState === 'empty-cloud' || syncState === 'unverified'
                    ? 'border-amber-500/40 bg-amber-500/12 text-amber-800'
                    : 'theme-border hover:bg-black/5'
                }`}
                title="Sinkronisasi Firebase Firestore"
              >
                {syncState === 'syncing' || syncState === 'connecting' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : syncState === 'synced' || syncState === 'empty-cloud' ? (
                  <Cloud className="w-3.5 h-3.5" />
                ) : (
                  <CloudOff className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline">
                  {syncState === 'synced'
                    ? 'Tersinkron'
                    : syncState === 'syncing' || syncState === 'connecting'
                    ? 'Menyimpan...'
                    : syncState === 'empty-cloud'
                    ? 'Menyiapkan...'
                    : syncState === 'unverified'
                    ? 'Verifikasi'
                    : 'Akun / Cloud'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setThemeOpen(true)}
                className="px-3 py-2 rounded-xl btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tema</span>
              </button>
              {!fbUser && (
                isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdmin(false);
                      toast('Mode Admin dinonaktifkan.', 'info');
                    }}
                    className="px-3 py-2 rounded-xl btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Admin Lokal</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAdminLoginOpen(true)}
                    className="px-3 py-2 rounded-xl border theme-border hover:bg-black/5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Masuk Admin</span>
                  </button>
                )
              )}
            </div>
          </header>

          {/* Admin / Restricted Access Ribbon */}
          {isFullAdmin ? (
            <div className="glass-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border-l-4 border-l-[var(--c-secondary)] animate-in">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSiteModalKey((k) => k + 1);
                    setSiteModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" /> Identitas Web
                </button>
                <button
                  type="button"
                  onClick={() => setMenuMgrOpen(true)}
                  className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <LayoutList className="w-3.5 h-3.5" /> Kelola Menu
                </button>
                {isBootstrappedAdmin && (
                  <button
                    type="button"
                    onClick={() => setCloudModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl btn-secondary font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Atur Akses Akun
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleBackupJson}
                  className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Backup JSON
                </button>
                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Restore
                </button>
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleRestoreFile}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="px-3 py-1.5 rounded-xl border border-[#BA0001]/35 text-[#BA0001] hover:bg-[#BA0001]/10 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Data
                </button>
                {!fbUser && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdmin(false);
                      toast('Keluar dari Mode Admin.', 'info');
                    }}
                    className="px-3 py-1.5 rounded-xl border theme-border hover:bg-black/5 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Keluar
                  </button>
                )}
              </div>
            </div>
          ) : fbUser && myAllowedSections && myAllowedSections.length > 0 ? (
            <div className="glass-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border-l-4 border-l-[var(--c-primary)] animate-in">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--c-secondary)]" />
                <p className="truncate sm:whitespace-normal">
                  <strong className="font-bold">Akses Edit Aktif:</strong>{' '}
                  {myAllowedSections
                    .map((k) => SECTION_PERMISSION_META.find((m) => m.key === k)?.label || k)
                    .join(', ')}{' '}
                  <span className="theme-muted">· Tersimpan otomatis ke database</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCloudModalOpen(true)}
                className="px-2.5 py-1 rounded-lg border theme-border hover:bg-black/5 text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                Detail Akun
              </button>
            </div>
          ) : fbUser && !isEmailVerified ? (
            <div className="glass-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border-l-4 border-l-amber-500 animate-in">
              <p className="truncate sm:whitespace-normal">
                <strong className="font-bold">Verifikasi email diperlukan</strong> untuk menghubungkan akun <strong>{fbUser.email}</strong> ke database Firestore.
              </p>
              <button
                type="button"
                onClick={() => setCloudModalOpen(true)}
                className="px-3 py-1 rounded-lg btn-secondary text-[11px] font-bold shrink-0 cursor-pointer"
              >
                Cek Verifikasi
              </button>
            </div>
          ) : null}

          {/* Main View */}
          <main className="flex-1">{renderMainContent()}</main>

          {/* Footer */}
          <footer className="glass-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] theme-muted">
            <p>{state.site.footerText}</p>
            <div className="flex items-center gap-3">
              {todayId && <span className="hidden sm:inline">{todayId}</span>}
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="font-semibold hover:underline flex items-center gap-1 cursor-pointer text-[var(--c-text)]"
              >
                <Info className="w-3.5 h-3.5" /> Info Data
              </button>
            </div>
          </footer>
        </div>
      </div>

      {/* Drawers & Modals */}
      <ThemeStudioDrawer
        open={themeOpen}
        theme={state.theme}
        onClose={() => setThemeOpen(false)}
        onChange={updateTheme}
        onApplyPalette={applyPalette}
        onResetTheme={() => {
          const def = createDefaultState().theme;
          setState((prev) => ({ ...prev, theme: def }));
          toast('Tema dikembalikan ke awal.', 'info');
        }}
        onToast={toast}
      />

      <AdminLoginModal
        open={adminLoginOpen}
        correctPin={state.site.adminPin}
        onClose={() => setAdminLoginOpen(false)}
        onSuccess={() => {
          setIsAdmin(true);
          setAdminLoginOpen(false);
          toast('Mode Admin aktif! Sekarang Anda dapat mengedit seluruh data.', 'success');
        }}
        onEmailAuthSuccess={(user, mode) => {
          setAdminLoginOpen(false);
          if (!user.emailVerified) {
            setCloudModalOpen(true);
            toast(
              mode === 'register'
                ? 'Akun berhasil dibuat! Cek emailmu untuk verifikasi.'
                : 'Email belum terverifikasi. Cek kotak masuk / Spam.',
              'info'
            );
          } else {
            toast('Berhasil masuk! Menghubungkan ke database Firestore...', 'success');
          }
        }}
        onGoogleSignIn={async () => {
          try {
            const { accessToken } = await signInWithGooglePopup();
            setCalendarToken(accessToken);
            toast('Berhasil masuk dengan Google!', 'success');
          } catch (err) {
            const msg = err instanceof Error ? err.message : '';
            if (!msg.includes('popup-closed-by-user')) {
              toast(translateFirebaseAuthError(err), 'error');
            }
          }
        }}
      />

      {siteModalOpen && (
        <SiteSettingsModal
          key={siteModalKey}
          open={siteModalOpen}
          site={state.site}
          driveToken={calendarToken}
          onConnectDrive={async () => {
            const { accessToken } = await signInWithGooglePopup();
            setCalendarToken(accessToken);
            if (accessToken) toast('Google Drive berhasil terhubung!', 'success');
            return accessToken;
          }}
          onDriveTokenExpired={() => {
            clearCalendarAccessToken();
            setCalendarToken(null);
          }}
          onOpenSlideManager={() => setSlideManagerOpen(true)}
          onToast={toast}
          onClose={() => setSiteModalOpen(false)}
          onSave={(site) => {
            setState((prev) => ({ ...prev, site }));
            toast('Identitas website disimpan!', 'success');
          }}
        />
      )}

      <SlideManagerModal
        open={slideManagerOpen}
        site={state.site}
        prokers={state.prokers}
        driveToken={calendarToken}
        onConnectDrive={async () => {
          const { accessToken } = await signInWithGooglePopup();
          setCalendarToken(accessToken);
          if (accessToken) toast('Google Drive berhasil terhubung!', 'success');
          return accessToken;
        }}
        onDriveTokenExpired={() => {
          clearCalendarAccessToken();
          setCalendarToken(null);
        }}
        onSaveSlides={(heroSlides) => {
          setState((prev) => ({
            ...prev,
            site: { ...prev.site, heroSlides },
          }));
          toast('Slide gambar Beranda diperbarui!', 'success');
        }}
        onClose={() => setSlideManagerOpen(false)}
        onToast={toast}
      />

      <MenuManagerModal
        open={menuMgrOpen}
        menus={state.menus}
        onClose={() => setMenuMgrOpen(false)}
        onReorder={(idx, dir) => {
          setState((prev) => {
            const list = [...prev.menus];
            const target = idx + dir;
            if (target < 0 || target >= list.length) return prev;
            const tmp = list[idx];
            list[idx] = list[target];
            list[target] = tmp;
            return { ...prev, menus: list };
          });
        }}
        onToggleVisible={(id) => {
          setState((prev) => ({
            ...prev,
            menus: prev.menus.map((m) => (m.id === id ? { ...m, visible: !m.visible } : m)),
          }));
        }}
        onEditMenu={(m) => {
          setEditingMenu(m);
          setMenuFormKey((k) => k + 1);
          setMenuFormOpen(true);
        }}
        onAddMenu={() => {
          setEditingMenu(null);
          setMenuFormKey((k) => k + 1);
          setMenuFormOpen(true);
        }}
        onDeleteMenu={(m) => setDeletingMenu(m)}
      />

      {menuFormOpen && (
        <MenuFormModal
          key={menuFormKey}
          open={menuFormOpen}
          editing={editingMenu}
          onClose={() => setMenuFormOpen(false)}
          onSave={handleSaveMenu}
        />
      )}

      <TcConfirmDialog
        open={!!deletingMenu}
        title="Hapus Menu"
        message={`Hapus menu "${deletingMenu?.label}" dari sidebar?`}
        onCancel={() => setDeletingMenu(null)}
        onConfirm={() => {
          if (deletingMenu) {
            setState((prev) => {
              const nextCustom = { ...prev.customPages };
              delete nextCustom[deletingMenu.id];
              return {
                ...prev,
                menus: prev.menus.filter((m) => m.id !== deletingMenu.id),
                customPages: nextCustom,
              };
            });
            if (activeView === deletingMenu.id) setActiveView('dashboard');
            toast(`Menu "${deletingMenu.label}" dihapus.`, 'info');
          }
          setDeletingMenu(null);
        }}
      />

      <SearchModal
        open={searchOpen}
        state={state}
        onClose={() => setSearchOpen(false)}
        onNavigate={navigate}
      />

      <AboutModal
        open={aboutOpen}
        isAdmin={isFullAdmin}
        onClose={() => setAboutOpen(false)}
        onRequestReset={() => {
          setAboutOpen(false);
          setResetConfirmOpen(true);
        }}
      />

      <TcCloudModal
        open={cloudModalOpen}
        user={fbUser}
        syncState={syncState}
        lastSyncedLabel={lastSyncedLabel}
        cloudDocCount={cloudDocCount}
        isBootstrappedAdmin={isBootstrappedAdmin}
        myAllowedSections={myAllowedSections}
        onClose={() => setCloudModalOpen(false)}
        onSignIn={async () => {
          try {
            const { accessToken } = await signInWithGooglePopup();
            setCalendarToken(accessToken);
            toast('Berhasil masuk dengan Google!', 'success');
          } catch (err) {
            const msg = err instanceof Error ? err.message : '';
            if (!msg.includes('popup-closed-by-user')) {
              toast(translateFirebaseAuthError(err), 'error');
            }
          }
        }}
        onEmailAuthSuccess={(user, mode) => {
          if (!user.emailVerified) {
            toast(
              mode === 'register'
                ? 'Akun berhasil didaftarkan! Cek emailmu untuk verifikasi sebelum sinkronisasi aktif.'
                : 'Email belum diverifikasi. Periksa kotak masuk atau folder Spam.',
              'info'
            );
          } else {
            toast('Berhasil masuk dengan Email & Password!', 'success');
          }
        }}
        onResendVerification={async () => {
          if (!auth.currentUser) return;
          try {
            await resendVerificationEmail(auth.currentUser);
            toast('Email verifikasi baru sudah dikirim! Periksa inbox atau Spam.', 'success');
          } catch (err) {
            toast(translateFirebaseAuthError(err), 'error');
          }
        }}
        onRefreshVerification={async () => {
          if (!auth.currentUser) return;
          try {
            const verified = await refreshVerifiedUser(auth.currentUser);
            setFbUser(auth.currentUser);
            setIsEmailVerified(verified);
            if (verified) {
              toast('Email terverifikasi! Menghubungkan ke Firestore...', 'success');
            } else {
              toast('Email belum terdeteksi terverifikasi. Klik tautan di emailmu dulu.', 'info');
            }
          } catch (err) {
            toast(translateFirebaseAuthError(err), 'error');
          }
        }}
        onOpenAdminPin={() => setAdminLoginOpen(true)}
        onSignOut={async () => {
          clearCalendarAccessToken();
          setCalendarToken(null);
          await signOut(auth);
          toast('Keluar dari akun & sinkronisasi Cloud.', 'info');
        }}
        onUploadAll={async () => {
          if (!fbUser) return;
          setSyncState('syncing');
          try {
            const uploaded = await uploadAllSectionsToCloud(
              state,
              fbUser.uid,
              cloudVersionsRef.current
            );
            lastCloudPayloadsRef.current = { ...lastCloudPayloadsRef.current, ...uploaded };
            cloudReadyRef.current = true;
            setCloudDocCount(WORKSPACE_SECTION_KEYS.length);
            setLastSyncedLabel(
              new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
            );
            setSyncState('synced');
            toast('Seluruh data berhasil diunggah ke Firebase Firestore!', 'success');
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Gagal mengunggah data ke Firestore.', 'error');
            setSyncState('error');
          }
        }}
        onPullNow={async () => {
          if (!fbUser) return;
          setSyncState('syncing');
          try {
            const { docsMap, versions, count } = await fetchWorkspaceSectionsOnce();
            setCloudDocCount(count);
            cloudVersionsRef.current = versions;
            if (count === 0) {
              cloudReadyRef.current = false;
              setSyncState('empty-cloud');
              toast('Database Firestore masih kosong.', 'info');
              return;
            }
            lastCloudPayloadsRef.current = { ...lastCloudPayloadsRef.current, ...docsMap };
            cloudReadyRef.current = true;
            setState((prev) => applyCloudSections(prev, docsMap));
            setLastSyncedLabel(
              new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
            );
            setSyncState('synced');
            toast('Data terbaru berhasil diambil dari Firestore!', 'success');
          } catch {
            setSyncState('error');
            toast('Gagal mengambil data dari Firestore.', 'error');
          }
        }}
        onToast={toast}
      />

      <TcConfirmDialog
        open={resetConfirmOpen}
        title="Reset Seluruh Data Awal"
        message="Tindakan ini akan mengembalikan seluruh data, menu, dan tema ke pengaturan awal bawaan TC SV IPB. Pastikan Anda sudah Backup JSON bila diperlukan."
        confirmLabel="Ya, Reset Semua"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => {
          const fresh = createDefaultState();
          setState(fresh);
          setActiveView('dashboard');
          setResetConfirmOpen(false);
          toast('Seluruh data telah direset ke kondisi awal.', 'info');
        }}
      />

      <TcToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
