import { useState, useRef, useEffect } from "react";
import { auth, db } from './firebase'
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut as fbSignOut } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'

const MIN_SLOTS = 5;
const MAX_SLOTS = 20;

const ACCENT = "#E8502A";

const PRIORITIES = {
  high:   { label:"High",   fill:"#FEF0EE", border:ACCENT,    color:ACCENT,    btnBg:"#FEF0EE", btnColor:ACCENT,    btnBorder:ACCENT    },
  medium: { label:"Medium", fill:"#F2F0EC", border:"rgba(232,80,42,0.52)", color:"rgba(232,80,42,0.52)", btnBg:"#F2F0EC", btnColor:"#3A3A3A", btnBorder:"#3A3A3A" },
  low:    { label:"Low",    fill:"#F2F0EC", border:"rgba(232,80,42,0.28)", color:"rgba(232,80,42,0.28)", btnBg:"#F2F0EC", btnColor:"#5A5A5A", btnBorder:"#7A7A7A" },
};

const ROW_COLORS = [
  "#F5F0E8","#EDE8E0","#F2EDE5","#EAE6DE",
  "#F4EFE7","#ECE8DF","#F1ECE4","#E9E5DC",
  "#F3EEE6","#EBE7DF","#F0ECE3","#E8E4DB",
];

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_RANGE = Array.from({length:11},(_,i)=>CURRENT_YEAR+i);

function getRowColor(key) {
  let hash=0;
  for(let i=0;i<key.length;i++) hash=key.charCodeAt(i)+((hash<<5)-hash);
  return ROW_COLORS[Math.abs(hash)%ROW_COLORS.length];
}

function darkenHex(hex,amount=0.06) {
  const r=Math.max(0,parseInt(hex.slice(1,3),16)-Math.round(255*amount));
  const g=Math.max(0,parseInt(hex.slice(3,5),16)-Math.round(255*amount));
  const b=Math.max(0,parseInt(hex.slice(5,7),16)-Math.round(255*amount));
  return `rgb(${r},${g},${b})`;
}

function isToday(d) {
  const t=new Date();
  return d.getDate()===t.getDate()&&d.getMonth()===t.getMonth()&&d.getFullYear()===t.getFullYear();
}
function isPast(d){return d<new Date(new Date().setHours(0,0,0,0));}
function dateKey(d){
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function generateDates(year){
  const today=new Date(),dates=[];
  if(year===CURRENT_YEAR){
    const start=new Date(today);
    start.setDate(today.getDate()-30);
    start.setDate(1); // snap to 1st of that month
    const endOfYear=new Date(year,11,31);
    for(let d=new Date(start);d<=endOfYear;d.setDate(d.getDate()+1)){dates.push(new Date(d));}
  } else {
    const end=new Date(year,11,31);
    for(let d=new Date(year,0,1);d<=end;d.setDate(d.getDate()+1)){dates.push(new Date(d));}
  }
  return dates;
}

const F_SYNE = "'Syne',sans-serif";
const F_INTER = "'Inter',sans-serif";

const inputStyle = {
  fontSize:13,padding:"9px 12px",borderRadius:8,
  border:"1px solid #E8E4DC",background:"#F8F6F2",
  color:"#1C1C1E",outline:"none",fontFamily:F_INTER,
  width:"100%",boxSizing:"border-box",
};
const labelStyle = {
  fontSize:10,fontWeight:600,color:"#AAAAAA",
  letterSpacing:"0.08em",textTransform:"uppercase",fontFamily:F_INTER,
};

function CopyPasteRow({title,desc,priority,clipboard,onCopy,onPaste}){
  const [justCopied,setJustCopied]=useState(false);
  function handleCopy(){
    if(!title.trim())return;
    onCopy({title,desc,priority});
    setJustCopied(true);
    setTimeout(()=>setJustCopied(false),1500);
  }
  return(
    <div style={{display:"flex",gap:6,paddingTop:10,borderTop:"1px solid #EDE9E2"}}>
      <button onClick={handleCopy} disabled={!title.trim()} style={{flex:1,fontSize:12,padding:"7px 0",borderRadius:8,border:`1px solid ${justCopied?"#F4C9BC":"#E8E4DC"}`,background:justCopied?"#FEF0EE":"#F8F6F2",color:justCopied?ACCENT:title.trim()?"#6B6B6B":"#C8C5BF",cursor:title.trim()?"pointer":"not-allowed",fontFamily:F_INTER,display:"flex",alignItems:"center",justifyContent:"center",gap:5,transition:"all 0.2s",fontWeight:500}}>
        <i className={`ti ${justCopied?"ti-check":"ti-copy"}`} style={{fontSize:12}}/>
        {justCopied?"Copied!":"Copy task"}
      </button>
      <button onClick={onPaste} disabled={!clipboard} style={{flex:1,fontSize:12,padding:"7px 0",borderRadius:8,border:`1px solid ${clipboard?"#E8E4DC":"#EDE9E2"}`,background:clipboard?"#F8F6F2":"#FAF9F6",color:clipboard?"#6B6B6B":"#C8C5BF",cursor:clipboard?"pointer":"not-allowed",fontFamily:F_INTER,display:"flex",alignItems:"center",justifyContent:"center",gap:5,fontWeight:500}}>
        <i className="ti ti-clipboard" style={{fontSize:12}}/>
        {clipboard?`Paste "${clipboard.title.slice(0,14)}${clipboard.title.length>14?"…":""}"` : "Paste"}
      </button>
    </div>
  );
}

function AddModal({onAdd,onClose,clipboard,onCopy}){
  const [title,setTitle]=useState("");
  const [desc,setDesc]=useState("");
  const [priority,setPriority]=useState("medium");
  const ref=useRef(null);
  useEffect(()=>{ref.current?.focus();},[]);
  function submit(){if(!title.trim())return;onAdd(title.trim(),desc.trim(),priority);}
  function handlePaste(){if(!clipboard)return;setTitle(clipboard.title);setDesc(clipboard.desc);setPriority(clipboard.priority);}
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(10,10,10,0.45)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,backdropFilter:"blur(6px)"}} onClick={onClose}>
      <div style={{background:"#FFFFFF",border:"1px solid #E8E4DC",borderRadius:20,padding:"1.75rem",width:340,display:"flex",flexDirection:"column",gap:16,boxShadow:"0 24px 64px rgba(0,0,0,0.14)"}} onClick={e=>e.stopPropagation()}>
        <div>
          <span style={{fontWeight:800,fontSize:20,color:"#1C1C1E",letterSpacing:"-0.03em",fontFamily:F_SYNE,display:"block",lineHeight:1.1}}>New task</span>
          <span style={{fontSize:12,color:"#AAAAAA",fontFamily:F_INTER,marginTop:3,display:"block"}}>Fill in the details below</span>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          <label style={labelStyle}>Title</label>
          <input ref={ref} value={title} onChange={e=>setTitle(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")submit();if(e.key==="Escape")onClose();}} placeholder="What needs to be done?" style={inputStyle}/>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          <label style={labelStyle}>Description</label>
          <textarea value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Add a note… (optional)" rows={2} style={{...inputStyle,resize:"none",lineHeight:1.5}}/>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          <label style={labelStyle}>Priority</label>
          <div style={{display:"flex",gap:6}}>
            {Object.entries(PRIORITIES).map(([k,p])=>(
              <button key={k} onClick={()=>setPriority(k)} style={{flex:1,fontSize:12,padding:"7px 0",borderRadius:8,border:`1.5px solid ${priority===k?p.btnBorder:"#E8E4DC"}`,background:priority===k?p.btnBg:"#F8F6F2",color:priority===k?p.btnColor:"#9CA3AF",cursor:"pointer",fontWeight:priority===k?600:400,fontFamily:F_INTER,transition:"all 0.15s"}}>{p.label}</button>
            ))}
          </div>
        </div>
        <CopyPasteRow title={title} desc={desc} priority={priority} clipboard={clipboard} onCopy={onCopy} onPaste={handlePaste}/>
        <div style={{display:"flex",gap:8}}>
          <button onClick={onClose} style={{flex:1,fontSize:13,padding:"10px 0",borderRadius:10,border:"1px solid #E8E4DC",background:"#F8F6F2",color:"#6B6B6B",cursor:"pointer",fontFamily:F_INTER,fontWeight:500}}>Cancel</button>
          <button onClick={submit} style={{flex:1,fontSize:13,padding:"10px 0",borderRadius:10,border:"none",background:"#1C1C1E",color:"#FFFFFF",cursor:"pointer",fontWeight:700,fontFamily:F_INTER}}>Add task</button>
        </div>
      </div>
    </div>
  );
}

