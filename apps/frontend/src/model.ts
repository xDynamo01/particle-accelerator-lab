import {create} from 'zustand'
export const catalog={
tube:{name:'Tubo de vácuo',group:'Estruturas',length:1.4,r:.32,color:'#83bdd4'},
chamber:{name:'Câmara cilíndrica',group:'Estruturas',length:1.1,r:.53,color:'#94acbf'},
coil:{name:'Solenoide',group:'Magnéticos',length:1.45,r:.55,color:'#ee955c'},
loop:{name:'Espira circular',group:'Magnéticos',length:.16,r:.64,color:'#efad73'},
source:{name:'Emissor',group:'Partículas',length:.62,r:.39,color:'#5ba5ea'},
detector:{name:'Detector',group:'Diagnóstico',length:.38,r:.46,color:'#4dd4bb'}
}
export type Kind=keyof typeof catalog
export type Vec=[number,number,number]
export type Part={id:string,kind:Kind,p:Vec,a:Vec,hidden:boolean}
export const make=(kind:Kind,x:number):Part=>({kind,id:crypto.randomUUID(),p:[x,0,0],a:[0,0,0],hidden:false})
const initial=[make('source',-2.435),make('tube',-1.425),make('coil',0),make('tube',1.425),make('detector',2.315)]
export const useScene=create<{parts:Part[],selected:string,select:(id:string)=>void}>((set)=>({parts:initial,selected:initial[2].id,select:selected=>set({selected})}))