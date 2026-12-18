/* jornada/kms-viajes.js — Km recorridos y viajes del día (a partir del recorrido GPS y las recogidas). */

function calcularDistanciaAproxMetros(lat1, lon1, lat2, lon2) {
  const R = 6371e3; 
  const phi1 = lat1 * Math.PI/180;
  const phi2 = lat2 * Math.PI/180;
  const deltaPhi = (lat2-lat1) * Math.PI/180;
  const deltaLambda = (lon2-lon1) * Math.PI/180;
  const a = Math.sin(deltaPhi/2) * Math.sin(deltaPhi/2) + Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda/2) * Math.sin(deltaLambda/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; 
}

function contarViajesDia(fechaStr) {
  return parseInt(safeStorage.get("uberCambioViajes_" + fechaStr)) || 0;
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371; 
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function calcularKmsTotales(fechaStr) {
  let puntos = (typeof obtenerRecorrido === 'function') ? obtenerRecorrido(fechaStr) : [];
  let kms = 0;
  for (let i = 1; i < puntos.length; i++) {
    kms += calcularDistanciaKm(puntos[i-1].lat, puntos[i-1].lon, puntos[i].lat, puntos[i].lon);
  }
  // Km añadidos a mano (p. ej. un recorrido que no se pudo guardar): uberCambioKmsExtra_<fecha>
  kms += parseFloat(safeStorage.get("uberCambioKmsExtra_" + fechaStr)) || 0;
  return kms.toFixed(2);
}
