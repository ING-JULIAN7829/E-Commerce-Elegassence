// Ciudades de Colombia para el destino del pedido. Bogotá D.C. va primero y es la ciudad por defecto
// (único destino con pago contra entrega); las demás van por orden alfabético.

export const CIUDAD_BOGOTA = 'Bogotá D.C.';

const OTRAS_CIUDADES = [
  'Acacías', 'Apartadó', 'Arauca', 'Armenia', 'Barrancabermeja', 'Barranquilla', 'Bello', 'Buenaventura',
  'Buga', 'Cajicá', 'Calarcá', 'Cali', 'Caucasia', 'Cartagena', 'Cartago', 'Chía', 'Chinchiná',
  'Ciénaga', 'Cúcuta', 'Dosquebradas', 'Duitama', 'El Carmen de Bolívar', 'Envigado', 'Espinal',
  'Facatativá', 'Florencia', 'Florida', 'Floridablanca', 'Fusagasugá', 'Garzón', 'Girardot', 'Girón',
  'Granada', 'Guadalajara de Buga', 'Ibagué', 'Ipiales', 'Itagüí', 'Jamundí', 'La Dorada', 'La Estrella',
  'Leticia', 'Lorica', 'Magangué', 'Maicao', 'Malambo', 'Manizales', 'Mocoa', 'Montería', 'Mosquera',
  'Neiva', 'Ocaña', 'Palmira', 'Pamplona', 'Pasto', 'Pereira', 'Piedecuesta', 'Pitalito', 'Popayán',
  'Puerto Asís', 'Puerto Carreño', 'Puerto Colombia', 'Puerto Inírida', 'Quibdó', 'Riohacha', 'Rionegro',
  'Sabaneta', 'San Andrés', 'San Gil', 'San José del Guaviare', 'Santa Marta', 'Santander de Quilichao',
  'Sincelejo', 'Soacha', 'Sogamoso', 'Soledad', 'Tuluá', 'Tumaco', 'Tunja', 'Turbo', 'Valledupar',
  'Aguachica', 'Aguazul', 'Aracataca', 'Barbosa', 'Bucaramanga', 'Caldas', 'Candelaria', 'Cereté', 'Chiquinquirá', 'Copacabana',
  'Cota', 'El Banco', 'Fonseca', 'Fundación', 'Funza', 'Honda', 'La Ceja', 'La Tebaida', 'Madrid', 'Mariquita', 'Medellín',
  'Melgar', 'Montenegro', 'Paipa', 'Planeta Rica', 'Quimbaya', 'Sahagún', 'Santa Rosa de Cabal', 'Sopó', 'Tame',
  'Tocancipá', 'Ubaté', 'Uribia', 'Villa de Leyva', 'Zarzal',
  'Villa del Rosario', 'Villamaría', 'Villavicencio', 'Yopal', 'Yumbo', 'Zipaquirá',
];

export const CIUDADES_COLOMBIA = [CIUDAD_BOGOTA, ...[...new Set(OTRAS_CIUDADES)].sort((a, b) => a.localeCompare(b, 'es'))];

export function esCiudadValida(ciudad) {
  return CIUDADES_COLOMBIA.includes(ciudad);
}
