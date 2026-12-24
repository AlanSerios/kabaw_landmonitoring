"use client";

import { useEffect, useState } from "react";
import { createClient, type Session } from "@supabase/supabase-js";
import { Button } from "@/components/base/buttons/button";
import { useAppStore, type MonitoredBase, type SavedObservation, type Waypoint } from "@/store";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const supabase = url && key ? createClient(url, key) : null;

export const accountEnabled = !!supabase;

type Workspace = {
  version: 1;
  profileName: string;
  farmerLanguage: "en" | "ceb";
  monitoredBases: MonitoredBase[];
  primaryBaseId: string | null;
  waypoints: Waypoint[];
  savedObservations: SavedObservation[];
};

function snapshotWorkspace(): Workspace {
  const state = useAppStore.getState();
  return {version: 1, profileName: state.profileName, farmerLanguage: state.farmerLanguage,
    monitoredBases: state.monitoredBases, primaryBaseId: state.primaryBaseId,
    waypoints: state.waypoints, savedObservations: state.savedObservations};
}

function isWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== "object") return false;
  const w = value as Workspace;
  const location = (item: unknown) => !!item && typeof item === "object" && Number.isFinite((item as MonitoredBase).lat) && Number.isFinite((item as MonitoredBase).lng) && typeof (item as MonitoredBase).id === "string";
  return w.version === 1 && typeof w.profileName === "string" && ["en", "ceb"].includes(w.farmerLanguage)
    && (w.primaryBaseId === null || typeof w.primaryBaseId === "string")
    && Array.isArray(w.monitoredBases) && w.monitoredBases.every(location)
    && Array.isArray(w.waypoints) && w.waypoints.every(location)
    && Array.isArray(w.savedObservations) && w.savedObservations.every(location);
}

