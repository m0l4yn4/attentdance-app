import React from 'react'
import { Hand, Bell, Award, Clock, CheckCircle2, XCircle, BedDouble, Sun, Moon } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts'
import { Reveal, Num } from '../Reveal'
import Skeleton from '../Skeleton'
import { Badge, SH, SEC, W, card } from './HomeCommon'
import { formatRelativeDate } from '../../utils/date'

import { useAuth } from '../../context/AuthContext'

export default function DashboardSection({ 
  dash, 
  initialLoad, 
  week, 
  fullMonthRecs, 
  act, 
  now, 
  DN, 
  MO, 
  setViewImage,
  pending,
  absReports
}) {
  const { user } = useAuth()
  const mT = dash ? dash.monthPresent + dash.monthLate + dash.monthAbsent : 0
  const aR = mT ? Math.round((dash.monthPresent + dash.monthLate) / mT * 100) : 0
  
  const hasPending = pending?.length > 0 || absReports?.length > 0;
  const adminDisplayName = user?.adminName || user?.name || 'Admin'

  return (
    <section id="dashboard" style={SEC()}>
      <div style={W}>
        <Reveal>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
            {user?.avatar && (
              <img
                src={user.avatar}
                alt={adminDisplayName}
                style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--primary-alpha-22)' }}
              />
            )}
            <div>
              <h1 style={{fontSize:26,fontWeight:700,letterSpacing:'-0.02em',margin:'0 0 2px',display:'flex',alignItems:'center',gap:8,color:'var(--text-main)'}}>
                ສະບາຍດີ, {adminDisplayName} <Hand size={22} style={{color:'var(--accent-amber)'}}/>
              </h1>
              <p style={{fontSize:13,color:'var(--secondary-text)',margin:0}}>
                ວັນ{DN[now.getDay()]}ທີ {now.getDate()} {MO[now.getMonth()]} {now.getFullYear()+543}
              </p>
            </div>
          </div>
        </Reveal>

        {hasPending && (
          <Reveal>
            <div style={{display:'flex', alignItems:'center', justifyContent:'space-between', background:'var(--amber-a12)', border:'1px solid var(--amber-a30)', padding:'12px 16px', borderRadius:12, marginBottom:24, flexWrap:'wrap', gap:12}}>
              <div style={{display:'flex', alignItems:'center', gap:10}}>
                <Bell size={20} style={{color:'var(--accent-amber)'}} />
                <span style={{fontSize:13, color:'var(--text-main)', fontWeight:600}}>
                  ທ່ານມີລາຍການລໍຖ້າອະນຸມັດ: 
                  {pending?.length > 0 && ` ສະມາຊິກໃໝ່ ${pending.length} ຄົນ`}
                  {pending?.length > 0 && absReports?.length > 0 && ' ແລະ '}
                  {absReports?.length > 0 && ` ຄຳແຈ້ງລາ ${absReports.length} ລາຍການ`}
                </span>
              </div>
              <a href="/approvals" onClick={e => { e.preventDefault(); document.querySelector('a[href="/approvals"]')?.click() }} style={{padding:'8px 14px', background:'var(--accent-amber)', color:'var(--text-on-primary)', border:'none', borderRadius:8, fontSize:12, fontWeight:700, cursor:'pointer', textDecoration:'none', whiteSpace:'nowrap'}}>
                ເບິ່ງດຽວນີ້
              </a>
            </div>
          </Reveal>
        )}

        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))',gap:12,marginBottom:24}}>
          {[{l:'ມາມື້ນີ້',v:dash?`${dash.todayChecked}/${dash.totalMembers}`:'–',c:'var(--primary)',d:0},
            {l:'ຕົງເວລາ',v:dash?.todayPresent??'–',c:'var(--accent-green)',d:.07},
            {l:'ມາຊ້າ',v:dash?.todayLate??'–',c:'var(--accent-amber)',d:.14},
            {l:'ຂາດ',v:dash?.todayAbsent??'–',c:'var(--accent-rose)',d:.21}
          ].map(s=>(
            <Reveal key={s.l} d={s.d}>
              <div style={{...card,padding:'18px 20px',cursor:'default',transition:'transform .2s,box-shadow .2s',border:'1px solid var(--border-soft)'}} onMouseEnter={e=>{e.currentTarget.style.transform='translateY(-4px)';e.currentTarget.style.boxShadow='var(--shadow-elevated)'}} onMouseLeave={e=>{e.currentTarget.style.transform='';e.currentTarget.style.boxShadow=''}}>
                <div style={{fontSize:10,fontWeight:700,color:'var(--secondary-text)',textTransform:'uppercase',letterSpacing:'1px',marginBottom:8}}>{s.l}</div>
                {initialLoad ? <Skeleton height="38px" width="60px" /> : <Num n={s.v} color={s.c}/>}
              </div>
            </Reveal>
          ))}
        </div>

        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%, 280px),1fr))',gap:14,marginBottom:16}}>
          <Reveal d={.05}>
            <div style={{...card,padding:20,border:'1px solid var(--border-soft)'}}>
              <div style={{fontSize:10,fontWeight:700,color:'var(--secondary-text)',textTransform:'uppercase',letterSpacing:'1px',marginBottom:14}}>5 ວັນລ່າສຸດ</div>
              {initialLoad ? <Skeleton height="150px" /> : (
              <ResponsiveContainer width="100%" height={150}>
                <BarChart data={week} barSize={14} barGap={4}>
                  <XAxis dataKey="d" tick={{fill:'var(--secondary-text)',fontSize:11}} axisLine={false} tickLine={false}/>
                  <YAxis hide/>
                  <Tooltip cursor={{fill:'var(--primary-a8)'}} contentStyle={{background:'var(--surface-1)',border:'1px solid var(--border-soft)',borderRadius:10,fontSize:12,color:'var(--text-main)',boxShadow:'0 4px 12px rgba(0,0,0,0.1)'}} itemStyle={{color:'var(--text-soft)'}}/>
                  <Bar dataKey="ມາ" fill="var(--accent-green)" radius={[4,4,0,0]}/><Bar dataKey="ຊ້ານ" fill="var(--accent-amber)" radius={[4,4,0,0]}/><Bar dataKey="ຂາດ" fill="var(--accent-rose)" radius={[4,4,0,0]} opacity={.85}/>
                </BarChart>
              </ResponsiveContainer>
              )}
              <div style={{display:'flex',gap:14,marginTop:10,fontSize:11}}><span style={{color:'var(--accent-green)'}}>● ມາ</span><span style={{color:'var(--accent-amber)'}}>● ຊ້າ</span><span style={{color:'var(--accent-rose)'}}>● ຂາດ</span></div>
            </div>
          </Reveal>

          <Reveal d={.1}>
            <div style={{...card,padding:20,border:'1px solid var(--border-soft)'}}>
              <div style={{fontSize:10,fontWeight:700,color:'var(--secondary-text)',textTransform:'uppercase',letterSpacing:'1px',marginBottom:14}}>ພາບລວມເດືອນນີ້ (Overview)</div>
              <div style={{display:'flex',alignItems:'center',gap:24,marginBottom:16}}>
                {initialLoad ? <Skeleton width="110px" height="110px" borderRadius="50%" style={{flexShrink:0}} /> : (
                  <div style={{position:'relative',width:110,height:110,flexShrink:0}}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie 
                          data={[{name:'ມາ',value:dash?.monthPresent||0,color:'var(--accent-green)'},{name:'ຊ້າ',value:dash?.monthLate||0,color:'var(--accent-amber)'},{name:'ຂາດ',value:dash?.monthAbsent||0,color:'var(--accent-rose)'}]} 
                          cx="50%" cy="50%" innerRadius={36} outerRadius={50} paddingAngle={2} dataKey="value" stroke="none"
                          isAnimationActive={true} animationBegin={200} animationDuration={1200} animationEasing="ease-out"
                        >
                          {[{name:'ມາ',value:dash?.monthPresent||0,color:'var(--accent-green)'},{name:'ຊ້າ',value:dash?.monthLate||0,color:'var(--accent-amber)'},{name:'ຂາດ',value:dash?.monthAbsent||0,color:'var(--accent-rose)'}].map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',pointerEvents:'none'}}>
                      <span style={{fontSize:18,fontWeight:700,color:'var(--text-main)',lineHeight:1}}>{dash?.monthPresent||0}</span>
                      <span style={{fontSize:9,color:'var(--secondary-text)',fontWeight:600,textTransform:'uppercase',marginTop:2}}>ມາມື້ນີ້</span>
                    </div>
                  </div>
                )}
                <div style={{flex:1,display:'flex',flexDirection:'column',gap:12}}>
                  {initialLoad ? (
                    <>
                      <Skeleton height="20px" style={{marginBottom: 4}} />
                      <Skeleton height="20px" style={{marginBottom: 4}} />
                      <Skeleton height="20px" />
                    </>
                  ) : [{l:'ມາ',v:dash?.monthPresent||0,p:mT?Math.round((dash?.monthPresent||0)/mT*100):0,c:'var(--accent-green)'},{l:'ຊ້າ',v:dash?.monthLate||0,p:mT?Math.round((dash?.monthLate||0)/mT*100):0,c:'var(--accent-amber)'},{l:'ຂາດ',v:dash?.monthAbsent||0,p:mT?Math.round((dash?.monthAbsent||0)/mT*100):0,c:'var(--accent-rose)'}].map(s=>(
                    <div key={s.l}>
                      <div style={{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:4}}>
                        <span style={{color:'var(--text-soft)',fontWeight:600}}>{s.l} <span style={{color:'var(--text-main)',marginLeft:4}}>{s.v}</span></span>
                        <span style={{color:'var(--secondary-text)'}}>{s.p}%</span>
                      </div>
                      <div style={{height:4,background:'var(--surface-2)',borderRadius:2,overflow:'hidden'}}>
                        <div style={{height:'100%',width:'100%',transform:`scaleX(${s.p / 100})`,transformOrigin:'left',background:s.c,borderRadius:2,transition:'transform 1.2s cubic-bezier(0.16, 1, 0.3, 1)'}}/>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-soft)'}}>
                <div style={{fontSize:10,fontWeight:700,color:'var(--secondary-text)',textTransform:'uppercase',letterSpacing:'1px',marginBottom:12,display:'flex',alignItems:'center',gap:6}}>
                  <Award size={14} style={{color:'var(--accent-amber)'}} /> ມາຊ້າເລື້ອຍໆ (Top Latecomers)
                </div>
                {(() => {
                  const lateCounts = {}
                  fullMonthRecs.forEach(r => {
                    if(r.status === 'late' && r.member) {
                      lateCounts[r.member.id] = { name: r.member.name, studentId: r.member.studentId, count: (lateCounts[r.member.id]?.count || 0) + 1 }
                    }
                  })
                  const sortedLates = Object.values(lateCounts).sort((a,b) => b.count - a.count).slice(0,3)
                  if(sortedLates.length === 0) return <Reveal d={0.2}><div style={{fontSize:12,color:'var(--text-muted)'}}>ຍັງບໍ່ມີຄົນມາຊ້າ</div></Reveal>
                  return sortedLates.map((l, idx) => (
                    <Reveal key={l.studentId} d={0.2 + (idx * 0.1)}>
                      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',background:'var(--surface-2)',padding:'8px 12px',borderRadius:8,marginBottom:8,transition:'transform 0.2s',cursor:'default'}} onMouseEnter={e => e.currentTarget.style.transform='translateX(4px)'} onMouseLeave={e => e.currentTarget.style.transform='translateX(0)'}>
                        <div style={{display:'flex',alignItems:'center',gap:10}}>
                          <span style={{fontSize:12,fontWeight:700,color:'var(--secondary-text)',width:16}}>{idx+1}.</span>
                          <span style={{fontSize:12,fontWeight:600,color:'var(--text-main)'}}>{l.name} <span style={{color:'var(--text-muted)',fontSize:10,fontWeight:400}}>({l.studentId})</span></span>
                        </div>
                        <span style={{color:'var(--accent-amber)',fontWeight:700,fontSize:12,display:'inline-flex',alignItems:'center',gap:4}}>
                          <Clock size={12} /> {l.count} ຄັ້ງ
                        </span>
                      </div>
                    </Reveal>
                  ))
                })()}
              </div>
            </div>
          </Reveal>
        
          <Reveal d={.12}>
            <div style={{...card,padding:20,marginBottom:16,transition:'box-shadow 0.3s ease',border:'1px solid var(--border-soft)'}}>
              <div style={{fontSize:10,fontWeight:700,color:'var(--secondary-text)',textTransform:'uppercase',letterSpacing:'1px',marginBottom:14}}>ສະຖິຕິການເຂົ້າຮຽນ (Monthly Trend)</div>
              {initialLoad ? <Skeleton height="200px" /> : (
                <ResponsiveContainer width="100%" height={200}>
                  {(() => {
                    const trend = {}
                    fullMonthRecs.forEach(r => {
                      const d = r.date.split('-')[2]
                      if(!trend[d]) trend[d] = { d, present: 0, late: 0, absent: 0 }
                      if(r.status === 'present') trend[d].present++
                      if(r.status === 'late') trend[d].late++
                      if(r.status === 'absent') trend[d].absent++
                    })
                    const trendData = Object.values(trend).sort((a,b) => parseInt(a.d) - parseInt(b.d))
                    return (
                      <LineChart data={trendData} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                        <XAxis dataKey="d" tick={{fill:'var(--secondary-text)',fontSize:10}} axisLine={false} tickLine={false}/>
                        <YAxis tick={{fill:'var(--secondary-text)',fontSize:10}} axisLine={false} tickLine={false}/>
                        <Tooltip contentStyle={{background:'var(--surface-1)',border:'1px solid var(--border-soft)',borderRadius:10,fontSize:12,color:'var(--text-main)',boxShadow:'0 4px 12px rgba(0,0,0,0.1)'}} itemStyle={{color:'var(--text-soft)'}}/>
                        <Line type="monotone" dataKey="present" name="ມາ" stroke="var(--accent-green)" strokeWidth={3} dot={{r:3,fill:'var(--accent-green)',strokeWidth:0}} activeDot={{r:5}} isAnimationActive={true} animationDuration={1800} animationEasing="ease-out" />
                        <Line type="monotone" dataKey="late" name="ຊ້າ" stroke="var(--accent-amber)" strokeWidth={2} dot={false} isAnimationActive={true} animationBegin={300} animationDuration={1500} />
                        <Line type="monotone" dataKey="absent" name="ຂາດ" stroke="var(--accent-rose)" strokeWidth={2} dot={false} isAnimationActive={true} animationBegin={600} animationDuration={1500} />
                      </LineChart>
                    )
                  })()}
                </ResponsiveContainer>
              )}
            </div>
          </Reveal>
        </div>

        <Reveal d={.15}>
          <div style={{...card,padding:20,border:'1px solid var(--border-soft)'}}>
            <div style={{fontSize:10,fontWeight:700,color:'var(--secondary-text)',textTransform:'uppercase',letterSpacing:'1px',marginBottom:14}}>ກິດຈະກຳລ່າສຸດ</div>
            {initialLoad ? (
              <div style={{display:'flex',flexDirection:'column',gap:8,marginTop:4}}>
                {[1,2,3].map(i => (
                  <div key={i} style={{display:'flex',gap:10,alignItems:'center',padding:'10px 12px',borderRadius:10,background:'var(--surface-2)'}}>
                    <Skeleton width="30px" height="30px" borderRadius="50%"/>
                    <div style={{flex:1}}><Skeleton height="12px" width="100px" style={{marginBottom:5}}/><Skeleton height="10px" width="60px"/></div>
                    <Skeleton height="24px" width="140px" borderRadius="6px"/>
                  </div>
                ))}
              </div>
            ) : act.length===0 ? (
              <p style={{fontSize:13,color:'var(--text-muted)'}}>ຍັງບໍ່ມີ</p>
            ) : (() => {
              const statusInfo = {
                present: { label:'ຕົງເວລາ', color:'var(--accent-green)', bg:'var(--green-a10)', icon: <CheckCircle2 size={12} /> },
                late:    { label:'ມາຊ້າ',   color:'var(--accent-amber)', bg:'var(--amber-a12)', icon: <Clock size={12} /> },
                absent:  { label:'ຂາດ',     color:'var(--accent-rose)',  bg:'var(--rose-a12)',  icon: <XCircle size={12} /> },
                excused: { label:'ລາ',       color:'var(--accent-cyan)',  bg:'var(--cyan-a10)',  icon: <BedDouble size={12} /> },
              }
              const grouped = Object.values(act.reduce((acc, r) => {
                const key = `${r.date}_${r.member?.id || r.memberId}`
                if (!acc[key]) acc[key] = { id: key, date: r.date, member: r.member, morning: null, afternoon: null }
                if (r.session === 'morning') acc[key].morning = r
                if (r.session === 'afternoon') acc[key].afternoon = r
                return acc
              }, {})).sort((a,b) => new Date(b.date)-new Date(a.date))

              return grouped.map((g, i) => {
                const mAbsent = g.morning?.status === 'absent'
                const aAbsent = g.afternoon?.status === 'absent'
                const isAbsentAllDay = (mAbsent || !g.morning) && (aAbsent || !g.afternoon) && (g.morning || g.afternoon)
                const statusAccent = (g.morning?.status==='present'||g.afternoon?.status==='present') ? { color: 'var(--accent-green)', bg: 'var(--green-a10)' }
                  : (g.morning?.status==='late'||g.afternoon?.status==='late') ? { color: 'var(--accent-amber)', bg: 'var(--amber-a12)' }
                  : { color: 'var(--accent-rose)', bg: 'var(--rose-a8)' }
                return (
                  <div key={g.id} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',borderRadius:10,background:statusAccent.bg,marginBottom:i<grouped.length-1?6:0,transition:'background 0.2s,transform 0.2s',cursor:'default'}}
                    onMouseEnter={e=>{e.currentTarget.style.transform='translateX(2px)'}}
                    onMouseLeave={e=>{e.currentTarget.style.transform=''}}>
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      {g.member?.avatar ? (
                        <img src={g.member.avatar} onClick={()=>setViewImage(g.member.avatar)} style={{width:30,height:30,borderRadius:'50%',objectFit:'cover',display:'block',cursor:'pointer',border:'1px solid var(--border-soft)'}} alt=""/>
                      ) : (
                        <div style={{width:30,height:30,borderRadius:'50%',display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,background:g.member?.color?g.member.color+'18':'var(--primary-a18)',color:g.member?.color||'var(--primary)',border:'1px solid var(--border-soft)'}}>
                          {g.member?.name?.[0]||'?'}
                        </div>
                      )}
                      <div style={{ position:'absolute', bottom:-1, right:-1, width:8, height:8, borderRadius:'50%', background:statusAccent.color, border:'1.5px solid var(--surface-1)' }}/>
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:12,fontWeight:600,color:'var(--text-main)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{g.member?.name}</div>
                      <div style={{fontSize:10,color:'var(--secondary-text)',marginTop:1}}>{formatRelativeDate(g.date)}</div>
                    </div>
                    <div style={{display:'flex',alignItems:'center',gap:5,flexShrink:0,flexWrap:'wrap',justifyContent:'flex-end'}}>
                      {isAbsentAllDay ? (
                        <span style={{fontSize:10,fontWeight:700,padding:'4px 10px',borderRadius:6,background:'var(--rose-a12)',color:'var(--accent-rose)',whiteSpace:'nowrap',display:'inline-flex',alignItems:'center',gap:4}}>
                          <XCircle size={12} /> ຂາດໝົດມື້
                        </span>
                      ) : (
                        <>
                          <div style={{display:'inline-flex',alignItems:'center',gap:4,padding:'3px 8px',borderRadius:6,background:g.morning?statusInfo[g.morning.status]?.bg:'var(--surface-2)',opacity:g.morning?1:0.6}}>
                            <Sun size={12} style={{color:'var(--secondary-text)'}} />
                            {g.morning
                              ? <span style={{fontSize:10,fontWeight:700,color:statusInfo[g.morning.status]?.color,display:'inline-flex',alignItems:'center',gap:3}}>{statusInfo[g.morning.status]?.icon} {statusInfo[g.morning.status]?.label}</span>
                              : <span style={{fontSize:10,color:'var(--text-muted)'}}>–</span>}
                          </div>
                          <div style={{display:'inline-flex',alignItems:'center',gap:4,padding:'3px 8px',borderRadius:6,background:g.afternoon?statusInfo[g.afternoon.status]?.bg:'var(--surface-2)',opacity:g.afternoon?1:0.6}}>
                            <Moon size={12} style={{color:'var(--secondary-text)'}} />
                            {g.afternoon
                              ? <span style={{fontSize:10,fontWeight:700,color:statusInfo[g.afternoon.status]?.color,display:'inline-flex',alignItems:'center',gap:3}}>{statusInfo[g.afternoon.status]?.icon} {statusInfo[g.afternoon.status]?.label}</span>
                              : <span style={{fontSize:10,color:'var(--text-muted)'}}>–</span>}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )
              })
            })()}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
