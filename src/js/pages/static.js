// Páginas sin lógica propia (legales y 404): encabezado, barra de anuncios, carrito, búsqueda y movimiento.
import { iniciarBanner } from '../ui/banner.js';
import { iniciarEncabezado } from '../ui/header.js';
import { iniciarCarritoDesplegable } from '../ui/cart-dropdown.js';
import { iniciarTracking } from '../integrations/tracking.js';

iniciarTracking();
iniciarBanner();
iniciarEncabezado();
iniciarCarritoDesplegable();