function ConfirmModal({task,onConfirm,onClose}){
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(10,10,10,0.45)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,backdropFilter:"blur(6px)"}} onClick={onClose}>
      <div style={{background:"#FFFFFF",border:"1px solid #E8E4DC",borderRadius:20,padding:"1.75rem",width:300,display:"flex",flexDirection:"column",gap:16,boxShadow:"0 24px 64px rgba(0,0,0,0.14)"}} onClick={e=>e.stopPropagation()}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <div style={{width:40,height:40,borderRadius:"50%",background:"#FEF0EE",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
            <i className="ti ti-trash" style={{fontSize:18,color:"#E8412A"}} aria-hidden="true"/>
          </div>
          <div>
            <p style={{margin:0,fontSize:15,fontWeight:800,color:"#1C1C1E",fontFamily:F_SYNE}}>Delete task?</p>
            <p style={{margin:0,fontSize:12,color:"#AAAAAA",marginTop:2,fontFamily:F_INTER}}>This cannot be undone.</p>
          </div>
        </div>
        <div style={{background:"#F8F6F2",borderRadius:10,padding:"10px 14px",border:"1px solid #EDE9E2"}}>
          <p style={{margin:0,fontSize:13,fontWeight:500,color:"#4A4A4A",wordBreak:"break-word",fontFamily:F_INTER}}>"{task.title}"</p>
        </div>
        <div style={{display:"flex",gap:8}}>
          <button onClick={onClose} style={{flex:1,fontSize:13,padding:"10px 0",borderRadius:10,border:"1px solid #E8E4DC",background:"#F8F6F2",color:"#6B6B6B",cursor:"pointer",fontFamily:F_INTER,fontWeight:500}}>Keep it</button>
          <button onClick={onConfirm} style={{flex:1,fontSize:13,padding:"10px 0",borderRadius:10,border:"none",background:"#E8412A",color:"#FFFFFF",cursor:"pointer",fontWeight:700,fontFamily:F_INTER}}>Delete</button>
        </div>
      </div>
    </div>
  );
}

