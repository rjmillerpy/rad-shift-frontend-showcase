import {
  DEFAULT_MATERIAL,
  DEFAULT_THEME,
  MATERIALS,
  STORAGE_KEYS,
  THEMES,
} from "./materials";
import { MATERIAL_LINK_ID } from "./materialSheet";

const materialIds = MATERIALS.map(({ id }) => id);
const themeMoods = THEMES.map(({ id, mood }) => [id, mood]);

export const SOFT_TOUCH_SCRIPT = `(()=>{
  const root=document.documentElement;
  const materials=${JSON.stringify(materialIds)};
  const themes=${JSON.stringify(themeMoods)};
  const gallery=location.pathname.replace(/\\/+$/,"")==="/design";
  const query=gallery?new URLSearchParams(location.search):null;
  let material=null;
  let theme=null;

  try{material=localStorage.getItem(${JSON.stringify(STORAGE_KEYS.material)})}catch{}
  try{theme=localStorage.getItem(${JSON.stringify(STORAGE_KEYS.theme)})}catch{}

  const requestedMaterial=query?.get("material");
  const requestedTheme=query?.get("theme");

  if(materials.includes(requestedMaterial))material=requestedMaterial;
  if(themes.some(item=>item[0]===requestedTheme))theme=requestedTheme;

  if(!materials.includes(material))material=${JSON.stringify(DEFAULT_MATERIAL)};

  const selected=themes.find(item=>item[0]===theme)||
    themes.find(item=>item[0]===(
      theme===null&&window.matchMedia?.("(prefers-color-scheme: light)").matches
        ?"oat":${JSON.stringify(DEFAULT_THEME)}
    ));

  root.dataset.material=material;
  root.dataset.theme=selected[0];
  root.dataset.mood=selected[1];

  const id=${JSON.stringify(MATERIAL_LINK_ID)};
  let link=document.getElementById(id);

  if(!link){
    link=document.createElement("link");
    link.id=id;
    link.rel="stylesheet";
    link.setAttribute("blocking","render");
    link.href="/softtouch/materials/"+material+".css";
    document.head.appendChild(link);
  }
})();`;
