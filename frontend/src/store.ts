import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Waypoint = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  dateAdded: string;
};

export type Notification = {
  id: string;
  type: 'warning' | 'success' | 'info' | 'error';
  title: string;
  message: string;
  time: string;
  read: boolean;
  baseId?: string;
};

export type FieldPoint = { lat: number; lng: number };

export type MonitoredBase = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  dateAdded: string;
  crop?: 'corn' | 'cabbage' | 'potato' | 'carrot' | 'mixed' | 'other';
  plantingDate?: string;
  stage?: 'planning' | 'growing' | 'near-harvest' | 'harvested' | 'unknown';
  waterAccess?: 'rainfed' | 'irrigated' | 'limited' | 'unknown';
  notes?: string;
  variety?: string;
  radius?: number;
  boundary?: FieldPoint[];
  fieldNotes?: {id:string; text:string; date:string}[];
};

export type TabId = 'today' | 'dashboard' | 'map' | 'settings';
export type HistoryPoint = {
  date: string;
  ndvi: number | null;
  ndwi: number | null;
  clear_fraction?: number | null;
};
export type ScanResult = {
  lat: number;
  lng: number;
  ndvi_score: number;
  ndwi_score: number;
  observation_date?: string;
  clear_fraction?: number | null;
  observation_period?: 'days' | 'months' | 'years';
  source?: string;
  boundary?: FieldPoint[] | null;
  history?: {
    days: HistoryPoint[];
    months: HistoryPoint[];
    years: HistoryPoint[];
  };
  status?: string;
  message?: string;
};
export type SavedObservation = { id: string; lat: number; lng: number; name: string; retrievedAt: string; result: ScanResult };

interface AppState {
  profileName: string;
  farmerLanguage: 'ceb' | 'en';
  setFarmerLanguage: (language: 'ceb' | 'en') => void;
  setProfileName: (name: string) => void;
  // Navigation
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  
  // Map & Location
  mapCenter: { lat: number; lng: number } | null;
  setMapCenter: (center: { lat: number; lng: number } | null) => void;
  
  selectedLocation: { lat: number; lng: number } | null;
  setSelectedLocation: (location: { lat: number; lng: number } | null) => void;
  
  // We'll migrate away from single mainLocation to monitoredBases, but keep it for backwards compatibility during migration.
  mainLocation: { lat: number; lng: number; name: string } | null;
  setMainLocation: (location: { lat: number; lng: number; name: string } | null) => void;
  
  monitoredBases: MonitoredBase[];
  addMonitoredBase: (base: Omit<MonitoredBase, 'id' | 'dateAdded'>) => void;
  removeMonitoredBase: (id: string) => void;
  updateMonitoredBase: (id: string, details: Partial<Pick<MonitoredBase, 'crop' | 'plantingDate' | 'stage' | 'waterAccess' | 'notes' | 'variety' | 'radius' | 'fieldNotes'>>) => void;
  
  primaryBaseId: string | null;
  setPrimaryBaseId: (id: string | null) => void;
  
  newlyAddedBaseId: string | null;
  setNewlyAddedBaseId: (id: string | null) => void;
  
  selectField: (id: string) => void;
  completedField: string | null;
  outlineClosed: boolean;
  setOutlineClosed: (closed: boolean) => void;
  farmDraft: Pick<MonitoredBase, "name" | "crop" | "boundary" | "stage" | "waterAccess" | "plantingDate" | "variety"> | null;
  setFarmDraft: (draft: AppState["farmDraft"]) => void;
  setFarmBoundary: (boundary: FieldPoint[]) => void;
  drawBoundary: boolean;
  setDrawBoundary: (draw: boolean) => void;
  farmPin: { lat: number; lng: number } | null;
  setFarmPin: (pin: AppState["farmPin"]) => void;
  isPlottingMainLocation: boolean;
  setIsPlottingMainLocation: (isPlotting: boolean) => void;
  
  isNamingWaypoint: boolean;
  setIsNamingWaypoint: (isNaming: boolean) => void;
  pendingWaypointCoords: { lat: number, lng: number } | null;
  setPendingWaypointCoords: (coords: { lat: number, lng: number } | null) => void;
  
  activeReportMode: 'scan' | 'weekly';
  setActiveReportMode: (mode: 'scan' | 'weekly') => void;
  
  showMainBaseModal: boolean;
  setShowMainBaseModal: (show: boolean) => void;
  
  showConfirmAddBaseModal: boolean;
  setShowConfirmAddBaseModal: (show: boolean) => void;
  
  toastMessage: { type: 'success' | 'info' | 'warning' | 'error', title: string, text: string } | null;
  setToastMessage: (toast: { type: 'success' | 'info' | 'warning' | 'error', title: string, text: string } | null) => void;
  
  scanRadius: number;
  setScanRadius: (radius: number) => void;
  
