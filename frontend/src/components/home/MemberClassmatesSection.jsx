import React from 'react'
import { Users } from 'lucide-react'
import { Reveal } from '../Reveal'
import { SH, SEC, W, card } from './HomeCommon'

export default function MemberClassmatesSection({
  cls,
  setViewImage
}) {
  return (
    <section id="classmates" style={SEC()}>
      <div style={W}>
        <Reveal><SH icon={<Users size={20} />} title="ລາຍຊື່ເພື່ອນຮ່ວມຫ້ອງ"/></Reveal>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%, 280px),1fr))',gap:14}}>
          {cls.map((m,i)=>(
            <Reveal key={m.studentId} d={i*.03}>
              <div style={{...card,padding:'16px 20px',display:'flex',alignItems:'center',gap:14}}>
                {m.avatar?<img src={m.avatar} onClick={()=>setViewImage(m.avatar)} style={{width:44,height:44,borderRadius:14,objectFit:'cover',cursor:'pointer'}} alt=""/>:<div style={{width:44,height:44,borderRadius:14,background:m.color?m.color+'18':'var(--primary-a18)',color:m.color||'var(--primary)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,fontWeight:700}}>{m.name[0]}</div>}
                <div style={{flex:1}}>
                  <div style={{fontSize:14,fontWeight:700,color:'var(--text-main)'}}>{m.name}</div>
                  <div style={{fontSize:11,color:'var(--secondary-text)'}}>{m.studentId}</div>
                </div>
                <div style={{display:'flex',gap:4}}>
                  {['morning','afternoon'].map(s=>(
                    <div key={s} style={{width:10,height:10,borderRadius:3,background:m.sess?.[s]? (m.sess[s]==='present'?'var(--accent-green)':m.sess[s]==='late'?'var(--accent-amber)':m.sess[s]==='absent'?'var(--accent-rose)':'var(--accent-cyan)') :'var(--surface-2)'}} title={s==='morning'?'ເຊົ້າ':'ສວາຍ'}/>
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
