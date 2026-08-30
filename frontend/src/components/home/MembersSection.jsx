import React from 'react'
import { LuUsers, LuPencil, LuTrash2, LuFileText } from 'react-icons/lu'
import { Reveal } from '../Reveal'
import LoadingSpinner from '../LoadingSpinner'
import { SH, SEC, W, card } from './HomeCommon'

export default function MembersSection({
  members,
  setShowAdd,
  setEditTarget,
  setDeleteTarget,
  setCheckInTarget,
  setViewImage
}) {
  return (
    <section id="members" style={SEC()}>
      <div style={W}>
        <Reveal>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:28}}>
            <SH icon={<LuUsers />} title={`ລາຍຊື່ສະມາຊິກ (${members.length})`}/>
            <button onClick={()=>setShowAdd(true)} style={{padding:'9px 18px',borderRadius:12,fontSize:13,fontWeight:700,background:'var(--primary)',color:'var(--text-on-primary)',border:'none',cursor:'pointer',boxShadow:'var(--shadow-action)',fontFamily:'inherit'}}>+ ເພີ່ມສະມາຊິກ</button>
          </div>
        </Reveal>
        
        <div style={{...card,overflow:'hidden'}}>
          <div style={{overflowX:'auto',scrollbarWidth:'none'}}>
            <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
              <thead>
                <tr style={{background:'var(--surface-2)',borderBottom:'1px solid var(--border-soft)'}}>
                  <th style={{padding:16,textAlign:'left',color:'var(--secondary-text)',fontWeight:700}}>ສະມາຊິກ</th>
                  <th style={{padding:16,textAlign:'center',color:'var(--secondary-text)',fontWeight:700}}>ສະຖິຕິ</th>
                  <th style={{padding:16,textAlign:'right',color:'var(--secondary-text)',fontWeight:700}}>ຈັດການ</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m,i)=>(
                  <tr key={m.id} style={{borderBottom:i<members.length-1?'1px solid var(--border-soft)':'none',transition:'background .2s'}} onMouseEnter={e=>e.currentTarget.style.background='var(--primary-a3)'} onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                    <td style={{padding:14}}>
                      <div style={{display:'flex',alignItems:'center',gap:12}}>
                        {m.avatar?<img src={m.avatar} onClick={()=>setViewImage(m.avatar)} style={{width:38,height:38,borderRadius:12,objectFit:'cover',cursor:'pointer'}} alt=""/>:<div style={{width:38,height:38,borderRadius:12,background:m.color?m.color+'18':'var(--primary-a18)',color:m.color||'var(--primary)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:15,fontWeight:700}}>{m.name[0]}</div>}
                        <div><div style={{fontWeight:700,color:'var(--text-main)'}}>{m.name}</div><div style={{fontSize:11,color:'var(--secondary-text)'}}>{m.studentId} · {m.phone||'ບໍ່ມີເບີ'}</div></div>
                      </div>
                    </td>
                    <td style={{padding:14,textAlign:'center'}}>
                      <div style={{display:'inline-flex',gap:10}}>
                        <div style={{textAlign:'center'}}><div style={{fontSize:10,color:'var(--secondary-text)',fontWeight:700}}>ມາ</div><div style={{fontSize:13,color:'var(--accent-green)',fontWeight:700}}>{m.present}</div></div>
                        <div style={{textAlign:'center'}}><div style={{fontSize:10,color:'var(--secondary-text)',fontWeight:700}}>ຊ້າ</div><div style={{fontSize:13,color:'var(--accent-amber)',fontWeight:700}}>{m.late}</div></div>
                        <div style={{textAlign:'center'}}><div style={{fontSize:10,color:'var(--secondary-text)',fontWeight:700}}>ຂາດ</div><div style={{fontSize:13,color:'var(--accent-rose)',fontWeight:700}}>{m.absent}</div></div>
                      </div>
                    </td>
                    <td style={{padding:14,textAlign:'right'}}>
                      <div style={{display:'flex',gap:6,justifyContent:'flex-end'}}>
                        <button onClick={()=>setEditTarget(m)} style={{width:32,height:32,borderRadius:8,background:'var(--surface-2)',color:'var(--secondary-text)',border:'1px solid var(--border-soft)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}} title="ແກ້ໄຂ"><LuPencil size={16}/></button>
                        {!m.isAdmin && <button onClick={()=>setDeleteTarget(m)} style={{width:32,height:32,borderRadius:8,background:'var(--rose-a10)',color:'var(--accent-rose)',border:'1px solid var(--rose-a20)',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center'}} title="ລຶບ"><LuTrash2 size={16}/></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}