  // Data
  waypoints: Waypoint[];
  addWaypoint: (waypoint: Omit<Waypoint, 'id' | 'dateAdded'>) => void;
  removeWaypoint: (id: string) => void;
  
  // Current Scan Result
  scanResult: ScanResult | null;
  setScanResult: (result: ScanResult | null) => void;
  savedObservations: SavedObservation[];
  openObservation: (id: string) => void;
  
  // Location name from search
  locationName: string;
  setLocationName: (name: string) => void;

  // Notifications
  notifications: Notification[];
  addNotification: (notif: Omit<Notification, 'id' | 'read' | 'time'>) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  // Analytics Timeframe
  timeframe: 'days' | 'months' | 'years';
  setTimeframe: (timeframe: 'days' | 'months' | 'years') => void;

  // Language
  language: 'en' | 'tl';
  setLanguage: (lang: 'en' | 'tl') => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      profileName: '',
      farmerLanguage: 'ceb',
      setFarmerLanguage: (language) => set({farmerLanguage: language}),
      setProfileName: (name) => set({ profileName: name.trim() }),
      // Navigation
      activeTab: 'today',
      setActiveTab: (tab) => set({ activeTab: tab, completedField:null }),

      // Map & Location
      mapCenter: null,
      setMapCenter: (center) => set({ mapCenter: center }),
      
      selectedLocation: null,
      setSelectedLocation: (location) => set({ selectedLocation: location }),
      
      mainLocation: null,
      setMainLocation: (location) => set({ mainLocation: location }),
      
      monitoredBases: [],
      addMonitoredBase: (base) => set((state) => {
        const newBase = {
          ...base,
          id: Math.random().toString(36).substr(2, 9),
          dateAdded: new Date().toISOString(),
          radius: base.radius ?? state.scanRadius,
        };
        const isFirst = state.monitoredBases.length === 0 || !state.primaryBaseId;
        return {
          monitoredBases: [...state.monitoredBases, newBase],
          primaryBaseId: isFirst ? newBase.id : state.primaryBaseId,
          // Sync legacy mainLocation for now
          mainLocation: isFirst ? newBase : state.mainLocation,
          // Mark as newly added so the UI can prompt the user
          newlyAddedBaseId: state.farmDraft || isFirst ? null : newBase.id,
          toastMessage: state.farmDraft ? null : {
            type: 'success',
            title: isFirst ? 'Main Base Configured' : 'New Base Added',
            text: `Successfully plotted "${newBase.name}" on the map.`
          },
          notifications: [
            {
              id: Math.random().toString(36).substr(2, 9),
              type: 'success',
              title: isFirst ? 'Main Base Plotted' : 'New Base Plotted',
              message: isFirst 
                ? `You've configured your main monitoring base at "${newBase.name}".`
                : `You've added "${newBase.name}". Click here to set it as your primary base.`,
              time: new Date().toISOString(),
              read: false,
              baseId: newBase.id
            },
            ...state.notifications
          ]
        };
      }),
      removeMonitoredBase: (id) => set(state => {
        const removed = state.monitoredBases.find(base => base.id === id);
        if (!removed) return state;
        const remaining = state.monitoredBases.filter(base => base.id !== id);
        const main = remaining.find(base => base.id === state.primaryBaseId) ?? remaining[0];
        const selected = state.selectedLocation?.lat === removed.lat && state.selectedLocation.lng === removed.lng;
        return {
          monitoredBases: remaining,
          primaryBaseId: main?.id ?? null,
          mainLocation: main ? { name:main.name, lat:main.lat, lng:main.lng } : null,
          newlyAddedBaseId: state.newlyAddedBaseId === id ? null : state.newlyAddedBaseId,
          notifications: state.notifications.filter(item => item.baseId !== id),
          ...(selected ? {
            selectedLocation: main ? {lat:main.lat,lng:main.lng} : null,
            mapCenter: main ? {lat:main.lat,lng:main.lng} : state.mapCenter,
            locationName: main?.name ?? "",
            scanRadius: main?.radius ?? state.scanRadius,
            scanResult: null,
          } : {}),
        };
      }),
      updateMonitoredBase: (id, details) => set(state => ({ monitoredBases: state.monitoredBases.map(base => base.id === id ? { ...base, ...details } : base) })),
      
      primaryBaseId: null,
      setPrimaryBaseId: (id) => {
        const main = get().monitoredBases.find(f => f.id === id);
        set({primaryBaseId:main?.id ?? null, mainLocation:main ? {lat:main.lat,lng:main.lng,name:main.name} : null});
        if (main) get().selectField(main.id);
      },
      selectField: (id) => set((state) => {
        const base = state.monitoredBases.find(b => b.id === id);
        const cached = base ? state.savedObservations.find(record => record.lat === base.lat && record.lng === base.lng && JSON.stringify(record.result.boundary ?? null) === JSON.stringify(base.boundary ?? null)) : undefined;
        return { 
          completedField: null,
          ...(base ? {mapCenter:{lat:base.lat,lng:base.lng},selectedLocation:{lat:base.lat,lng:base.lng},locationName:base.name,scanRadius:base.radius??state.scanRadius,scanResult:cached?.result??null} : {})
        };
      }),
      
