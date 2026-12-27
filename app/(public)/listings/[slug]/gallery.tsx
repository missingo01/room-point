"use client";
import Image from "../../../../src/features/media/listing-image";
import {useState} from "react";
import styles from "./detail.module.css";
type Photo={src?:string;mediaId?:string;alt:string};
export default function Gallery({images}:{images:Photo[]}) {
 const [active,setActive]=useState(0);
 const photos=images.slice(0,5),selected=photos[active]||photos[0];
 return <div className={styles.gallery}><div className={styles.heroImage}><Image src={selected?.src} mediaId={selected?.mediaId} alt={selected?.alt||"Property photograph"} fill loading="eager" sizes="(max-width: 700px) 100vw, 68vw"/></div><div className={styles.thumbs} aria-label="Property photographs">{photos.map((photo,index)=><button key={photo.mediaId||photo.src||index} type="button" onClick={()=>setActive(index)} className={active===index?styles.thumbActive:styles.thumb} aria-label={"Show photo "+(index+1)} aria-pressed={active===index}><Image src={photo.src} mediaId={photo.mediaId} variant="thumbnail" alt={photo.alt} fill sizes="120px"/></button>)}</div></div>;
}