function EditModal({task,onSave,onClose,clipboard,onCopy}){
  const [title,setTitle]=useState(task.title);
  const [desc,setDesc]=useState(task.desc||"");
  const [priority,setPriority]=useState(task.priority);
  const ref=useRef(null);
  useEffect(()=>{ref.current?.focus();},[]);
  function submit(){if(!title.trim())return;onSave(title.trim(),desc.trim(),priority);}
  function handlePaste(){if(!clipboard)return;setTitle(clipboard.title);setDesc(clipboard.desc);setPriority(clipboard.priority);}
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(10,10,10,0.45)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200,backdropFilter:"blur(6px)"}} onClick={onClose}>
      <div style={{background:"#FFFFFF",border:"1px solid #E8E4DC",borderRadius:20,padding:"1.75rem",width:340,display:"flex",flexDirection:"column",gap:16,boxShadow:"0 24px 64px rgba(0,0,0,0.14)"}} onClick={e=>e.stopPropagation()}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{width:34,height:34,borderRadius:"50%",background:"#FEF0EE",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
            <i className="ti ti-pencil" style={{fontSize:15,color:ACCENT}} aria-hidden="true"/>
          </div>
          <div>
            <span style={{fontWeight:800,fontSize:18,color:"#1C1C1E",letterSpacing:"-0.02em",fontFamily:F_SYNE,display:"block",lineHeight:1.1}}>Edit task</span>
            <span style={{fontSize:11,color:"#AAAAAA",fontFamily:F_INTER}}>Update the details below</span>
          </div>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          <label style={labelStyle}>Title</label>
          <input ref={ref} value={title} onChange={e=>setTitle(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")submit();if(e.key==="Escape")onClose();}} style={inputStyle}/>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          <label style={labelStyle}>Description</label>
          <textarea value={desc} onChange={e=>setDesc(e.target.value)} rows={2} style={{...inputStyle,resize:"none",lineHeight:1.5}}/>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          <label style={labelStyle}>Priority</label>
          <div style={{display:"flex",gap:6}}>
            {Object.entries(PRIORITIES).map(([k,p])=>(
              <button key={k} onClick={()=>setPriority(k)} style={{flex:1,fontSize:12,padding:"7px 0",borderRadius:8,border:`1.5px solid ${priority===k?p.btnBorder:"#E8E4DC"}`,background:priority===k?p.btnBg:"#F8F6F2",color:priority===k?p.btnColor:"#9CA3AF",cursor:"pointer",fontWeight:priority===k?600:400,fontFamily:F_INTER,transition:"all 0.15s"}}>{p.label}</button>
            ))}
          </div>
        </div>
        <CopyPasteRow title={title} desc={desc} priority={priority} clipboard={clipboard} onCopy={onCopy} onPaste={handlePaste}/>
        <div style={{display:"flex",gap:8}}>
          <button onClick={onClose} style={{flex:1,fontSize:13,padding:"10px 0",borderRadius:10,border:"1px solid #E8E4DC",background:"#F8F6F2",color:"#6B6B6B",cursor:"pointer",fontFamily:F_INTER,fontWeight:500}}>Cancel</button>
          <button onClick={submit} style={{flex:1,fontSize:13,padding:"10px 0",borderRadius:10,border:"none",background:"#1C1C1E",color:"#FFFFFF",cursor:"pointer",fontWeight:700,fontFamily:F_INTER}}>Save changes</button>
        </div>
      </div>
    </div>
  );
}

function AuthModal({mode,onClose,onSuccess}){
  const [email,setEmail]=useState("");
  const [pw,setPw]=useState("");
  const [pw2,setPw2]=useState("");
  const [err,setErr]=useState("");
  const [loading,setLoading]=useState(false);
  const emailRef=useRef(null);
  useEffect(()=>{emailRef.current?.focus();},[]);
  const isSignIn=mode==="signin";
  async function submit(){
    setErr("");
    if(!email.trim()||!pw){setErr("Please fill in all fields.");return;}
    if(!isSignIn&&pw!==pw2){setErr("Passwords do not match.");return;}
    if(pw.length<6){setErr("Password must be at least 6 characters.");return;}
    setLoading(true);
    try{
      if(isSignIn){await signInWithEmailAndPassword(auth,email.trim(),pw);}
      else{await createUserWithEmailAndPassword(auth,email.trim(),pw);}
      onSuccess();
    }catch(e){
      const msgs={
        "auth/user-not-found":"No account with this email.",
        "auth/wrong-password":"Incorrect password.",
        "auth/invalid-credential":"Incorrect email or password.",
        "auth/email-already-in-use":"Email already in use — try signing in.",
        "auth/invalid-email":"Invalid email address.",
        "auth/too-many-requests":"Too many attempts. Try again later.",
      };
      setErr(msgs[e.code]||"Something went wrong. Try again.");
    }finally{setLoading(false);}
  }
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(10,10,10,0.45)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1100,backdropFilter:"blur(6px)"}} onClick={onClose}>
      <div style={{background:"#FFFFFF",border:"1px solid #E8E4DC",borderRadius:20,padding:"1.75rem",width:320,display:"flex",flexDirection:"column",gap:16,boxShadow:"0 24px 64px rgba(0,0,0,0.14)"}} onClick={e=>e.stopPropagation()}>
        <div>
          <span style={{fontWeight:800,fontSize:20,color:"#1C1C1E",letterSpacing:"-0.03em",fontFamily:F_SYNE,display:"block",lineHeight:1.1}}>{isSignIn?"Sign in":"Create account"}</span>
          <span style={{fontSize:12,color:"#AAAAAA",fontFamily:F_INTER,marginTop:3,display:"block"}}>{isSignIn?"Sync your tasks across devices":"Set up cloud backup for your tasks"}</span>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          <label style={labelStyle}>Email</label>
          <input ref={emailRef} type="email" value={email} onChange={e=>setEmail(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")submit();if(e.key==="Escape")onClose();}} placeholder="you@example.com" style={inputStyle}/>
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          <label style={labelStyle}>Password</label>
          <input type="password" value={pw} onChange={e=>setPw(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")submit();if(e.key==="Escape")onClose();}} placeholder="At least 6 characters" style={inputStyle}/>
        </div>
        {!isSignIn&&(
          <div style={{display:"flex",flexDirection:"column",gap:5}}>
            <label style={labelStyle}>Confirm Password</label>
            <input type="password" value={pw2} onChange={e=>setPw2(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")submit();if(e.key==="Escape")onClose();}} placeholder="Repeat password" style={inputStyle}/>
          </div>
        )}
        {err&&(
          <div style={{background:"#FEF0EE",border:"1px solid rgba(232,80,42,0.3)",borderRadius:8,padding:"8px 12px"}}>
            <span style={{fontSize:12,color:ACCENT,fontFamily:F_INTER}}>{err}</span>
          </div>
        )}
        <div style={{display:"flex",gap:8}}>
          <button onClick={onClose} style={{flex:1,fontSize:13,padding:"10px 0",borderRadius:10,border:"1px solid #E8E4DC",background:"#F8F6F2",color:"#6B6B6B",cursor:"pointer",fontFamily:F_INTER,fontWeight:500}}>Cancel</button>
          <button onClick={submit} disabled={loading} style={{flex:1,fontSize:13,padding:"10px 0",borderRadius:10,border:"none",background:"#1C1C1E",color:"#FFFFFF",cursor:loading?"not-allowed":"pointer",fontWeight:700,fontFamily:F_INTER,opacity:loading?0.7:1}}>
            {loading?"Please wait…":isSignIn?"Sign In":"Sign Up"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Sidebar({open,onClose,user,onOpenAuth,onSignOut}){
  const [bootEnabled,setBootEnabled]=useState(false);
  useEffect(()=>{
    if(!open)return;
    async function load(){
      try{if(window.electronAPI)setBootEnabled(!!(await window.electronAPI.getLoginItem()));}catch(e){}
    }
    load();
  },[open]);
  async function toggleBoot(){
    const next=!bootEnabled;
    setBootEnabled(next);
    try{if(window.electronAPI)await window.electronAPI.setLoginItem(next);}catch(e){}
  }
  async function handleQuit(){
    try{if(window.electronAPI)await window.electronAPI.quitApp();}catch(e){}
  }
  return(
    <>
      <div onClick={onClose} style={{position:"fixed",inset:0,zIndex:800,background:"rgba(0,0,0,0.32)",opacity:open?1:0,pointerEvents:open?"auto":"none",transition:"opacity 0.25s",backdropFilter:open?"blur(3px)":"none"}}/>
      <div style={{position:"fixed",left:0,top:0,bottom:0,width:288,zIndex:900,background:"#F5F0E8",transform:open?"translateX(0)":"translateX(-100%)",transition:"transform 0.28s cubic-bezier(0.4,0,0.2,1)",display:"flex",flexDirection:"column",boxShadow:"12px 0 48px rgba(0,0,0,0.16)",borderRight:"1px solid rgba(28,28,30,0.07)"}}>
        {/* Header */}
        <div style={{padding:"48px 24px 16px",borderBottom:"1px solid rgba(28,28,30,0.07)",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <span style={{fontSize:20,fontWeight:800,fontFamily:F_SYNE,color:"#1C1C1E",letterSpacing:"-0.03em"}}>PiP</span>
          <button onClick={onClose} style={{width:32,height:32,borderRadius:8,border:"none",background:"rgba(28,28,30,0.07)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}>
            <i className="ti ti-x" style={{fontSize:14,color:"#1C1C1E"}}/>
          </button>
        </div>

        {/* Preferences */}
        <div style={{padding:"20px 24px 0"}}>
          <span style={{fontSize:10,fontWeight:700,color:"rgba(28,28,30,0.38)",letterSpacing:"0.1em",textTransform:"uppercase",fontFamily:F_INTER,display:"block",marginBottom:14}}>Preferences</span>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"4px 0 14px",borderBottom:"1px solid rgba(28,28,30,0.06)"}}>
            <div>
              <span style={{fontSize:13,fontWeight:600,color:"#1C1C1E",fontFamily:F_INTER,display:"block",marginBottom:2}}>Start on Boot</span>
              <span style={{fontSize:11,color:"rgba(28,28,30,0.42)",fontFamily:F_INTER}}>Launch PiP when Windows starts</span>
            </div>
            <div onClick={toggleBoot} style={{width:44,height:24,borderRadius:12,background:bootEnabled?ACCENT:"rgba(28,28,30,0.14)",position:"relative",cursor:"pointer",transition:"background 0.2s",flexShrink:0,marginLeft:16}}>
              <div style={{position:"absolute",top:3,left:bootEnabled?23:3,width:18,height:18,borderRadius:"50%",background:"#FFFFFF",transition:"left 0.2s",boxShadow:"0 1px 4px rgba(0,0,0,0.22)"}}/>
            </div>
          </div>
        </div>

        {/* Account */}
        <div style={{padding:"20px 24px 0"}}>
          <span style={{fontSize:10,fontWeight:700,color:"rgba(28,28,30,0.38)",letterSpacing:"0.1em",textTransform:"uppercase",fontFamily:F_INTER,display:"block",marginBottom:14}}>Account</span>
          <div style={{background:"rgba(28,28,30,0.04)",borderRadius:14,padding:"14px 16px",border:"1px solid rgba(28,28,30,0.07)"}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
              <div style={{width:34,height:34,borderRadius:10,background:user?"rgba(34,197,94,0.12)":"rgba(232,80,42,0.10)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <i className={`ti ${user?"ti-cloud-check":"ti-cloud"}`} style={{fontSize:17,color:user?"#16A34A":ACCENT}}/>
              </div>
              <div style={{flex:1,minWidth:0}}>
                <span style={{fontSize:13,fontWeight:600,color:"#1C1C1E",fontFamily:F_INTER,display:"block",lineHeight:1.2}}>{user?"Connected":"Cloud Backup"}</span>
                <span style={{fontSize:11,color:"rgba(28,28,30,0.42)",fontFamily:F_INTER,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",display:"block"}}>
                  {user?user.email:"Sync tasks across devices"}
                </span>
              </div>
            </div>
            {user?(
              <button onClick={onSignOut} style={{width:"100%",fontSize:12,padding:"9px 0",borderRadius:8,border:"1px solid rgba(28,28,30,0.12)",background:"transparent",color:"rgba(28,28,30,0.55)",cursor:"pointer",fontFamily:F_INTER,fontWeight:600}}>Sign Out</button>
            ):(
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>onOpenAuth("signin")} style={{flex:1,fontSize:12,padding:"9px 0",borderRadius:8,border:"1px solid rgba(28,28,30,0.15)",background:"rgba(255,255,255,0.8)",color:"#1C1C1E",cursor:"pointer",fontFamily:F_INTER,fontWeight:600}}>Sign In</button>
                <button onClick={()=>onOpenAuth("signup")} style={{flex:1,fontSize:12,padding:"9px 0",borderRadius:8,border:"none",background:"#1C1C1E",color:"#FFFFFF",cursor:"pointer",fontFamily:F_INTER,fontWeight:600}}>Sign Up</button>
              </div>
            )}
          </div>
        </div>

        <div style={{flex:1}}/>

        {/* Exit */}
        <div style={{padding:"16px 24px 28px",borderTop:"1px solid rgba(28,28,30,0.07)"}}>
          <button onClick={handleQuit} style={{width:"100%",padding:"12px 0",borderRadius:10,border:"none",background:"rgba(232,80,42,0.09)",color:ACCENT,cursor:"pointer",fontFamily:F_INTER,fontWeight:700,fontSize:13,display:"flex",alignItems:"center",justifyContent:"center",gap:8,transition:"background 0.15s"}}>
            <i className="ti ti-power" style={{fontSize:15}}/>
            Exit PiP
          </button>
          <p style={{margin:"10px 0 0",fontSize:10,color:"rgba(28,28,30,0.25)",textAlign:"center",fontFamily:F_INTER}}>Version 1.0.0</p>
        </div>
      </div>
    </>
  );
}

export default function App(){
  const [tasks,setTasks]=useState({});
  const [slotCounts,setSlotCounts]=useState({});
  const [loaded,setLoaded]=useState(false);
  const [addModal,setAddModal]=useState(null);
  const [confirmModal,setConfirmModal]=useState(null);
  const [editModal,setEditModal]=useState(null);
  const [clipboard,setClipboard]=useState(null);
  const [viewYear,setViewYear]=useState(CURRENT_YEAR);
  const [scrollToday,setScrollToday]=useState(null);
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const [user,setUser]=useState(null);
  const [authModal,setAuthModal]=useState(null);
  const isElectron=!!window.electronAPI;
  const todayRef=useRef(null);
  const dates=generateDates(viewYear);

  useEffect(()=>{
    const link=document.createElement("link");
    link.rel="stylesheet";
    link.href="https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=Inter:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);

    // On Electron: load local file immediately so app feels instant
    async function loadLocal(){
      try{
        if(window.electronAPI){
          const data=await window.electronAPI.loadData();
          if(data&&data.tasks)setTasks(data.tasks);
          if(data&&data.slotCounts)setSlotCounts(data.slotCounts);
        }
      }catch(e){}
      if(isElectron)setLoaded(true);
    }
    loadLocal();

    // Firebase auth — load/merge cloud data on sign-in
    const unsub=onAuthStateChanged(auth,async(u)=>{
      if(u){
        try{
          const ref=doc(db,'users',u.uid);
          const snap=await getDoc(ref);
          if(snap.exists()&&Object.keys(snap.data()?.tasks||{}).length>0){
            // Cloud has data — use it (authoritative source)
            const d=snap.data();
            if(d.tasks)setTasks(d.tasks);
            if(d.slotCounts)setSlotCounts(d.slotCounts||{});
          } else {
            // First time signing in — upload existing local data to cloud
            try{
              const localData=window.electronAPI?await window.electronAPI.loadData():null;
              if(localData?.tasks&&Object.keys(localData.tasks).length>0){
                await setDoc(ref,localData);
              }
            }catch(e){}
          }
        }catch(e){}
      }
      setUser(u);
      if(!isElectron)setLoaded(true);
    });

    return()=>unsub();
  },[]);

  useEffect(()=>{
    if(!loaded)return;
    if(viewYear===CURRENT_YEAR){
      todayRef.current?.scrollIntoView({behavior:"smooth",block:"center"});
    } else {
      window.scrollTo({top:0,behavior:"smooth"});
    }
  },[loaded,viewYear]);

  useEffect(()=>{
    if(!loaded)return;
    try{
      if(window.electronAPI)window.electronAPI.saveData({tasks,slotCounts});
    }catch(e){}
    if(user){
      setDoc(doc(db,'users',user.uid),{tasks,slotCounts}).catch(()=>{});
    }
  },[tasks,slotCounts,loaded,user?.uid]);

  useEffect(()=>{
    if(!loaded)return;
    if(viewYear!==CURRENT_YEAR){setScrollToday('up');return;}
    function check(){
      if(!todayRef.current){setScrollToday(null);return;}
      const r=todayRef.current.getBoundingClientRect();
      if(r.bottom>0&&r.top<window.innerHeight){setScrollToday(null);}
      else if(r.top>=window.innerHeight){setScrollToday('down');}
      else{setScrollToday('up');}
    }
    window.addEventListener('scroll',check,{passive:true});
    check();
    return()=>window.removeEventListener('scroll',check);
  },[viewYear,loaded]);

  function scrollToToday(){
    if(viewYear!==CURRENT_YEAR){setViewYear(CURRENT_YEAR);}
    else{todayRef.current?.scrollIntoView({behavior:'smooth',block:'center'});}
  }

  function getSlotCount(key){return slotCounts[key]||MIN_SLOTS;}

  function addSlot(key){
    const c=getSlotCount(key);
    if(c>=MAX_SLOTS)return;
    setSlotCounts(prev=>({...prev,[key]:c+1}));
  }

  function handleAdd(title,desc,priority){
    if(!addModal)return;
    const{key,slotIdx}=addModal;
    setTasks(prev=>{
      const count=getSlotCount(key);
      const day=[...(prev[key]||Array(count).fill(null))];
      while(day.length<=slotIdx)day.push(null);
      day[slotIdx]={id:Date.now(),title,desc,priority,done:false};
      return{...prev,[key]:day};
    });
    setAddModal(null);
  }

  function toggleDone(key,i){
    setTasks(prev=>{
      const day=[...(prev[key]||[])];
      if(day[i])day[i]={...day[i],done:!day[i].done};
      return{...prev,[key]:day};
    });
  }

  function confirmDelete(key,i){
    const task=(tasks[key]||[])[i];
    if(!task)return;
    setConfirmModal({key,i,task});
  }

  function doDelete(){
    if(!confirmModal)return;
    const{key,i}=confirmModal;
    setTasks(prev=>{
      const day=[...(prev[key]||[])];
      day[i]=null;
      return{...prev,[key]:day};
    });
    setConfirmModal(null);
  }

  function handleEdit(title,desc,priority){
    if(!editModal)return;
    const{key,slotIdx}=editModal;
    setTasks(prev=>{
      const day=[...(prev[key]||[])];
      if(day[slotIdx])day[slotIdx]={...day[slotIdx],title,desc,priority};
      return{...prev,[key]:day};
    });
    setEditModal(null);
  }

  function handleAddForRow(key){
    const count=getSlotCount(key);
    const dayTasks=tasks[key]||[];
    for(let i=0;i<count;i++){
      if(!dayTasks[i]){setAddModal({key,slotIdx:i});return;}
    }
    if(count<MAX_SLOTS){
      setSlotCounts(prev=>({...prev,[key]:count+1}));
      setAddModal({key,slotIdx:count});
    }
  }

  async function handleSignOut(){
    try{await fbSignOut(auth);}catch(e){}
  }

  const allTasks=Object.values(tasks).flat().filter(Boolean);
  const doneTasks=allTasks.filter(t=>t.done);

  if(!loaded)return(
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",fontFamily:F_INTER,color:"#AAAAAA",fontSize:13,background:"#C8C4BB"}}>
      Loading…
    </div>
  );

  // On web (mobile): require sign-in
  if(!isElectron&&!user)return(
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100vh",background:"#C8C4BB",gap:20,fontFamily:F_INTER,padding:"2rem"}}>
      <span style={{fontSize:36,fontWeight:800,fontFamily:F_SYNE,color:"#1C1C1E",letterSpacing:"-0.04em"}}>PiP</span>
      <span style={{fontSize:13,color:"rgba(28,28,30,0.5)",textAlign:"center",maxWidth:260}}>Sign in to access your calendar and sync across devices</span>
      <div style={{display:"flex",gap:10,marginTop:4}}>
        <button onClick={()=>setAuthModal("signin")} style={{padding:"11px 28px",borderRadius:10,border:"1px solid rgba(28,28,30,0.2)",background:"rgba(255,255,255,0.8)",color:"#1C1C1E",cursor:"pointer",fontFamily:F_INTER,fontWeight:600,fontSize:13}}>Sign In</button>
        <button onClick={()=>setAuthModal("signup")} style={{padding:"11px 28px",borderRadius:10,border:"none",background:"#1C1C1E",color:"#FFFFFF",cursor:"pointer",fontFamily:F_INTER,fontWeight:700,fontSize:13}}>Sign Up</button>
      </div>
      {authModal&&<AuthModal mode={authModal} onClose={()=>setAuthModal(null)} onSuccess={()=>setAuthModal(null)}/>}
    </div>
  );

  return(
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=Inter:wght@400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{background:#EFEDE8!important;}
        .calendar-row{transition:transform 0.22s ease,background 0.22s ease,box-shadow 0.22s ease;position:relative;}
        .calendar-row:hover{background:var(--row-hover)!important;transform:scale(1.007);z-index:2;box-shadow:0 8px 32px rgba(0,0,0,0.09);}
        .add-task-btn:hover{opacity:0.82!important;}
        .trash-btn:hover{background:rgba(232,80,42,0.15)!important;}
        .edit-btn:hover{background:rgba(28,28,30,0.16)!important;}
        .done-btn:hover{opacity:0.8;}
        .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);border:0;}
        .drag-region{-webkit-app-region:drag;}
        .drag-region button,.drag-region input{-webkit-app-region:no-drag;}
        .wc-btn{background:transparent;border:none;width:46px;height:40px;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:background 0.12s;-webkit-app-region:no-drag;}
        .wc-btn:hover{background:rgba(28,28,30,0.09)!important;}
        .wc-close:hover{background:rgba(196,43,28,0.88)!important;}
        .wc-close:hover i{color:#fff!important;}
        .tasks-scroll::-webkit-scrollbar{height:14px;background:transparent;}
        .tasks-scroll::-webkit-scrollbar-track{
          background:linear-gradient(to bottom,transparent 6px,#1C1C1E 6px,#1C1C1E 7px,transparent 7px);
          margin:0 10px;
        }
        .tasks-scroll::-webkit-scrollbar-thumb{
          background:#1C1C1E;
          border-radius:100px;
          border:3px solid transparent;
          background-clip:padding-box;
          box-shadow:0 1px 4px rgba(0,0,0,0.5);
        }
        .tasks-scroll::-webkit-scrollbar-thumb:hover{
          background:#2C2C2C;
          border-radius:100px;
          border:3px solid transparent;
          background-clip:padding-box;
          box-shadow:0 2px 6px rgba(0,0,0,0.65);
        }
      `}</style>

      <Sidebar open={sidebarOpen} onClose={()=>setSidebarOpen(false)} user={user} onOpenAuth={setAuthModal} onSignOut={handleSignOut}/>

      {authModal&&<AuthModal mode={authModal} onClose={()=>setAuthModal(null)} onSuccess={()=>setAuthModal(null)}/>}

      {/* Electron-only: title bar chrome */}
      {isElectron&&(<>
        <div className="drag-region" style={{position:"fixed",top:0,left:0,right:0,height:40,zIndex:990}}/>
        <div style={{position:"fixed",top:0,left:0,height:40,display:"flex",alignItems:"center",padding:"0 10px",zIndex:1001,WebkitAppRegion:"no-drag"}}>
          <button onClick={()=>setSidebarOpen(true)} style={{width:32,height:32,borderRadius:8,border:"none",background:"rgba(28,28,30,0.09)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",transition:"background 0.15s"}}>
            <i className="ti ti-menu-2" style={{fontSize:16,color:"#1C1C1E"}}/>
          </button>
        </div>
        <div style={{position:"fixed",top:0,right:0,height:40,display:"flex",alignItems:"center",zIndex:1001}}>
          <button className="wc-btn" onClick={()=>window.electronAPI?.minimizeWindow()}>
            <i className="ti ti-minus" style={{fontSize:12,color:"rgba(28,28,30,0.65)"}}/>
          </button>
          <button className="wc-btn" onClick={()=>window.electronAPI?.maximizeWindow()}>
            <i className="ti ti-square" style={{fontSize:11,color:"rgba(28,28,30,0.65)"}}/>
          </button>
          <button className="wc-btn wc-close" onClick={()=>window.electronAPI?.closeWindow()}>
            <i className="ti ti-x" style={{fontSize:12,color:"rgba(28,28,30,0.65)"}}/>
          </button>
        </div>
      </>)}

      {/* Web: simple top bar with hamburger */}
      {!isElectron&&(
        <div style={{position:"fixed",top:0,left:0,right:0,height:48,zIndex:990,display:"flex",alignItems:"center",padding:"0 16px",background:"rgba(200,196,187,0.85)",backdropFilter:"blur(8px)",borderBottom:"1px solid rgba(28,28,30,0.07)"}}>
          <button onClick={()=>setSidebarOpen(true)} style={{width:36,height:36,borderRadius:8,border:"none",background:"rgba(28,28,30,0.09)",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}>
            <i className="ti ti-menu-2" style={{fontSize:16,color:"#1C1C1E"}}/>
          </button>
          <span style={{marginLeft:12,fontSize:16,fontWeight:800,fontFamily:F_SYNE,color:"#1C1C1E",letterSpacing:"-0.03em"}}>PiP</span>
          {user&&<span style={{marginLeft:"auto",fontSize:11,color:"rgba(28,28,30,0.4)",fontFamily:F_INTER,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:160}}>{user.email}</span>}
        </div>
      )}

      <div style={{fontFamily:F_INTER,padding:`${isElectron?40:56}px 1.5rem 3rem`,background:"#C8C4BB",minHeight:"100vh"}}>
        <h2 className="sr-only">Calendar Task Manager</h2>

        {addModal&&<AddModal onAdd={handleAdd} onClose={()=>setAddModal(null)} clipboard={clipboard} onCopy={setClipboard}/>}
        {confirmModal&&<ConfirmModal task={confirmModal.task} onConfirm={doDelete} onClose={()=>setConfirmModal(null)}/>}
        {editModal&&<EditModal task={editModal.task} onSave={handleEdit} onClose={()=>setEditModal(null)} clipboard={clipboard} onCopy={setClipboard}/>}

        {/* Floating back-to-today button */}
        {scrollToday&&(
          <button onClick={scrollToToday} style={{
            position:"fixed",right:160,top:6,zIndex:1001,WebkitAppRegion:"no-drag",
            background:"#1C1C1E",color:"#FFFFFF",
            border:"none",borderRadius:100,
            padding:"9px 18px 9px 13px",
            display:"flex",alignItems:"center",gap:7,
            cursor:"pointer",fontFamily:F_INTER,fontWeight:600,fontSize:12,
            boxShadow:"0 4px 24px rgba(0,0,0,0.32)",
            letterSpacing:"0.02em",transition:"opacity 0.15s",
          }}>
            <i className={`ti ti-arrow-${scrollToday}`} style={{fontSize:15}}/>
            Today
          </button>
        )}

        {/* Header */}
        <div className="drag-region" style={{display:"flex",alignItems:"flex-end",gap:12,marginBottom:"2rem",paddingBottom:"1.25rem",borderBottom:"1px solid rgba(255,255,255,0.18)"}}>
          <div>
            {viewYear!==CURRENT_YEAR&&(
              <span style={{fontSize:10,fontWeight:600,color:"rgba(255,255,255,0.5)",fontFamily:F_INTER,letterSpacing:"0.1em",textTransform:"uppercase",display:"block",marginBottom:4}}>
                {String(viewYear)}
              </span>
            )}
            <span style={{fontSize:26,fontWeight:800,color:"#FFFFFF",fontFamily:F_SYNE,letterSpacing:"-0.03em",lineHeight:1}}>
              My Calendar
            </span>
          </div>
          <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:12,paddingBottom:3}}>
            <span style={{fontSize:11,color:"rgba(255,255,255,0.55)",fontFamily:F_INTER,fontWeight:500}}>
              {doneTasks.length}/{allTasks.length} done
            </span>
            {allTasks.length>0&&(
              <div style={{width:64,height:3,borderRadius:2,background:"rgba(255,255,255,0.2)",overflow:"hidden"}}>
                <div style={{height:"100%",width:`${(doneTasks.length/allTasks.length)*100}%`,background:ACCENT,borderRadius:2,transition:"width 0.4s"}}/>
              </div>
            )}
          </div>
        </div>

        {/* Date rows */}
        <div style={{display:"flex",flexDirection:"column",gap:4}}>
          {dates.map(d=>{
            const key=dateKey(d);
            const today=isToday(d);
            const past=isPast(d);
            const slotCount=getSlotCount(key);
            const dayTasks=tasks[key]||[];
            const slots=Array.from({length:slotCount},(_,i)=>dayTasks[i]??null);
            const filled=slots.filter(Boolean);
            const done=filled.filter(t=>t.done).length;
            const allFilled=filled.length===slotCount;
            const canAddMore=slotCount<MAX_SLOTS;
            const rowColor=getRowColor(key);
            const pastOpacity=past&&!today?0.55:1;

            return(
              <div key={key} ref={today?todayRef:null} className="calendar-row" style={{
                display:"flex",alignItems:"stretch",gap:0,
                borderRadius:16,
                overflow:"clip",
                background:rowColor,
                "--row-hover":darkenHex(rowColor),
                outline:today?`2.5px solid ${ACCENT}`:"none",
                outlineOffset:today?"1px":"0",
                boxShadow:"0 2px 10px rgba(0,0,0,0.09),0 1px 3px rgba(0,0,0,0.06)",
              }}>

                {/* Date column */}
                <div style={{width:112,flexShrink:0,padding:"14px 16px 14px 20px",display:"flex",flexDirection:"column",justifyContent:"center",opacity:pastOpacity}}>
                  {today&&(
                    <span style={{fontSize:8,fontWeight:700,color:ACCENT,fontFamily:F_INTER,letterSpacing:"0.12em",textTransform:"uppercase",display:"block",marginBottom:6}}>
                      TODAY
                    </span>
                  )}
                  <span style={{fontSize:9,fontWeight:700,color:today?ACCENT:"rgba(28,28,30,0.38)",fontFamily:F_SYNE,letterSpacing:"0.1em",textTransform:"uppercase",display:"block",marginBottom:1}}>
                    {d.toLocaleDateString("en-GB",{weekday:"short"})}
                  </span>
                  <span style={{fontSize:40,fontWeight:800,color:today?ACCENT:"rgba(28,28,30,0.82)",fontFamily:F_SYNE,lineHeight:1,letterSpacing:"-0.04em",display:"block"}}>
                    {d.getDate()}
                  </span>
                  <span style={{fontSize:9,fontWeight:700,color:today?ACCENT:"rgba(28,28,30,0.35)",fontFamily:F_SYNE,letterSpacing:"0.1em",textTransform:"uppercase",display:"block",marginTop:1}}>
                    {d.toLocaleDateString("en-GB",{month:"short"})}
                  </span>
                  {filled.length>0&&(()=>{
                    const pct=done/filled.length;
                    const r=9;const circ=2*Math.PI*r;
                    return(
                      <div style={{marginTop:8,display:"flex",alignItems:"center",gap:6}}>
                        <svg width={22} height={22} viewBox="0 0 22 22" style={{flexShrink:0,display:"block"}}>
                          <circle cx={11} cy={11} r={r} fill="none" stroke="rgba(28,28,30,0.10)" strokeWidth={2.5}/>
                          <circle cx={11} cy={11} r={r} fill="none" stroke={ACCENT} strokeWidth={2.5}
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={circ*(1-pct)}
                            transform="rotate(-90 11 11)"
                            style={{transition:"stroke-dashoffset 0.4s ease"}}
                          />
                        </svg>
                        <span style={{fontSize:9,color:"rgba(28,28,30,0.35)",fontFamily:F_INTER,fontWeight:500}}>{done}/{filled.length}</span>
                      </div>
                    );
                  })()}
                </div>

                {/* Tasks area — horizontal row with orange dividers */}
                <div className="tasks-scroll" style={{flex:1,display:"flex",alignItems:"stretch",minHeight:80,overflowX:"auto"}}>
                  {slots.map((task,i)=>{
                    if(!task)return null;
                    const p=PRIORITIES[task.priority];
                    return(
                      <div key={i} style={{
                        flex:"1 1 160px",minWidth:160,
                        display:"flex",alignItems:"stretch",
                        borderRight:`1px solid rgba(232,80,42,0.28)`,
                        opacity:task.done?0.38:1,
                        transition:"opacity 0.25s ease",
                      }}>
                        {/* Vertical action buttons */}
                        <div style={{
                          display:"flex",flexDirection:"column",
                          justifyContent:"center",gap:6,
                          padding:"12px 8px 12px 12px",flexShrink:0,
                        }}>
                          <button className="done-btn" onClick={()=>toggleDone(key,i)} aria-label="Toggle done" style={{
                            width:26,height:26,borderRadius:8,border:"none",
                            background:task.done?"#1C1C1E":"rgba(28,28,30,0.08)",
                            display:"flex",alignItems:"center",justifyContent:"center",
                            padding:0,cursor:"pointer",transition:"all 0.15s",
                            boxShadow:task.done?"0 2px 8px rgba(0,0,0,0.15)":"none",
                          }}>
                            <i className="ti ti-check" style={{fontSize:13,color:task.done?"#fff":"rgba(28,28,30,0.38)"}} aria-hidden="true"/>
                          </button>
                          <button className="edit-btn" onClick={()=>setEditModal({key,slotIdx:i,task})} aria-label="Edit" style={{
                            width:26,height:26,borderRadius:8,background:"rgba(28,28,30,0.08)",
                            border:"none",display:"flex",alignItems:"center",justifyContent:"center",
                            cursor:"pointer",padding:0,transition:"all 0.15s",flexShrink:0,
                          }}>
                            <i className="ti ti-pencil" style={{fontSize:13,color:"rgba(28,28,30,0.45)"}} aria-hidden="true"/>
                          </button>
                          <button className="trash-btn" onClick={()=>confirmDelete(key,i)} aria-label="Delete" style={{
                            width:26,height:26,borderRadius:8,background:"rgba(28,28,30,0.08)",
                            border:"none",display:"flex",alignItems:"center",justifyContent:"center",
                            cursor:"pointer",padding:0,transition:"all 0.15s",flexShrink:0,
                          }}>
                            <i className="ti ti-trash" style={{fontSize:13,color:"rgba(28,28,30,0.45)"}} aria-hidden="true"/>
                          </button>
                        </div>
                        {/* Task content */}
                        <div style={{
                          flex:1,minWidth:0,
                          display:"flex",flexDirection:"column",
                          padding:"12px 14px 12px 4px",gap:5,
                        }}>
                          <span style={{
                            fontSize:11,fontWeight:700,
                            color:task.done?"#1C1C1E":ACCENT,
                            textDecoration:task.done?"line-through":"none",
                            lineHeight:1.35,letterSpacing:"0.06em",
                            fontFamily:F_INTER,textTransform:"uppercase",
                            overflowWrap:"normal",wordBreak:"normal",
                          }}>{task.title}</span>
                          {task.desc&&(
                            <p style={{
                              margin:0,fontSize:10,
                              color:task.done?"rgba(28,28,30,0.30)":"rgba(28,28,30,0.52)",
                              lineHeight:1.5,wordBreak:"break-word",fontFamily:F_INTER,
                            }}>{task.desc}</p>
                          )}
                          <div style={{display:"flex",alignItems:"center",gap:3,marginTop:"auto"}}>
                            <div style={{width:5,height:5,borderRadius:"50%",background:p.border,flexShrink:0}}/>
                            <span style={{fontSize:9,fontWeight:600,color:p.color,letterSpacing:"0.06em",textTransform:"uppercase",fontFamily:F_INTER}}>{p.label}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Single Add task button at end */}
                  <button
                    className="add-task-btn"
                    onClick={()=>handleAddForRow(key)}
                    aria-label="Add task"
                    disabled={allFilled&&!canAddMore}
                    style={{
                      flexShrink:0,width:100,
                      border:"none",
                      background:allFilled&&!canAddMore?"rgba(28,28,30,0.12)":ACCENT,
                      color:allFilled&&!canAddMore?"rgba(28,28,30,0.3)":"#FFFFFF",
                      display:"flex",flexDirection:"column",
                      alignItems:"center",justifyContent:"center",
                      gap:5,cursor:allFilled&&!canAddMore?"not-allowed":"pointer",
                      fontFamily:F_INTER,fontWeight:700,
                      fontSize:10,letterSpacing:"0.06em",textTransform:"uppercase",
                      transition:"opacity 0.15s",
                    }}
                  >
                    <i className="ti ti-plus" style={{fontSize:16}}/>
                    Add task
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Year selector */}
        <div style={{marginTop:"3.5rem",paddingTop:"2rem",borderTop:"1px solid rgba(255,255,255,0.18)",textAlign:"center"}}>
          <p style={{marginBottom:16,fontSize:10,fontWeight:700,color:"rgba(255,255,255,0.45)",letterSpacing:"0.1em",textTransform:"uppercase",fontFamily:F_INTER}}>
            Jump to year
          </p>
          <div style={{display:"flex",flexWrap:"wrap",gap:8,justifyContent:"center"}}>
            {YEAR_RANGE.map(y=>{
              const isCurrent=y===CURRENT_YEAR;
              const isSelected=y===viewYear;
              return(
                <button key={y} onClick={()=>setViewYear(y)} style={{
                  padding:"9px 22px",borderRadius:10,cursor:"pointer",
                  fontFamily:F_SYNE,fontWeight:700,fontSize:13,
                  letterSpacing:"0.01em",transition:"all 0.2s",
                  border:isSelected?"none":"1px solid rgba(255,255,255,0.22)",
                  background:isSelected?ACCENT:isCurrent?"rgba(255,255,255,0.22)":"rgba(255,255,255,0.10)",
                  color:isSelected?"#FFFFFF":isCurrent?"#FFFFFF":"rgba(255,255,255,0.55)",
                  boxShadow:isSelected?`0 4px 20px rgba(232,80,42,0.35)`:"none",
                  transform:isSelected?"scale(1.06)":"scale(1)",
                }}>
                  {y}
                  {isCurrent&&!isSelected&&(
                    <span style={{marginLeft:7,fontSize:8,background:"#E8412A",color:"#FFF",borderRadius:4,padding:"1px 5px",fontWeight:700,letterSpacing:"0.06em",verticalAlign:"middle",fontFamily:F_INTER}}>NOW</span>
                  )}
                </button>
              );
            })}
          </div>
          <p style={{marginTop:16,fontSize:11,color:"rgba(255,255,255,0.35)",fontFamily:F_INTER}}>
            {viewYear===CURRENT_YEAR?"Viewing current year — scroll up to see today":`Viewing ${viewYear} — click any year to switch`}
          </p>
        </div>

      </div>
    </>
  );
}
