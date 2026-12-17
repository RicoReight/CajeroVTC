/* herramientas.js — variables compartidas de las herramientas.
   Cada herramienta está en su archivo dentro de js/herramientas/ (se cargan justo después). */

/* ==================== VARIABLES DE ESTADO (HERRAMIENTAS) ==================== */
const PINES_DEFAULT = [
  { mat:"1204NDM", pin:"9611", combustible:true, pinturaBarca:false }, { mat:"2921NDH", pin:"1801", combustible:true, pinturaBarca:false },
  { mat:"7205NDM", pin:"7128", combustible:true, pinturaBarca:false }, { mat:"9429NDF", pin:"1622", combustible:true, pinturaBarca:false },
  { mat:"9433NDF", pin:"0081", combustible:true, pinturaBarca:false }, { mat:"9434NDF", pin:"5337", combustible:true, pinturaBarca:false },
  { mat:"9436NDF", pin:"8387", combustible:true, pinturaBarca:false }, { mat:"9437NDF", pin:"3562", combustible:true, pinturaBarca:false },
  { mat:"9441NDF", pin:"5414", combustible:true, pinturaBarca:false }, { mat:"9443NDF", pin:"5415", combustible:true, pinturaBarca:false },
  { mat:"9444NDF", pin:"0587", combustible:true, pinturaBarca:false }, { mat:"9447NDF", pin:"7698", combustible:true, pinturaBarca:false },
  { mat:"9448NDF", pin:"5486", combustible:true, pinturaBarca:false }, { mat:"9449NDF", pin:"7200", combustible:true, pinturaBarca:false },
  { mat:"9451NDF", pin:"9547", combustible:true, pinturaBarca:false }, { mat:"9452NDF", pin:"7563", combustible:true, pinturaBarca:false },
  { mat:"9454NDF", pin:"8060", combustible:true, pinturaBarca:false }, { mat:"9456NDF", pin:"2983", combustible:true, pinturaBarca:false },
  { mat:"9457NDF", pin:"3323", combustible:true, pinturaBarca:false }, { mat:"9459NDF", pin:"3051", combustible:true, pinturaBarca:false },
  { mat:"9461NDF", pin:"1179", combustible:true, pinturaBarca:false }, { mat:"9462NDF", pin:"6052", combustible:true, pinturaBarca:false },
  { mat:"9463NDF", pin:"3390", combustible:true, pinturaBarca:false }, { mat:"9464NDF", pin:"8406", combustible:true, pinturaBarca:false },
  { mat:"9465NDF", pin:"0402", combustible:true, pinturaBarca:false }, { mat:"9466NDF", pin:"0669", combustible:true, pinturaBarca:false },
  { mat:"9467NDF", pin:"2358", combustible:true, pinturaBarca:false }, { mat:"9471NDF", pin:"2510", combustible:true, pinturaBarca:false }
];

let cocheActual = safeStorage.get("uberCambioCocheActual") || "";
let horaFinJornada = safeStorage.get("uberCambioHoraFinJornada") || "18:00";
let timestampSeleccionCoche = parseInt(safeStorage.get("uberCambioTimestampCoche")) || 0;
let diaRecordatorio = parseInt(safeStorage.get("uberCambioDiaRecordatorio")) || 2;
let horaRecordatorio = safeStorage.get("uberCambioHoraRecordatorio") || "9:00";
let pinesLista = loadPines();


// Se usa al cargar (let pinesLista = loadPines()), por eso está aquí y no en herramientas/coches.js
function loadPines(){
  const s = safeStorage.get("uberCambioPines");
  if(s){
    try{
      const arr = JSON.parse(s);
      if(Array.isArray(arr)) return arr.map(x => ({ mat: x.mat, pin: x.pin, combustible: x.combustible !== false, pinturaBarca: !!x.pinturaBarca, sinPeaje: !!x.sinPeaje }));
    }catch(e){}
  }
  return PINES_DEFAULT.map(x => ({ sinPeaje: false, ...x }));
}
