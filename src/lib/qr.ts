/**
 * Generación del código QR con qr-code-styling.
 *
 * Siempre negro sobre blanco, para que lo lea cualquier móvil.
 * Sin logo central, el nivel de corrección es 'M'. Con logo central, 'H' (máxima corrección de errores).
 * El logo solo vive en memoria como data URL: nunca se envía a ningún sitio.
 */
import QRCodeStyling from 'qr-code-styling';

type QrOptions = ConstructorParameters<typeof QRCodeStyling>[0];

/** Tamaño en píxeles del QR de la vista previa. */
export const QR_SIZE = 240;

/** Opciones de logo central: ocupa como mucho el 25 % del QR. */
const LOGO_OPTIONS = {
	hideBackgroundDots: true,
	imageSize: 0.25,
	margin: 6,
	crossOrigin: 'anonymous',
} as const;

function baseOptions(data: string, size: number, logo: string | null): QrOptions {
	const options: QrOptions = {
		width: size,
		height: size,
		data,
		margin: 12,
		qrOptions: { errorCorrectionLevel: logo ? 'H' : 'M' },
		dotsOptions: { type: 'square', color: '#000000' },
		cornersSquareOptions: { type: 'square', color: '#000000' },
		cornersDotOptions: { type: 'square', color: '#000000' },
		backgroundOptions: { color: '#ffffff' },
	};
	if (logo) {
		options.image = logo;
		options.imageOptions = { ...LOGO_OPTIONS };
	}
	return options;
}

/** Crea el QR (canvas) con el texto WIFI: indicado. No lo muestra todavía. */
export function createQr(data: string): QRCodeStyling {
	return new QRCodeStyling({ type: 'canvas', ...baseOptions(data, QR_SIZE, null) });
}

/**
 * Pinta el QR dentro de `target`, sustituyendo lo que hubiera antes.
 * Lanza un error si la generación falla; quien llama lo controla.
 */
export function renderQr(target: HTMLElement, data: string): void {
	target.replaceChildren();
	createQr(data).append(target);
}

/**
 * QR vectorial (SVG) listo para insertar en el DOM o en un SVG de descarga.
 * `size` es el atributo width/height del elemento (número en px o '100%').
 * `logo` es un data URL opcional para el centro del QR.
 */
export async function createQrSvgElement(
	data: string,
	size: number | string,
	logo: string | null = null,
): Promise<SVGSVGElement> {
	const qr = new QRCodeStyling({ type: 'svg', ...baseOptions(data, 1000, logo) });
	const raw = await qr.getRawData('svg');
	if (!(raw instanceof Blob)) {
		throw new Error('No se pudo generar el QR en SVG');
	}
	const markup = await raw.text();
	const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
	const root = doc.documentElement;
	if (!root || root.nodeName.toLowerCase() !== 'svg') {
		throw new Error('El SVG del QR no es válido');
	}
	const svg = document.importNode(root, true) as unknown as SVGSVGElement;
	svg.setAttribute('width', String(size));
	svg.setAttribute('height', String(size));
	return svg;
}

/** Vacía el contenedor del QR. No queda ningún dato en el DOM. */
export function clearQr(target: HTMLElement): void {
	target.replaceChildren();
}
