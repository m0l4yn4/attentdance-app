import React from 'react'
import { LuSend, LuCheck, LuClock, LuCircleCheck, LuCircleX } from 'react-icons/lu'
import { Reveal } from '../Reveal'
import { SH, SEC, W, card, INP } from './HomeCommon'

export default function MemberAbsenceSection({
  abF,
  abOk,
  setAbF,
  sendAb,
  reports = []
}) {
  const statusInfo = {
    pending: { label: 'Pending', color: 'var(--accent-amber)', bg: 'var(--amber-a12)', icon: <LuClock size={14} /> },
    approved: { label: 'Approved', color: 'var(--accent-green)', bg: 'var(--green-a10)', icon: <LuCircleCheck size={14} /> },
    rejected: { label: 'Rejected', color: 'var(--accent-rose)', bg: 'var(--rose-a12)', icon: <LuCircleX size={14} /> }
  }

  return (
    <section id="absence" style={SEC()}>
      <div style={W}>
        <Reveal><SH icon={<LuSend />} title="ແຈ້ງເຫດຜົນການຂາດ/ລາ"/></Reveal>
        <Reveal>
          <div style={{...card,padding:28,maxWidth:500}}>
            <div style={{fontSize:13,color:'var(--secondary-text)',marginBottom:24}}>ກະລຸນາແຈ້ງເຫດຜົນລ່ວງໜ້າ ຫຼື ພາຍຫຼັງທີ່ຂາດຮຽນ ເພື່ອໃຫ້ຫົວໜ້າຫ້ອງພິຈາລະນາ</div>
            <div style={{display:'flex',flexDirection:'column',gap:16}}>
              <div style={{display:'flex',gap:12}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:11,fontWeight:700,color:'var(--secondary-text)',marginBottom:6,textTransform:'uppercase'}}>ວັນທີ</div>
                  <input type="date" value={abF.date} onChange={e=>setAbF(p=>({...p,date:e.target.value}))} style={INP}/>
                </div>
                <div style={{flex:1}}>
                  <div style={{fontSize:11,fontWeight:700,color:'var(--secondary-text)',marginBottom:6,textTransform:'uppercase'}}>ຊ່ວງເວລາ</div>
                  <select value={abF.session} onChange={e=>setAbF(p=>({...p,session:e.target.value}))} style={INP}>
                    <option value="morning">ຕອນເຊົ້າ</option>
                    <option value="afternoon">ຕອນສວາຍ</option>
                  </select>
                </div>
              </div>
              <div>
                <div style={{fontSize:11,fontWeight:700,color:'var(--secondary-text)',marginBottom:6,textTransform:'uppercase'}}>ເຫດຜົນ / ໝາຍເຫດ</div>
                <textarea value={abF.reason} onChange={e=>setAbF(p=>({...p,reason:e.target.value}))} placeholder="ລະບຸເຫດຜົນ..." style={{...INP,height:100,resize:'none'}}/>
              </div>
              <button onClick={sendAb} style={{padding:'12px',borderRadius:12,background:abOk?'var(--accent-green)':'var(--primary)',color:'var(--text-on-primary)',border:'none',fontSize:14,fontWeight:700,cursor:'pointer',marginTop:8,display:'flex',alignItems:'center',justifyContent:'center',gap:8,boxShadow:'var(--shadow-action)',transition:'all .3s'}}>
                {abOk ? <><LuCheck size={18}/> ສົ່ງຄຳແຈ້ງແລ້ວ</> : <><LuSend size={18}/> ສົ່ງຄຳແຈ້ງ</>}
              </button>
            </div>
          </div>
        </Reveal>
        <Reveal>
          <div style={{...card,padding:20,maxWidth:640,marginTop:16}}>
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:14}}>
              <h3 style={{margin:0,fontSize:15,fontWeight:800,color:'var(--text-main)'}}>Request status</h3>
              <span style={{fontSize:11,color:'var(--secondary-text)'}}>{reports.length} items</span>
            </div>
            {reports.length === 0 ? (
              <div style={{fontSize:13,color:'var(--text-muted)',padding:'14px 0'}}>No absence requests yet.</div>
            ) : (
              <div style={{display:'flex',flexDirection:'column',gap:8}}>
                {reports.slice(0, 8).map(r => {
                  const info = statusInfo[r.status] || statusInfo.pending
                  return (
                    <div key={r.id} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,padding:'11px 12px',borderRadius:10,background:'var(--surface-2)',border:'1px solid var(--border-soft)'}}>
                      <div style={{minWidth:0}}>
                        <div style={{fontSize:13,fontWeight:700,color:'var(--text-main)'}}>{r.date} - {r.session}</div>
                        <div style={{fontSize:12,color:'var(--secondary-text)',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis',maxWidth:360}}>{r.reason}</div>
                        {r.adminNote && <div style={{fontSize:11,color:'var(--text-muted)',marginTop:3}}>Note: {r.adminNote}</div>}
                      </div>
                      <div style={{display:'inline-flex',alignItems:'center',gap:5,padding:'5px 9px',borderRadius:999,background:info.bg,color:info.color,fontSize:11,fontWeight:800,flexShrink:0}}>
                        {info.icon}{info.label}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
