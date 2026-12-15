/**
 * Tarjeta imprimible: construcción del SVG y descargas (SVG y PNG).
 *
 * Todo el texto se escribe con textContent y el SVG se crea con el DOM,
 * nunca con innerHTML, para que el nombre de la red no se interprete como marcado.
 * Las descargas no usan el nombre de la red en el nombre del archivo.
 */
import { createQrSvgElement } from './qr';

export type Template = 'casa' | 'invitados' | 'negocio';

export const CARD_SUBTITLE = 'Escanea para conectarte';

/** Título de la tarjeta según la plantilla. */
export function cardTitle(template: Template, business: string): string {
	if (template === 'casa') return 'Wifi de casa';
	if (template === 'invitados') return 'Wifi de invitados';
	const name = business.trim();
	return name ? `Wifi de ${name}` : 'Wifi del local';
}

export interface CardData {
	title: string;
	ssid: string;
	/** null cuando la contraseña no se muestra en la tarjeta. */
	password: string | null;
	/** Texto WIFI: para el QR. */
	text: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Tarjeta A6 en décimas de milímetro: 105 × 148 mm → 1050 × 1480. */
const WIDTH = 1050;
const HEIGHT = 1480;
/** Anchura útil del texto, con márgenes de 80 unidades. */
const TEXT_MAX = 890;
const FONT = "Onest, 'Segoe UI', system-ui, sans-serif";
const MONO = "'JetBrains Mono', Consolas, monospace";
const INK = '#050810';
/** Ancho medio de un carácter, en fracción del tamaño de fuente (aproximado). */
const CHAR_EM = 0.56;

function el(name: string, attrs: Record<string, string>, text?: string): SVGElement {
	const node = document.createElementNS(SVG_NS, name);
	for (const [key, value] of Object.entries(attrs)) {
		node.setAttribute(key, value);
	}
	if (text !== undefined) node.textContent = text;
	return node as SVGElement;
}

/** Reduce el tamaño de fuente para que el texto quepa en `maxWidth`. */
function fitSize(text: string, base: number, maxWidth: number): number {
	const chars = Array.from(text).length;
	if (chars * base * CHAR_EM <= maxWidth) return base;
	return Math.max(40, Math.floor(maxWidth / (chars * CHAR_EM)));
}

/** Construye la tarjeta como SVG. No la añade a la página. */
export async function buildCardSvg(data: CardData): Promise<SVGSVGElement> {
	const svg = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement;
	svg.setAttribute('xmlns', SVG_NS);
	svg.setAttribute('width', '105mm');
	svg.setAttribute('height', '148mm');
	svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);

	// Degradado de marca para las dos líneas finas.
	const defs = el('defs', {});
	const gradient = el('linearGradient', { id: 'brand', x1: '0', y1: '0', x2: '1', y2: '0' });
	gradient.append(
		el('stop', { offset: '0', 'stop-color': '#0ea5e9' }),
		el('stop', { offset: '0.5', 'stop-color': '#8b5cf6' }),
		el('stop', { offset: '1', 'stop-color': '#ec4899' }),
	);
	defs.append(gradient);

	svg.append(
		defs,
		el('rect', { x: '0', y: '0', width: String(WIDTH), height: String(HEIGHT), fill: '#ffffff' }),
		el('rect', { x: '0', y: '0', width: String(WIDTH), height: '14', fill: 'url(#brand)' }),
		el('rect', { x: '0', y: String(HEIGHT - 14), width: String(WIDTH), height: '14', fill: 'url(#brand)' }),
		el('text', { x: '80', y: '150', 'font-family': MONO, 'font-size': '36', 'letter-spacing': '3', fill: INK, 'fill-opacity': '0.7' }, '$ WIFI --SHARE'),
		el('text', { x: '80', y: '290', 'font-family': FONT, 'font-size': String(fitSize(data.title, 96, TEXT_MAX)), 'font-weight': '700', fill: INK }, data.title),
		el('text', { x: '80', y: '370', 'font-family': FONT, 'font-size': '54', fill: INK, 'fill-opacity': '0.75' }, CARD_SUBTITLE),
	);

	// QR vectorial centrado. Alrededor queda fondo blanco como zona de silencio.
	const qr = await createQrSvgElement(data.text, 520);
	qr.setAttribute('x', '265');
	qr.setAttribute('y', '470');
	svg.append(qr);

	svg.append(
		el('text', { x: '80', y: '1100', 'font-family': MONO, 'font-size': '34', 'letter-spacing': '3', fill: INK, 'fill-opacity': '0.7' }, 'RED'),
		el('text', { x: '80', y: '1185', 'font-family': FONT, 'font-size': String(fitSize(data.ssid, 88, TEXT_MAX)), 'font-weight': '700', fill: INK }, data.ssid),
	);

	if (data.password !== null) {
		svg.append(
			el('text', { x: '80', y: '1265', 'font-family': MONO, 'font-size': '34', 'letter-spacing': '3', fill: INK, 'fill-opacity': '0.7' }, 'CONTRASEÑA'),
			el('text', { x: '80', y: '1345', 'font-family': FONT, 'font-size': String(fitSize(data.password, 64, TEXT_MAX)), 'font-weight': '500', fill: INK }, data.password),
		);
	}

	return svg;
}

/** Serializa el SVG a texto, con cabecera XML. */
export function svgToString(svg: SVGSVGElement): string {
	return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(svg);
}

/** Tamaño del PNG: A6 a 300 ppp. */
export const PNG_WIDTH = 1240;
export const PNG_HEIGHT = 1748;

/** Convierte el SVG en un PNG de A6 a 300 ppp. */
export async function svgToPngBlob(svgText: string): Promise<Blob> {
	const svgBlob = new Blob([svgText], { type: 'image/svg+xml' });
	const url = URL.createObjectURL(svgBlob);
	try {
		const image = new Image();
		await new Promise<void>((resolve, reject) => {
			image.onload = () => resolve();
			image.onerror = () => reject(new Error('No se pudo leer la tarjeta'));
			image.src = url;
		});

		const canvas = document.createElement('canvas');
		canvas.width = PNG_WIDTH;
		canvas.height = PNG_HEIGHT;
		const ctx = canvas.getContext('2d');
		if (!ctx) throw new Error('El navegador no permite dibujar la tarjeta');
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(0, 0, PNG_WIDTH, PNG_HEIGHT);
		ctx.drawImage(image, 0, 0, PNG_WIDTH, PNG_HEIGHT);

		return await new Promise<Blob>((resolve, reject) => {
			canvas.toBlob((blob) => {
				if (blob) resolve(blob);
				else reject(new Error('No se pudo crear el PNG'));
			}, 'image/png');
		});
	} finally {
		URL.revokeObjectURL(url);
	}
}

/** Descarga un archivo desde el navegador. No lo envía a ningún sitio. */
export function downloadBlob(blob: Blob, filename: string): void {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 0);
}
