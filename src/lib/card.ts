/**
 * Tarjeta imprimible: construcción del SVG y descargas (SVG y PNG).
 *
 * Una tarjeta puede tener hasta MAX_CARD_NETWORKS redes, cada una con su QR.
 * Todo el texto se escribe con textContent y el SVG se crea con el DOM,
 * nunca con innerHTML, para que el nombre de la red no se interprete como marcado.
 * Las descargas no usan el nombre de la red en el nombre del archivo.
 * El logo es un data URL en memoria: no se sube a ningún sitio.
 */
import { createQrSvgElement } from './qr';

export type Template = 'casa' | 'invitados' | 'negocio';

export const CARD_SUBTITLE = 'Escanea para conectarte';
/** Máximo de redes (y de QR) en una misma tarjeta. */
export const MAX_CARD_NETWORKS = 4;

/** Título de la tarjeta según la plantilla. */
export function cardTitle(template: Template, business: string): string {
	if (template === 'casa') return 'Wifi de casa';
	if (template === 'invitados') return 'Wifi de invitados';
	const name = business.trim();
	return name ? `Wifi de ${name}` : 'Wifi del local';
}

export interface NetworkView {
	ssid: string;
	/** null cuando la contraseña no se muestra en la tarjeta. */
	password: string | null;
	/** Texto WIFI: para el QR de esta red. */
	text: string;
}

export interface CardData {
	title: string;
	networks: NetworkView[];
	/** Logo del encabezado de la tarjeta (data URL), o null. */
	logo: string | null;
	/** Si true, el logo también va en el centro de cada QR. */
	logoInQr: boolean;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Tarjeta A6 en décimas de milímetro: 105 × 148 mm → 1050 × 1480. */
const WIDTH = 1050;
const HEIGHT = 1480;
const MARGIN = 80;
/** Zona del logo: arriba a la derecha, por encima del título. */
const LOGO_BOX = { x: 790, y: 50, width: 180, height: 180 };
/** Zona de las redes, debajo del subtítulo. */
const AREA = { x: MARGIN, y: 440, width: WIDTH - 2 * MARGIN, height: 980 };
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
	return Math.max(30, Math.floor(maxWidth / (chars * CHAR_EM)));
}

/** Tamaños y posiciones según el número de redes. */
function layoutFor(count: number) {
	if (count <= 1) {
		return { cols: 1, cellH: AREA.height, qr: 520, ssid: 88, pw: 64, multi: false };
	}
	if (count === 2) {
		return { cols: 2, cellH: AREA.height, qr: 420, ssid: 56, pw: 44, multi: true };
	}
	// 3 o 4 redes: rejilla de 2 columnas y 2 filas.
	return { cols: 2, cellH: AREA.height / 2, qr: 260, ssid: 44, pw: 36, multi: true };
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
		el('text', { x: '80', y: '290', 'font-family': FONT, 'font-size': String(fitSize(data.title, 96, 690)), 'font-weight': '700', fill: INK }, data.title),
		el('text', { x: '80', y: '370', 'font-family': FONT, 'font-size': '54', fill: INK, 'fill-opacity': '0.75' }, CARD_SUBTITLE),
	);

	if (data.logo) {
		// Logo proporcional dentro de su zona, sin deformarlo.
		svg.append(
			el('image', {
				x: String(LOGO_BOX.x),
				y: String(LOGO_BOX.y),
				width: String(LOGO_BOX.width),
				height: String(LOGO_BOX.height),
				href: data.logo,
				preserveAspectRatio: 'xMaxYMin meet',
			}),
		);
	}

	const count = Math.min(data.networks.length, MAX_CARD_NETWORKS);
	const layout = layoutFor(count);
	const cellW = AREA.width / layout.cols;

	for (let i = 0; i < count; i++) {
		const net = data.networks[i];
		const col = layout.multi ? i % layout.cols : 0;
		const row = layout.multi ? Math.floor(i / layout.cols) : 0;
		const cx = AREA.x + col * cellW;
		const cy = AREA.y + row * layout.cellH;
		const textW = cellW - 40;
		const centered = layout.multi;
		const textX = centered ? cx + cellW / 2 : MARGIN;
		const anchor = centered ? 'middle' : 'start';

		const qrY = cy + (layout.multi ? (count === 2 ? 20 : 10) : 30);
		const qrX = cx + (cellW - layout.qr) / 2;
		const qr = await createQrSvgElement(net.text, layout.qr, data.logoInQr ? data.logo : null);
		qr.setAttribute('x', String(qrX));
		qr.setAttribute('y', String(qrY));
		svg.append(qr);

		if (layout.multi) {
			const ssidY = qrY + layout.qr + (count === 2 ? 70 : 50);
			svg.append(
				el('text', { x: String(textX), y: String(ssidY), 'text-anchor': anchor, 'font-family': FONT, 'font-size': String(fitSize(net.ssid, layout.ssid, textW)), 'font-weight': '700', fill: INK }, net.ssid),
			);
			if (net.password !== null) {
				const pwY = ssidY + (count === 2 ? 80 : 60);
				const pwText = `Clave: ${net.password}`;
				svg.append(
					el('text', { x: String(textX), y: String(pwY), 'text-anchor': anchor, 'font-family': FONT, 'font-size': String(fitSize(pwText, layout.pw, textW)), 'font-weight': '500', fill: INK }, pwText),
				);
			}
		} else {
			// Una sola red: etiquetas y tamaños de siempre.
			const labelY = qrY + layout.qr + 60;
			const ssidY = labelY + 85;
			svg.append(
				el('text', { x: String(MARGIN), y: String(labelY), 'font-family': MONO, 'font-size': '34', 'letter-spacing': '3', fill: INK, 'fill-opacity': '0.7' }, 'RED'),
				el('text', { x: String(MARGIN), y: String(ssidY), 'font-family': FONT, 'font-size': String(fitSize(net.ssid, layout.ssid, 890)), 'font-weight': '700', fill: INK }, net.ssid),
			);
			if (net.password !== null) {
				const pwLabelY = ssidY + 80;
				const pwY = pwLabelY + 80;
				svg.append(
					el('text', { x: String(MARGIN), y: String(pwLabelY), 'font-family': MONO, 'font-size': '34', 'letter-spacing': '3', fill: INK, 'fill-opacity': '0.7' }, 'CONTRASEÑA'),
					el('text', { x: String(MARGIN), y: String(pwY), 'font-family': FONT, 'font-size': String(fitSize(net.password, layout.pw, 890)), 'font-weight': '500', fill: INK }, net.password),
				);
			}
		}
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
