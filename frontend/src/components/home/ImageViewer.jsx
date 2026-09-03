import React from 'react'

export default function ImageViewer({ url, onClose }) {
  if (!url) return null
  return (
    <div onClick={event => event.target === event.currentTarget && onClose()} style={{ position:'fixed',inset:0,zIndex:10000,background:'rgba(0,0,0,0.92)',backdropFilter:'blur(10px)',display:'flex',alignItems:'center',justifyContent:'center',padding:20,animation:'fadeIn .3s' }}>
      <button onClick={onClose} style={{ position:'absolute',top:20,right:20,width:40,height:40,borderRadius:'50%',background:'rgba(255,255,255,0.1)',border:'none',color:'white',fontSize:20,cursor:'pointer',zIndex:1 }}>✕</button>
      <img src={url} style={{ maxWidth:'100%',maxHeight:'90vh',borderRadius:12,boxShadow:'0 0 50px rgba(0,0,0,0.5)',animation:'popIn .35s cubic-bezier(0.16, 1, 0.3, 1)' }} alt=""/>
    </div>
  )
}