export default function CloudAccount() {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [remote, setRemote] = useState<{ exists: boolean; updatedAt: string | null } | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({data}) => { if(active) setSession(data.session); });
    const { data: {subscription} } = supabase.auth.onAuthStateChange((_event, next) => { setSession(next); setRemote(null); setConfirmRestore(false); setConfirmSave(false); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !session) return;
    let active = true;
    void supabase.from("farmer_workspaces").select("updated_at").eq("user_id", session.user.id).maybeSingle().then(({data,error}) => {
      if (!active) return;
      if (error) setMessage("Account storage unavailable. Complete the database setup first.");
      else setRemote({exists: !!data, updatedAt: data?.updated_at ?? null});
    });
    return () => {active = false;};
  }, [session]);

  if (!supabase) return <p className="mt-3 text-xs text-text-secondary">Cloud account setup is pending. Your farm details are saved on this device.</p>;

  async function authenticate(create: boolean) {
    if (!supabase || busy) return;
    setBusy(true); setMessage("");
    try {
      const response = create ? await supabase.auth.signUp({email,password}) : await supabase.auth.signInWithPassword({email,password});
      if (response.error) throw response.error;
      setPassword(""); setMessage(response.data.session ? "Signed in. Choose whether to save or restore your workspace." : "Check your email to confirm your account.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to sign in."); }
    finally { setBusy(false); }
  }
  async function saveCloud() {
    if (!supabase || !session || !remote || busy) return;
    setBusy(true); setMessage(""); setConfirmSave(false);
    try {
      const row = {user_id:session.user.id, workspace:snapshotWorkspace(), updated_at:new Date().toISOString()};
      const query = remote.exists ? supabase.from("farmer_workspaces").update(row).eq("user_id",session.user.id).eq("updated_at",remote.updatedAt!).select("updated_at").maybeSingle() : supabase.from("farmer_workspaces").insert(row).select("updated_at").single();
      const { data,error } = await query;
      if (error) throw error;
      if (!data) { setMessage("A newer backup exists. Reopen this menu and check before saving again."); setRemote(null); return; }
      setRemote({exists:true,updatedAt:data.updated_at}); setMessage("Workspace saved to your account.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Backup failed."); }
    finally {setBusy(false);}
  }
  async function restoreCloud() {
    if (!supabase || !session || busy) return;
    setBusy(true); setMessage(""); setConfirmRestore(false);
    try {
      const {data,error} = await supabase.from("farmer_workspaces").select("workspace,updated_at").eq("user_id",session.user.id).single();
      if (error) throw error;
      if (!isWorkspace(data.workspace)) throw new Error("Saved workspace format is invalid.");
      const w = data.workspace;
      const primary = w.monitoredBases.find(f=>f.id===w.primaryBaseId) ?? null;
      useAppStore.setState({profileName:w.profileName,farmerLanguage:w.farmerLanguage,hasCompletedOnboarding:true,monitoredBases:w.monitoredBases,
        primaryBaseId:primary?.id ?? null,mainLocation:primary,waypoints:w.waypoints,savedObservations:w.savedObservations,
        scanResult:null,selectedLocation:null,locationName:"",mapCenter:primary?{lat:primary.lat,lng:primary.lng}:null,activeTab:"today"});
      setRemote({exists:true,updatedAt:data.updated_at});setMessage("Your account workspace is restored.");
    } catch(error) {setMessage(error instanceof Error ? error.message : "Restore failed.");}
    finally {setBusy(false);}
  }
  return <div className="mt-4 border-t border-border-button-default pt-3 flex flex-col gap-2">
    <h3 className="text-xs font-semibold text-text-primary">Cloud account</h3>
    {!session ? <form className="flex flex-col gap-2" onSubmit={e=>{e.preventDefault();void authenticate(false);}}>
      <label className="text-xs text-text-secondary">Email<input type="email" required autoComplete="email" className="mt-1 h-10 w-full rounded-xl border border-border-button-default bg-background-secondary-default px-3 text-sm text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring" value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label className="text-xs text-text-secondary">Password<input type="password" required minLength={6} autoComplete="current-password" className="mt-1 h-10 w-full rounded-xl border border-border-button-default bg-background-secondary-default px-3 text-sm text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <Button type="submit" size="small" disabled={busy}>Sign in</Button><Button type="button" variant="secondary" size="small" disabled={busy || !email || password.length<6} onClick={()=>void authenticate(true)}>Create account</Button>
    </form> : <><p className="text-xs text-text-secondary break-all">{session.user.email}</p><p className="text-xs text-text-secondary">{remote?.exists ? `Last backup: ${new Date(remote.updatedAt!).toLocaleString()}` : remote ? "No account backup yet" : "Checking account storage…"}</p>
      {confirmSave ? <><p className="text-xs text-text-secondary">Replace your account backup with this device&apos;s farm data?</p><Button size="small" disabled={busy} onClick={()=>void saveCloud()}>Confirm save</Button><Button variant="secondary" size="small" onClick={()=>setConfirmSave(false)}>Cancel</Button></> : <Button size="small" disabled={busy || !remote} onClick={()=>remote?.exists ? setConfirmSave(true) : void saveCloud()}>Save device workspace</Button>}
      {confirmRestore ? <><p className="text-xs text-text-secondary">Restore this account backup and replace the current device workspace?</p><Button size="small" disabled={busy} onClick={()=>void restoreCloud()}>Confirm restore</Button><Button size="small" variant="secondary" onClick={()=>setConfirmRestore(false)}>Cancel</Button></> : <Button size="small" variant="secondary" disabled={busy || !remote?.exists} onClick={()=>setConfirmRestore(true)}>Restore account workspace</Button>}
      <Button size="small" variant="secondary" disabled={busy} onClick={()=>{void supabase?.auth.signOut();setMessage("Signed out. Device workspace stays available.");}}>Sign out</Button></>}
    {message && <p className="text-xs text-text-secondary" role="status">{message}</p>}
  </div>;
}
