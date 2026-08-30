import React from 'react'
import { LuUserCheck, LuCheck, LuX, LuCamera } from 'react-icons/lu'
import { Reveal } from '../Reveal'
import { SH, SEC, W, card } from './HomeCommon'

export default function ApprovalsSection({
  approvalTab,
  pending,
  absReports,
  rejectNote,
  setApprovalTab,
  setRejectNote,
  approveMember,
  rejectMember,
  approveAbsence,
  rejectAbsence,
  setViewImage
}) {
  return (
    <section id="approvals" style={SEC()}>
      <div style={W}>
        <Reveal>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:28,flexWrap:'wrap',gap:12}}>
            <SH icon={<LuUserCheck />} title="ການອະນຸມັດ"/>
            <div style={{display:'flex',gap:6,background:'var(--surface-2)',padding:4,borderRadius:12,border:'1px solid var(--border-soft)'}}>
              {['members','absences'].map(t=>(
                <button key={t} onClick={()=>setApprovalTab(t)} style={{padding:'7px 16px',borderRadius:9,fontSize:12,fontWeight:700,border:'none',cursor:'pointer',fontFamily:'inherit',background:approvalTab===t?'var(--primary)':'transparent',color:approvalTab===t?'var(--text-on-primary)':'var(--secondary-text)',boxShadow:approvalTab===t?'var(--shadow-action)':'none',transition:'all .2s'}}>
                  {t==='members'?`ສະມາຊິກ (${pending.length})`:`ຄຳແຈ້ງ (${absReports.length})`}
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        {approvalTab==='members' ? (
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%, 300px),1fr))',gap:16}}>
            {pending.map((m,i)=>(
              <Reveal key={m.id} d={i*.05}>
                <div style={{...card,padding:20}}>
                  <div style={{display:'flex',gap:12,marginBottom:16}}>
                    {m.avatar?<img src={m.avatar} onClick={()=>setViewImage(m.avatar)} style={{width:44,height:44,borderRadius:12,objectFit:'cover',cursor:'pointer'}} alt=""/>:<div style={{width:44,height:44,borderRadius:12,background:m.color?m.color+'18':'var(--primary-a18)',color:m.color||'var(--primary)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,fontWeight:700}}>{m.name[0]}</div>}
                    <div><div style={{fontSize:14,fontWeight:700,color:'var(--text-main)'}}>{m.name}</div><div style={{fontSize:12,color:'var(--secondary-text)'}}>{m.studentId} · {m.phone||'ບໍ່ມີເບີ'}</div></div>
                  </div>
                  <input placeholder="ເຫດຜົນຖ້າປະຕິເສດ..." value={rejectNote[m.id]||''} onChange={e=>setRejectNote(n=>({...n,[m.id]:e.target.value}))} style={{width:'100%',padding:'9px 12px',background:'var(--surface-2)',border:'1px solid var(--border-soft)',borderRadius:10,color:'var(--text-main)',fontSize:12,marginBottom:12}}/>
                  <div style={{display:'flex',gap:8}}>
                    <button onClick={()=>rejectMember(m.id)} style={{flex:1,padding:'8px',borderRadius:10,fontSize:12,fontWeight:600,background:'var(--rose-a10)',color:'var(--accent-rose)',border:'1px solid var(--rose-a20)',cursor:'pointer'}}>ປະຕິເສດ</button>
                    <button onClick={()=>approveMember(m.id)} style={{flex:1,padding:'8px',borderRadius:10,fontSize:12,fontWeight:600,background:'var(--accent-green)',color:'var(--text-on-primary)',border:'none',cursor:'pointer',boxShadow:'0 4px 12px var(--green-a20)'}}>ອະນຸມັດ</button>
                  </div>
                </div>
              </Reveal>
            ))}
            {pending.length===0&&<Reveal><div style={{...card,padding:40,textAlign:'center',color:'var(--text-muted)'}}><LuCheck size={40} style={{marginBottom:12,opacity:.4}}/><p>ບໍ່ມີລາຍການລໍຖ້າອະນຸມັດ</p></div></Reveal>}
          </div>
        ) : (
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%, 300px),1fr))',gap:16}}>
            {absReports.map((r,i)=>(
              <Reveal key={r.id} d={i*.05}>
                <div style={{...card,padding:20}}>
                  <div style={{display:'flex',justifyContent:'space-between',marginBottom:12}}>
                    <div style={{fontSize:11,fontWeight:700,padding:'2px 8px',borderRadius:6,background:'var(--primary-a10)',color:'var(--primary)'}}>{r.date} · {r.session==='morning'?'ເຊົ້າ':'ສວາຍ'}</div>
                    {r.imagePath&&<button onClick={()=>setViewImage(r.imagePath)} style={{background:'none',border:'none',color:'var(--primary)',cursor:'pointer',display:'flex',alignItems:'center',gap:4,fontSize:11}}><LuCamera size={14}/> ເບິ່ງຮູບ</button>}
                  </div>
                  <div style={{fontSize:13,fontWeight:700,color:'var(--text-main)',marginBottom:4}}>{r.member?.name}</div>
                  <div style={{fontSize:12,color:'var(--secondary-text)',marginBottom:16,lineHeight:1.5,background:'var(--surface-2)',padding:10,borderRadius:8,border:'1px dashed var(--border-soft)'}}>{r.reason}</div>
                  <input placeholder="ໝາຍເຫດ (ຖ້າມີ)..." value={rejectNote[r.id]||''} onChange={e=>setRejectNote(n=>({...n,[r.id]:e.target.value}))} style={{width:'100%',padding:'9px 12px',background:'var(--surface-2)',border:'1px solid var(--border-soft)',borderRadius:10,color:'var(--text-soft)',fontSize:12,marginBottom:12}}/>
                  <div style={{display:'flex',gap:8}}>
                    <button onClick={()=>rejectAbsence(r.id)} style={{flex:1,padding:'8px',borderRadius:10,fontSize:12,fontWeight:600,background:'var(--rose-a10)',color:'var(--accent-rose)',border:'1px solid var(--rose-a20)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:4}}><LuX size={14}/> ປະຕິເສດ</button>
                    <button onClick={()=>approveAbsence(r.id)} style={{flex:1,padding:'8px',borderRadius:10,fontSize:12,fontWeight:600,background:'var(--accent-green)',color:'var(--text-on-primary)',border:'none',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:4,boxShadow:'0 4px 12px var(--green-a20)'}}><LuCheck size={14}/> ອະນຸມັດ</button>
                  </div>
                </div>
              </Reveal>
            ))}
            {absReports.length===0&&<Reveal><div style={{...card,padding:40,textAlign:'center',color:'var(--text-muted)'}}><LuCheck size={40} style={{marginBottom:12,opacity:.4}}/><p>ບໍ່ມີຄຳແຈ້ງລໍຖ້າອະນຸມັດ</p></div></Reveal>}
          </div>
        )}
      </div>
    </section>
  )
}
