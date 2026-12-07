/**
 * Contenido de la portada. Edita aquí sin tocar el diseño.
 * Las secciones de galería y reseñas solo aparecen cuando tienen datos reales.
 */
export const BUSINESS = 'CitaBarber';

export const SERVICES: { name: string; desc: string; min: number }[] = [
  { name: 'Corte clásico', desc: 'Tijera o máquina, con acabado limpio y perfilado.', min: 30 },
  { name: 'Corte + barba', desc: 'Corte completo y barba arreglada con toalla caliente.', min: 60 },
  { name: 'Barba', desc: 'Perfilado y arreglo de barba.', min: 30 },
  { name: 'Corte para niños', desc: 'Para los más pequeños de la casa. Si vienen dos, pide turno doble.', min: 30 },
];

/** Rutas de fotos en /public, por ejemplo '/cortes/1.jpg'. Vacío = la sección no se muestra. */
export const GALLERY: { src: string; alt: string }[] = [];

/** Reseñas reales de clientes. Vacío = la sección no se muestra. */
export const TESTIMONIALS: { name: string; text: string }[] = [];

export const FAQ: { q: string; a: string }[] = [
  { q: '¿Cómo reservo?', a: 'Elige el barbero, el día y la hora disponible, escribe tu nombre y celular y pulsa Reservar. No necesitas crear cuenta.' },
  { q: '¿La reserva tiene costo?', a: 'No. Reservar en línea es gratis; pagas el servicio en la barbería.' },
  { q: '¿Puedo pedir para mí y para otra persona?', a: 'Sí. Elige “Yo y otra persona”, escribe su nombre y selecciona una hora: se reservan dos turnos seguidos. Si solo es para alguien más, elige “Solo otra persona”.' },
  { q: '¿Puedo tener dos citas el mismo día?', a: 'Solo una por celular al día. Si necesitas turno para otra persona, cancela tu cita y vuelve a reservar con la opción para dos.' },
  { q: '¿Cómo sé si mi cita quedó confirmada?', a: 'La cita queda pendiente hasta que el barbero la acepta. En “Mis citas” ves el estado, y si la cancela te avisamos.' },
  { q: '¿Cómo cancelo?', a: 'En “Mis citas”, pulsa Cancelar y escribe el motivo. El turno queda libre para otra persona.' },
];
