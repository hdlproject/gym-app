"use client";

import { FormEvent, useEffect, useState } from "react";

const demoAccounts = [
  { role: "Manager", username: "manager.test", password: "ManagerTest!2026", description: "Registration and allocation" },
  { role: "Trainer", username: "trainer.test", password: "TrainerTest!2026", description: "Schedule, plans, scoring" },
  { role: "Trainee", username: "trainee.test", password: "TraineeTest!2026", description: "Plan, booking, progress" },
];

export function LoginPage(){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string|null>(null);
  useEffect(()=>{
    let active=true;
    const redirectIfLoggedIn=async()=>{
      const response=await fetch("/api/auth/session",{cache:"no-store"});
      if(!active||!response.ok)return;
      const payload=await response.json() as {session?:{role?:"manager"|"trainer"|"trainee"}};
      const role=payload.session?.role;
      if(role==="manager")window.location.replace("/manager");
      else if(role==="trainer")window.location.replace("/trainer");
      else if(role==="trainee")window.location.replace("/");
    };
    const onPageShow=()=>void redirectIfLoggedIn();
    void redirectIfLoggedIn();
    window.addEventListener("pageshow",onPageShow);
    return ()=>{active=false;window.removeEventListener("pageshow",onPageShow);};
  },[]);
  const loginWithCredentials=async(username:string,password:string)=>{
    setBusy(true);setError(null);
    const response=await fetch("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username,password})});
    setBusy(false);
    if(!response.ok){
      const payload=await response.json().catch(()=>null) as {error?:string}|null;
      setError(payload?.error??"Invalid username or password.");
      return;
    }
    const payload=await response.json() as {redirectTo?:string};
    window.location.replace(payload.redirectTo??"/");
  };
  const login=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await loginWithCredentials(String(form.get("username")??""),String(form.get("password")??""));
  };
  return <main className="login-shell">
    <section className="login-card">
      <p className="eyebrow">FORM LOGIN</p>
      <h1>Sign in to your gym workspace.</h1>
      <p>Use the account assigned to your role. The app will route you to the trainee, trainer, or manager menu automatically.</p>
      <form className="login-form" onSubmit={(event)=>void login(event)}>
        <label>Username<input name="username" autoComplete="username" placeholder="trainee.test" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="primary-button" disabled={busy}>{busy?"Signing in…":"Login →"}</button>
      </form>
      <div className="demo-login-panel">
        <span>Demo accounts</span>
        <div>{demoAccounts.map((account)=><button type="button" key={account.username} disabled={busy} onClick={()=>void loginWithCredentials(account.username,account.password)}>
          <strong>{account.role}</strong>
          <small>{account.description}</small>
        </button>)}</div>
      </div>
      {error&&<div className="generator-alert error">{error}</div>}
    </section>
  </main>;
}
