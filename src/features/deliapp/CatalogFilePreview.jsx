import React,{useEffect,useState} from 'react';

export default function CatalogFilePreview(){
  const [kind,setKind]=useState('Platillo');
  const [file,setFile]=useState(null);
  const [url,setUrl]=useState('');
  const [error,setError]=useState('');
  const types=['image/jpeg','image/png','image/webp'];
  if(kind==='Menú')types.push('application/pdf');
  useEffect(()=>{
    if(!file || !file.type.startsWith('image/')){setUrl('');return;}
    const next=URL.createObjectURL(file);
    setUrl(next);return ()=>URL.revokeObjectURL(next);
  },[file]);
  return <fieldset><legend>Material del catálogo</legend><p>Previsualiza una muestra en tu dispositivo. No se subirá al enviar este formulario de prueba.</p>
    <label>Uso del archivo<select value={kind} onChange={e=>{setKind(e.target.value);setFile(null);setError('');}}>{['Platillo','Menú','Promoción','Portada'].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Archivo de muestra (hasta 8 MiB)<input key={kind} type="file" accept={types.join(',')} onChange={e=>{
      const selected=e.target.files[0];setError('');setFile(null);
      if(!selected)return;
      if(!types.includes(selected.type)||selected.size>8*1024*1024){setError('Selecciona un archivo del tipo indicado de hasta 8 MiB.');e.target.value='';return;}
      setFile(selected);
    }}/></label>
    {error&&<p role="alert">{error}</p>}
    {file&&<p>{file.name} · {Math.ceil(file.size/1024)} KiB</p>}
    {file&&url&&<img src={url} alt={'Muestra de '+kind.toLowerCase()} style={{maxWidth:'100%',maxHeight:160,borderRadius:12}}/>}
  </fieldset>;
}