      newlyAddedBaseId: null,
      setNewlyAddedBaseId: (id) => set({ newlyAddedBaseId: id }),
      
      isPlottingMainLocation: false,
      completedField: null,
      outlineClosed: false,
      setOutlineClosed: (outlineClosed) => set({outlineClosed}),
      farmDraft: null,
      setFarmDraft: (draft) => set({ farmDraft: draft, farmPin: null, outlineClosed:false }),
      setFarmBoundary: (boundary) => set(state => ({ outlineClosed:false, farmDraft: state.farmDraft && { ...state.farmDraft, boundary } })),
      drawBoundary: true,
      setDrawBoundary: (draw) => set({ drawBoundary: draw }),
      farmPin: null,
      setFarmPin: (pin) => set({ farmPin: pin }),
      setIsPlottingMainLocation: (isPlotting) => set(isPlotting
        ? { isPlottingMainLocation: true }
        : { isPlottingMainLocation: false, farmDraft: null, farmPin: null, drawBoundary: true }),
      
      isNamingWaypoint: false,
      setIsNamingWaypoint: (isNaming) => set({ isNamingWaypoint: isNaming }),
      pendingWaypointCoords: null,
      setPendingWaypointCoords: (coords) => set({ pendingWaypointCoords: coords }),
      
      activeReportMode: 'scan',
      setActiveReportMode: (mode) => set({ activeReportMode: mode }),
      
      showMainBaseModal: false,
      setShowMainBaseModal: (show) => set({ showMainBaseModal: show }),
      
      showConfirmAddBaseModal: false,
      setShowConfirmAddBaseModal: (show) => set({ showConfirmAddBaseModal: show }),
      
      toastMessage: null,
      setToastMessage: (toast) => set({ toastMessage: toast }),
      
      scanRadius: 25,
      setScanRadius: (radius) => set({ scanRadius: radius }),

      // Data
      waypoints: [],
      addWaypoint: (wp) => set((state) => ({
        waypoints: [
          ...state.waypoints, 
          { 
            ...wp, 
            id: Math.random().toString(36).substr(2, 9),
            dateAdded: new Date().toISOString()
          }
        ]
      })),
      removeWaypoint: (id) => set((state) => ({
        waypoints: state.waypoints.filter((wp) => wp.id !== id)
      })),

      // Current Scan Result
      scanResult: null,
      savedObservations: [],
      setScanResult: (result) => set(state => {
        if (!result || !Number.isFinite(result.lat) || !Number.isFinite(result.lng) || /simulated/i.test(result.message ?? '')) return {scanResult: result};
        const key = result.boundary ? JSON.stringify(result.boundary) : `${result.lat.toFixed(5)},${result.lng.toFixed(5)}`;
        const record = { id: key, lat: result.lat, lng: result.lng, name: state.locationName || key, retrievedAt: new Date().toISOString(), result };
        return {scanResult: result, savedObservations: [record, ...state.savedObservations.filter(item => item.id !== key)].slice(0, 30)};
      }),
      openObservation: (id) => set(state => {
        const record = state.savedObservations.find(item => item.id === id);
        if (!record) return {};
        return {scanResult: record.result, selectedLocation: {lat: record.lat, lng: record.lng}, mapCenter: {lat: record.lat, lng: record.lng}, locationName: record.name, activeTab: 'dashboard'};
      }),
      
      // Location name
      locationName: '',
      setLocationName: (name) => set({ locationName: name }),

      // Notifications
      notifications: [],
      addNotification: (notif) => set((state) => ({
        notifications: [
          {
            ...notif,
            id: Math.random().toString(36).substr(2, 9),
            time: new Date().toISOString(),
            read: false
          },
          ...state.notifications
        ]
      })),
      markAllNotificationsRead: () => set((state) => ({
        notifications: state.notifications.map(n => ({ ...n, read: true }))
      })),
      clearNotifications: () => set({ notifications: [] }),

      // Analytics Timeframe
      timeframe: 'days',
      setTimeframe: (tf) => set({ timeframe: tf }),

      // Language
      language: 'en',
      setLanguage: (lang) => set({ language: lang }),
    }),
    {
      name: 'kabaw-storage',
      // only persist waypoints and settings, not transient state like current tab or scan results
      partialize: (state) => ({ 
        profileName: state.profileName,
        farmerLanguage: state.farmerLanguage,
        savedObservations: state.savedObservations,
        waypoints: state.waypoints, 
        scanRadius: state.scanRadius, 
        language: state.language, 
        mainLocation: state.mainLocation,
        monitoredBases: state.monitoredBases,
        primaryBaseId: state.primaryBaseId,
        notifications: state.notifications
      }),
    }
  )
);
