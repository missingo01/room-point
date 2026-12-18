"use client";
import Image from "next/image";
import {useState} from "react";
import styles from "./detail.module.css";
type Photo={src:string;alt:string};
export default function Gallery({images}:{images:Photo[]}) {
 const [active,setActive]=useState(0);
 return <div className={styles.gallery}><div className={styles.heroImage}><Image src={images[active].src} alt={images[active].alt} fill priority sizes="(max-width: 700px) 100vw, 68vw"/></div><div className={styles.thumbs} aria-label="Property photographs">{images.map((photo,index)=><button key={photo.src} type="button" onClick={()=>setActive(index)} className={active===index?styles.thumbActive:styles.thumb} aria-label={"Show photo "+(index+1)} aria-pressed={active===index}><Image src={photo.src} alt={photo.alt} fill sizes="120px"/></button>)}</div></div>;
}
